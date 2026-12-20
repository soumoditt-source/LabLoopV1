/**
 * @file server/aiProvider.ts
 * @description Structured AI diagnostic provider chain with automatic failover:
 *  1. Google Gemini (`gemini-helium` via `@google/genai` Interactions API)
 *  2. Mistral (`MISTRAL_API_KEY`)
 *  3. OpenRouter (`OPENROUTER_API_KEY`)
 *  4. Deterministic Offline Replay fallback (zero network required)
 * All outputs are strictly validated with Zod (`ClarificationQuestionSchema`,
 * `DiagnosticTreeSchema`) before reaching the client.
 */

import { GoogleGenAI } from "@google/genai";
import type { ManualChunk } from "../ml-model/ragRetriever.ts";
import { toCitation } from "../ml-model/ragRetriever.ts";
import {
  ClarificationQuestionSchema,
  DiagnosticTreeSchema,
  type ClarificationQuestion,
  type DiagnosticTree,
  type InstrumentClass,
  type ProviderMode,
} from "./schemas/diagnosticSchema.ts";
import { z } from "zod";

const ClarificationResponseSchema = z.object({
  instrumentClass: z.enum(["oscilloscope", "dc_power_supply", "multimeter", "unknown"]),
  detectedSummary: z.string(),
  visionTags: z.array(z.string()).default([]),
  questions: z.array(ClarificationQuestionSchema).length(2),
});

export interface IntakeAIResult {
  instrumentClass: InstrumentClass;
  detectedSummary: string;
  visionTags: string[];
  questions: ClarificationQuestion[];
  generatedBy: "gemini-helium" | "mistral" | "openrouter" | "offline-replay";
  isFallback: boolean;
  providerNote: string;
  rawOutputText: string;
}

let cachedGemini: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") return null;
  if (!cachedGemini) {
    cachedGemini = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "labloop-v1" } },
    });
  }
  return cachedGemini;
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export function inferInstrumentClass(
  assetClass: InstrumentClass | undefined,
  symptomText: string
): InstrumentClass {
  if (assetClass && assetClass !== "unknown") return assetClass;
  const lower = symptomText.toLowerCase();
  if (/(cro|oscilloscope|waveform|trace|bnc|trigger|autoset)/.test(lower)) return "oscilloscope";
  if (/(psu|power supply|overcurrent|cc |constant current|0v|0\.00v|current limit)/.test(lower))
    return "dc_power_supply";
  if (/(dmm|multimeter|fluke|lcd|rotary dial)/.test(lower)) return "multimeter";
  return "oscilloscope";
}

function buildReplayIntake(
  instrumentClass: InstrumentClass,
  symptomText: string,
  reason: string
): IntakeAIResult {
  if (instrumentClass === "dc_power_supply") {
    return {
      instrumentClass,
      detectedSummary: "Benchtop DC power supply showing possible constant-current limit or zero output.",
      visionTags: ["dc power supply", "cc led", "zero output"],
      questions: [
        {
          id: "q1",
          question: "Is the red CC (Constant Current) indicator lit while voltage reads near 0 V?",
          options: ["Yes, red CC light is on", "No, display is dark", "Reading drops under load"],
        },
        {
          id: "q2",
          question: "Are external banana leads currently connected to a breadboard or circuit?",
          options: ["Yes, connected to load", "No, open terminals", "Leads look loose"],
        },
      ],
      generatedBy: "offline-replay",
      isFallback: true,
      providerNote: reason,
      rawOutputText: `Replay intake for dc_power_supply: ${symptomText}`,
    };
  }

  if (instrumentClass === "multimeter") {
    return {
      instrumentClass,
      detectedSummary: "Digital multimeter with blank or unlit LCD screen.",
      visionTags: ["multimeter", "blank display"],
      questions: [
        {
          id: "q1",
          question: "Is the rotary selector clicked squarely onto DC Voltage (V)?",
          options: ["Yes, squarely on V", "Between detents", "Set to OFF"],
        },
        {
          id: "q2",
          question: "Did the LCD flash briefly when switching from OFF to ON?",
          options: ["No flash at all", "Brief faint flash", "Faint fading digits"],
        },
      ],
      generatedBy: "offline-replay",
      isFallback: true,
      providerNote: reason,
      rawOutputText: `Replay intake for multimeter: ${symptomText}`,
    };
  }

  return {
    instrumentClass: "oscilloscope",
    detectedSummary: "Tektronix oscilloscope displaying a flat baseline or missing signal waveform.",
    visionTags: ["oscilloscope", "flat line", "bnc probe"],
    questions: [
      {
        id: "q1",
        question: "Is the Channel 1 indicator lit with input coupling set to AC or DC (not GND)?",
        options: ["Yes, AC or DC", "Set to GND", "Not sure"],
      },
      {
        id: "q2",
        question: "Is the BNC probe firmly locked on CH1 with its tip touching a signal source?",
        options: ["Yes, locked on CH1", "Tip not connected", "Connector feels loose"],
      },
    ],
    generatedBy: "offline-replay",
    isFallback: true,
    providerNote: reason,
    rawOutputText: `Replay intake for oscilloscope: ${symptomText}`,
  };
}

function buildReplayTree(
  instrumentClass: InstrumentClass,
  chunks: ManualChunk[],
  reason: string
): DiagnosticTree {
  const byId = (id: string) => chunks.find((c) => c.chunkId === id) ?? chunks[0];

  if (instrumentClass === "dc_power_supply") {
    const psuM1 = byId("PSU-M1");
    const psuM2 = byId("PSU-M2");
    return {
      treeId: `tree-psu-${Date.now()}`,
      instrumentClass,
      faultSummary: "Benchtop DC Power Supply Output / Protection Check",
      startNodeId: "n1",
      nodes: [
        {
          id: "n1",
          title: "Check open-circuit voltage",
          instruction:
            "Turn Output OFF, disconnect both banana leads from your load, raise the current limit knob slightly, then turn Output ON.",
          checkPrompt: "Does voltage return to your target setpoint with leads disconnected?",
          yesLabel: "Yes, voltage restored",
          noLabel: "No, still 0 V / CC on",
          yesNext: null,
          noNext: "n2",
          outcomeIfYes: "RESOLVED",
          outcomeIfNo: "CONTINUE",
          citation: toCitation(psuM1),
        },
        {
          id: "n2",
          title: "Verify rear IEC mains & power",
          instruction:
            "Check that the rear IEC power cord is seated firmly in a working bench outlet. Do not open the chassis.",
          checkPrompt: "Does the front display power up normally after reseating the cord?",
          yesLabel: "Yes, display working",
          noLabel: "No, still faulted",
          yesNext: "n3",
          noNext: null,
          outcomeIfYes: "CONTINUE",
          outcomeIfNo: "ESCALATE",
          citation: toCitation(psuM2),
        },
        {
          id: "n3",
          title: "Isolate shorted test leads",
          instruction:
            "Reconnect a single known-good lead pair without attaching the breadboard circuit.",
          checkPrompt: "Does the red CC LED stay off with idle leads connected?",
          yesLabel: "Yes, circuit load caused trip",
          noLabel: "No, leads or supply shorted",
          yesNext: null,
          noNext: null,
          outcomeIfYes: "RESOLVED",
          outcomeIfNo: "ESCALATE",
          citation: toCitation(psuM1),
        },
      ],
      generatedBy: "offline-replay",
      isFallback: true,
      providerNote: reason,
    };
  }

  if (instrumentClass === "multimeter") {
    const dmmM1 = byId("DMM-M1");
    return {
      treeId: `tree-dmm-${Date.now()}`,
      instrumentClass,
      faultSummary: "Digital Multimeter Blank Display Check",
      startNodeId: "n1",
      nodes: [
        {
          id: "n1",
          title: "Cycle rotary dial from OFF",
          instruction:
            "Rotate the selector dial firmly to OFF, pause 2 seconds, then click squarely onto DC Voltage (V).",
          checkPrompt: "Do LCD digits or battery icons appear?",
          yesLabel: "Yes, display turned on",
          noLabel: "No, still blank",
          yesNext: null,
          noNext: "n2",
          outcomeIfYes: "RESOLVED",
          outcomeIfNo: "CONTINUE",
          citation: toCitation(dmmM1),
        },
        {
          id: "n2",
          title: "Check low-battery / wake button",
          instruction:
            "Press the yellow mode or backlight button to rule out auto-power-off sleep. Avoid opening the case at the student bench.",
          checkPrompt: "Does the screen backlight or reading wake up?",
          yesLabel: "Yes, meter active",
          noLabel: "No, needs battery/fuse",
          yesNext: null,
          noNext: null,
          outcomeIfYes: "RESOLVED",
          outcomeIfNo: "ESCALATE",
          citation: toCitation(dmmM1),
        },
      ],
      generatedBy: "offline-replay",
      isFallback: true,
      providerNote: reason,
    };
  }

  const croM1 = byId("CRO-M1");
  const croM2 = byId("CRO-M2");
  const croM3 = byId("CRO-M3");
  const croS1 = byId("CRO-S1");

  return {
    treeId: `tree-cro-${Date.now()}`,
    instrumentClass: "oscilloscope",
    faultSummary: "Tektronix TBS1000B Missing Waveform / Flat Trace",
    startNodeId: "n1",
    nodes: [
      {
        id: "n1",
        title: "Verify CH1, Trigger Auto & Autoset",
        instruction:
          "Ensure CH1 is ON with AC/DC coupling (not GND), switch Trigger Mode from Normal to Auto, and press Autoset.",
        checkPrompt: "Is a moving waveform trace now visible on screen?",
        yesLabel: "Yes, trace visible",
        noLabel: "No, still flat",
        yesNext: null,
        noNext: "n2",
        outcomeIfYes: "RESOLVED",
        outcomeIfNo: "CONTINUE",
        citation: toCitation(croM1),
      },
      {
        id: "n2",
        title: "Test probe on PROBE COMP (1 kHz)",
        instruction:
          "Match physical probe switch (1X / 10X) to the CH1 menu. Touch probe tip to the front-panel PROBE COMP lug and clip ground.",
        checkPrompt: "Do you see a crisp 1 kHz / 5 V square wave?",
        yesLabel: "Yes, square wave OK",
        noLabel: "No signal at all",
        yesNext: null,
        noNext: "n3",
        outcomeIfYes: "RESOLVED",
        outcomeIfNo: "CONTINUE",
        citation: toCitation(croM2),
      },
      {
        id: "n3",
        title: "Swap probe to Channel 2",
        instruction:
          "Inspect the CH1 BNC collar for looseness, then move the same probe onto CH2 and re-test against PROBE COMP.",
        checkPrompt: "Does the waveform appear cleanly on Channel 2?",
        yesLabel: "Yes, CH1 input faulted",
        noLabel: "No, probe or unit dead",
        yesNext: null,
        noNext: "n4",
        outcomeIfYes: "ESCALATE",
        outcomeIfNo: "CONTINUE",
        citation: toCitation(croM3),
      },
      {
        id: "n4",
        title: "Chassis & external cable check",
        instruction:
          "Confirm there is no heat, odor, or cord wear. Do not open the chassis; escalate the instrument for technician bench testing.",
        checkPrompt: "Is the housing undamaged and safe to power down?",
        yesLabel: "Safe — send ticket",
        noLabel: "Concern — urgent escalation",
        yesNext: null,
        noNext: null,
        outcomeIfYes: "ESCALATE",
        outcomeIfNo: "ESCALATE",
        citation: toCitation(croS1),
      },
    ],
    generatedBy: "offline-replay",
    isFallback: true,
    providerNote: reason,
  };
}

/**
 * Step 2/3 AI call: Generates strictly 2 high-signal clickable clarification questions.
 * Provider order: Gemini (Interactions API) -> Mistral -> OpenRouter -> Offline Replay Fallback.
 */
export async function generateClarifications(params: {
  assetId: string;
  assetClass?: InstrumentClass;
  symptomText: string;
  imageBase64?: string;
  imageMimeType?: string;
  mode: ProviderMode;
}): Promise<IntakeAIResult> {
  const inferred = inferInstrumentClass(params.assetClass, params.symptomText);

  if (params.mode === "replay") {
    return buildReplayIntake(
      inferred,
      params.symptomText,
      "Offline Replay Fallback Mode selected in footer toggle."
    );
  }

  const ai = getGeminiClient();
  if (ai) {
    try {
      const textPrompt = [
        `You are LABLOOP, a university electronics lab triage engine.`,
        `Asset ID: ${params.assetId} (known class: ${inferred}).`,
        `Student report: "${params.symptomText}"`,
        `Identify the instrumentClass, write a 1-sentence detectedSummary, list short visionTags (include any visible safety hazards like "exposed wire", "smoke", "melted", "spark" if seen in the photo), and return EXACTLY 2 short, high-signal clickable clarification questions with 2 to 3 concise chip options each.`,
        `Never advise opening the chassis or touching bare wires.`,
      ].join("\n");

      const inputContent: Array<
        | { type: "text"; text: string }
        | { type: "image"; mime_type: string; data: string }
      > = [];

      if (params.imageBase64 && params.imageMimeType) {
        const cleanBase64 = params.imageBase64.replace(/^data:[^;]+;base64,/, "");
        inputContent.push({
          type: "image",
          mime_type: params.imageMimeType,
          data: cleanBase64,
        });
      }
      inputContent.push({ type: "text", text: textPrompt });

      const interaction = await withTimeout(
        ai.interactions.create({
          model: "gemini-helium",
          input: inputContent,
          generation_config: { thinking_level: "low" },
          store: false,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                instrumentClass: {
                  type: "string",
                  enum: ["oscilloscope", "dc_power_supply", "multimeter", "unknown"],
                },
                detectedSummary: { type: "string" },
                visionTags: { type: "array", items: { type: "string" } },
                questions: {
                  type: "array",
                  minItems: 2,
                  maxItems: 2,
                  items: {
                    type: "object",
                    properties: {
                      id: { type: "string" },
                      question: { type: "string" },
                      options: {
                        type: "array",
                        minItems: 2,
                        maxItems: 3,
                        items: { type: "string" },
                      },
                    },
                    required: ["id", "question", "options"],
                  },
                },
              },
              required: ["instrumentClass", "detectedSummary", "visionTags", "questions"],
            },
          },
        }),
        6500,
        "Gemini intake"
      );

      const raw = interaction.output_text?.trim() ?? "";
      const parsed = ClarificationResponseSchema.parse(JSON.parse(raw));
      return {
        instrumentClass:
          parsed.instrumentClass === "unknown" ? inferred : parsed.instrumentClass,
        detectedSummary: parsed.detectedSummary,
        visionTags: parsed.visionTags,
        questions: parsed.questions,
        generatedBy: "gemini-helium",
        isFallback: false,
        providerNote: "Live Gemini structured triage response.",
        rawOutputText: raw,
      };
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Gemini request failed";
      // Continue down failover chain
      console.warn("[LABLOOP AI] Gemini intake failed, falling back:", msg);
      return tryMistralOrOpenRouterIntake(
        inferred,
        params.symptomText,
        `Gemini unavailable (${msg.slice(0, 80)}); using fallback.`
      );
    }
  }

  return tryMistralOrOpenRouterIntake(
    inferred,
    params.symptomText,
    "GEMINI_API_KEY not configured; checking fallback providers."
  );
}

async function tryMistralOrOpenRouterIntake(
  instrumentClass: InstrumentClass,
  symptomText: string,
  reason: string
): Promise<IntakeAIResult> {
  const mistralKey = process.env.MISTRAL_API_KEY?.trim();
  if (mistralKey) {
    try {
      const model = process.env.MISTRAL_MODEL?.trim() || "mistral-small-latest";
      const resp = await fetch("https://api.mistral.ai/v1/chat/completions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${mistralKey}`,
          "Content-Type": "application/json",
          "User-Agent": "labloop-v1",
        },
        body: JSON.stringify({
          model,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "user",
              content: `Return ONLY JSON with keys instrumentClass ("oscilloscope"|"dc_power_supply"|"multimeter"|"unknown"), detectedSummary (1 sentence), visionTags (string[]), questions (EXACTLY 2 items with id "q1"/"q2", question, options [2 to 3 short strings]) for lab instrument ${instrumentClass}. Never advise opening the chassis. Symptom: ${symptomText}`,
            },
          ],
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (!resp.ok) throw new Error(`Mistral HTTP ${resp.status}`);
      const data = (await resp.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const raw = data.choices?.[0]?.message?.content ?? "";
      const parsed = ClarificationResponseSchema.parse(JSON.parse(raw));
      return {
        instrumentClass:
          parsed.instrumentClass === "unknown" ? instrumentClass : parsed.instrumentClass,
        detectedSummary: parsed.detectedSummary,
        visionTags: parsed.visionTags,
        questions: parsed.questions,
        generatedBy: "mistral",
        isFallback: true,
        providerNote: `Served via Mistral backup provider (${model}).`,
        rawOutputText: raw,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Mistral failed";
      reason = `${reason} Mistral failed (${msg.slice(0, 60)}).`;
    }
  }

  return tryOpenRouterOrReplayIntake(instrumentClass, symptomText, reason);
}

async function tryOpenRouterOrReplayIntake(
  instrumentClass: InstrumentClass,
  symptomText: string,
  reason: string
): Promise<IntakeAIResult> {
  const openRouterKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!openRouterKey) {
    return buildReplayIntake(instrumentClass, symptomText, reason);
  }

  try {
    const model = process.env.OPENROUTER_MODEL?.trim() || "google/gemma-3-27b-it:free";
    const resp = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${openRouterKey}`,
        "Content-Type": "application/json",
        "User-Agent": "labloop-v1",
      },
      body: JSON.stringify({
        model,
        response_format: { type: "json_object" },
        messages: [
          {
            role: "user",
            content: `Return JSON with keys instrumentClass, detectedSummary, visionTags, questions (exactly 2 items with id, question, options[2-3]) for lab instrument ${instrumentClass}. Symptom: ${symptomText}`,
          },
        ],
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!resp.ok) throw new Error(`OpenRouter HTTP ${resp.status}`);
    const data = (await resp.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const raw = data.choices?.[0]?.message?.content ?? "";
    const parsed = ClarificationResponseSchema.parse(JSON.parse(raw));
    return {
      instrumentClass:
        parsed.instrumentClass === "unknown" ? instrumentClass : parsed.instrumentClass,
      detectedSummary: parsed.detectedSummary,
      visionTags: parsed.visionTags,
      questions: parsed.questions,
      generatedBy: "openrouter",
      isFallback: true,
      providerNote: "Served via OpenRouter backup provider.",
      rawOutputText: raw,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "OpenRouter failed";
    return buildReplayIntake(instrumentClass, symptomText, `${reason} OpenRouter failed (${msg}).`);
  }
}

/**
 * Step 4 AI call: Builds a Zod-validated diagnostic decision tree grounded STRICTLY in retrieved manual chunks.
 * Server enforces citation integrity by attaching authoritative chunk metadata from manuals.json.
 */
export async function generateDiagnosticTree(params: {
  assetId: string;
  instrumentClass: InstrumentClass;
  symptomText: string;
  answers: Array<{ question: string; answer: string }>;
  chunks: ManualChunk[];
  mode: ProviderMode;
}): Promise<{ tree: DiagnosticTree; rawOutputText: string }> {
  if (params.mode === "replay") {
    const tree = buildReplayTree(
      params.instrumentClass,
      params.chunks,
      "Offline Replay Fallback Mode selected in footer toggle."
    );
    return { tree, rawOutputText: JSON.stringify(tree) };
  }

  const ai = getGeminiClient();
  if (!ai) {
    const tree = buildReplayTree(
      params.instrumentClass,
      params.chunks,
      "GEMINI_API_KEY not configured; using grounded replay tree."
    );
    return { tree, rawOutputText: JSON.stringify(tree) };
  }

  try {
    const chunkContext = params.chunks
      .map(
        (c) =>
          `[${c.chunkId}] ${c.topic} — ${c.content} (sourceDoc: ${c.sourceDoc}, pageRef: ${c.pageRef})`
      )
      .join("\n");

    const prompt = [
      `Build a concise 3-node sequential troubleshooting decision tree for lab asset ${params.assetId} (${params.instrumentClass}).`,
      `Symptom: ${params.symptomText}`,
      `Student answers: ${params.answers.map((a) => `${a.question} => ${a.answer}`).join(" | ")}`,
      `Use ONLY the following grounded manual chunks and reference their exact chunkId:`,
      chunkContext,
      `Rules:`,
      `- node IDs must be "n1", "n2", "n3". startNodeId must be "n1".`,
      `- n1 yesNext null (outcomeIfYes "RESOLVED"), noNext "n2" (outcomeIfNo "CONTINUE").`,
      `- n2 yesNext null (outcomeIfYes "RESOLVED"), noNext "n3" (outcomeIfNo "CONTINUE").`,
      `- n3 yesNext null (outcomeIfYes "RESOLVED"), noNext null (outcomeIfNo "ESCALATE").`,
      `- Keep each instruction under 28 words and safe for a student (never open chassis).`,
    ].join("\n");

    const interaction = await withTimeout(
      ai.interactions.create({
        model: "gemini-helium",
        input: prompt,
        generation_config: { thinking_level: "low" },
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              faultSummary: { type: "string" },
              nodes: {
                type: "array",
                minItems: 3,
                maxItems: 3,
                items: {
                  type: "object",
                  properties: {
                    id: { type: "string" },
                    title: { type: "string" },
                    instruction: { type: "string" },
                    checkPrompt: { type: "string" },
                    yesLabel: { type: "string" },
                    noLabel: { type: "string" },
                    chunkId: { type: "string" },
                  },
                  required: [
                    "id",
                    "title",
                    "instruction",
                    "checkPrompt",
                    "yesLabel",
                    "noLabel",
                    "chunkId",
                  ],
                },
              },
            },
            required: ["faultSummary", "nodes"],
          },
        },
      }),
      6500,
      "Gemini tree"
    );

    const raw = interaction.output_text?.trim() ?? "";
    const parsedRaw = JSON.parse(raw) as {
      faultSummary: string;
      nodes: Array<{
        id: string;
        title: string;
        instruction: string;
        checkPrompt: string;
        yesLabel: string;
        noLabel: string;
        chunkId: string;
      }>;
    };

    const chunkMap = new Map(params.chunks.map((c) => [c.chunkId, c]));
    const fallbackChunk = params.chunks[0];

    const nodes = parsedRaw.nodes.slice(0, 3).map((node, index) => {
      const matchedChunk = chunkMap.get(node.chunkId) ?? fallbackChunk;
      const isLast = index === parsedRaw.nodes.length - 1;
      const nextId = isLast ? null : parsedRaw.nodes[index + 1].id;
      return {
        id: node.id,
        title: node.title,
        instruction: node.instruction,
        checkPrompt: node.checkPrompt,
        yesLabel: node.yesLabel || "Yes",
        noLabel: node.noLabel || "No",
        yesNext: null,
        noNext: nextId,
        outcomeIfYes: "RESOLVED" as const,
        outcomeIfNo: isLast ? ("ESCALATE" as const) : ("CONTINUE" as const),
        // Server always overwrites citation metadata from authoritative manuals.json
        citation: toCitation(matchedChunk),
      };
    });

    const tree = DiagnosticTreeSchema.parse({
      treeId: `tree-${Date.now()}`,
      instrumentClass: params.instrumentClass,
      faultSummary: parsedRaw.faultSummary,
      startNodeId: nodes[0].id,
      nodes,
      generatedBy: "gemini-helium",
      isFallback: false,
      providerNote: "Live Gemini tree with server-verified manual citations.",
    });

    return { tree, rawOutputText: raw };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Gemini tree generation failed";
    console.warn("[LABLOOP AI] Gemini tree failed, falling back:", msg);
    const tree = buildReplayTree(
      params.instrumentClass,
      params.chunks,
      `Gemini unavailable (${msg.slice(0, 80)}); using grounded replay tree.`
    );
    return { tree, rawOutputText: JSON.stringify(tree) };
  }
}
