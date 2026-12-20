/**
 * @file server/visualGuide.ts
 * @description Multi-panel (6 or 9) 9:16 / 16:9 illustrated SOP generator.
 * Uses a free-first provider chain so students get real artwork without paid keys:
 *  1. Pollinations Turbo (`image.pollinations.ai`, zero key, fast small model)
 *  2. Pollinations Flux (`image.pollinations.ai`, zero key, higher detail)
 *  3. Hugging Face Inference Router (`HF_TOKEN`, `FLUX.1-schnell`)
 *  4. Cloudflare Workers AI (`CLOUDFLARE_ACCOUNT_ID` + `CLOUDFLARE_API_TOKEN`)
 *  5. Gemini Image (`gemini-3.1-flash-lite-image`, requires paid Gemini key)
 *  6. Instant grounded SVG storyboard sheet (100% offline fallback)
 */

import { GoogleGenAI } from "@google/genai";
import type { IndexedSopChunk } from "../ml-model/mlEngine.ts";

export interface KeyframeStep {
  frameNumber: number;
  title: string;
  action: string;
  safetyNote: string;
}

export type StoryboardAspect = "9:16" | "16:9";
export type StoryboardPanels = 6 | 9;
export type ImageProvider =
  | "auto"
  | "pollinations-turbo"
  | "pollinations-flux"
  | "huggingface-schnell"
  | "cloudflare-flux"
  | "gemini-image"
  | "svg-only";

export interface VisualGuideResult {
  title: string;
  lab: string;
  instrument: string;
  studentName: string;
  taskPrompt: string;
  aspectRatio: StoryboardAspect;
  panelCount: StoryboardPanels;
  imageProvider: ImageProvider;
  frames: KeyframeStep[];
  svgMarkup: string;
  imageDataUrl?: string;
  sourceChunks: Array<{ chunkId: string; sourceDoc: string; pageRef: string }>;
  guardrailsApplied: string[];
  generatedBy:
    | "pollinations-turbo"
    | "pollinations-flux"
    | "huggingface-schnell"
    | "cloudflare-flux"
    | "gemini-3.1-flash-lite-image"
    | "gemini-helium-storyboard"
    | "deterministic-rag-storyboard";
  generationNote?: string;
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapLines(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (lines.length < maxLines && current) {
    lines.push(current.length > maxChars ? `${current.slice(0, maxChars - 1)}…` : current);
  }
  return lines;
}

/**
 * Simple inline vector instrument illustration icon per panel so fallback SVG
 * still looks like an illustrated instructional sheet.
 */
function renderInstrumentSketch(
  instrumentClass: string,
  cx: number,
  cy: number,
  frameIndex: number
): string {
  const accent = frameIndex === 0 ? "#0f766e" : frameIndex % 2 === 0 ? "#0d9488" : "#0284c7";
  if (instrumentClass === "oscilloscope" || instrumentClass === "function_generator") {
    return `
      <rect x="${cx - 44}" y="${cy - 20}" width="88" height="40" rx="4" fill="#f1f5f9" stroke="#334155" stroke-width="1.5"/>
      <rect x="${cx - 38}" y="${cy - 14}" width="48" height="28" rx="2" fill="#0f172a"/>
      <path d="M ${cx - 34} ${cy} Q ${cx - 26} ${cy - 10}, ${cx - 18} ${cy} T ${cx - 2} ${cy} T ${cx + 6} ${cy - 4}" fill="none" stroke="#2dd4bf" stroke-width="1.8"/>
      <circle cx="${cx + 22}" cy="${cy - 6}" r="4" fill="${accent}"/>
      <circle cx="${cx + 34}" cy="${cy - 6}" r="4" fill="#64748b"/>
      <circle cx="${cx + 22}" cy="${cy + 8}" r="3.5" fill="#94a3b8"/>
      <circle cx="${cx + 34}" cy="${cy + 8}" r="3.5" fill="#94a3b8"/>
    `;
  }
  if (instrumentClass === "titration_burette" || instrumentClass === "ph_meter") {
    return `
      <line x1="${cx - 18}" y1="${cy - 22}" x2="${cx - 18}" y2="${cy + 20}" stroke="#334155" stroke-width="2"/>
      <rect x="${cx - 4}" y="${cy - 20}" width="8" height="26" rx="1" fill="#e0f2fe" stroke="${accent}" stroke-width="1.5"/>
      <path d="M ${cx - 14} ${cy + 18} L ${cx - 6} ${cy + 6} L ${cx + 6} ${cy + 6} L ${cx + 14} ${cy + 18} Z" fill="#fce7f3" stroke="#334155" stroke-width="1.5"/>
      <circle cx="${cx}" cy="${cy + 9}" r="1.8" fill="#0284c7"/>
    `;
  }
  if (instrumentClass === "compound_microscope" || instrumentClass === "centrifuge") {
    return `
      <rect x="${cx - 18}" y="${cy + 14}" width="36" height="6" rx="2" fill="#334155"/>
      <path d="M ${cx - 6} ${cy + 14} Q ${cx - 16} ${cy}, ${cx - 4} ${cy - 14} L ${cx + 8} ${cy - 20}" fill="none" stroke="#334155" stroke-width="3" stroke-linecap="round"/>
      <rect x="${cx - 14}" y="${cy + 2}" width="24" height="3" fill="${accent}"/>
      <circle cx="${cx + 6}" cy="${cy - 4}" r="6" fill="none" stroke="${accent}" stroke-width="2"/>
    `;
  }
  return `
    <rect x="${cx - 26}" y="${cy - 18}" width="52" height="36" rx="5" fill="#f1f5f9" stroke="#334155" stroke-width="1.5"/>
    <rect x="${cx - 18}" y="${cy - 11}" width="36" height="12" rx="2" fill="#0f172a"/>
    <circle cx="${cx - 10}" cy="${cy + 9}" r="3.5" fill="${accent}"/>
    <circle cx="${cx + 10}" cy="${cy + 9}" r="3.5" fill="#dc2626"/>
  `;
}

export function renderStoryboardSvg(params: {
  title: string;
  lab: string;
  instrument: string;
  instrumentClass: string;
  taskPrompt?: string;
  studentName: string;
  quotaUsed: number;
  quotaLimit: number;
  aspectRatio: StoryboardAspect;
  panelCount: StoryboardPanels;
  frames: KeyframeStep[];
  citationsText: string;
}): string {
  const isVertical = params.aspectRatio === "9:16";
  const W = isVertical ? 720 : 1280;
  const H = isVertical ? 1280 : 720;
  const cols = isVertical ? (params.panelCount === 6 ? 2 : 3) : 3;
  const rows = Math.ceil(params.panelCount / cols);

  const padX = isVertical ? 28 : 36;
  const topHeaderH = isVertical ? 114 : 96;
  const footerH = 42;
  const gap = isVertical ? 14 : 16;
  const cellW = (W - padX * 2 - gap * (cols - 1)) / cols;
  const cellH = (H - topHeaderH - footerH - gap * (rows - 1) - 16) / rows;
  const maxChars = isVertical ? (cols === 2 ? 32 : 24) : 40;

  const cards = params.frames
    .slice(0, params.panelCount)
    .map((frame, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = padX + col * (cellW + gap);
      const y = topHeaderH + row * (cellH + gap);
      const titleText = escapeXml(
        frame.title.length > (isVertical ? 22 : 30)
          ? `${frame.title.slice(0, isVertical ? 21 : 29)}…`
          : frame.title
      );
      const actionLines = wrapLines(frame.action, maxChars, 3);
      const sketchY = y + (isVertical ? 104 : 84);
      const textStartY = sketchY + (isVertical ? 46 : 38);

      const actionSvg = actionLines
        .map(
          (line, li) =>
            `<text x="${x + 14}" y="${textStartY + li * 17}" fill="#334155" font-size="${
              isVertical ? 11.5 : 12.5
            }" font-family="Plus Jakarta Sans, Arial, sans-serif">${escapeXml(line)}</text>`
        )
        .join("");

      return `
        <g>
          <rect x="${x}" y="${y}" width="${cellW}" height="${cellH}" rx="10" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5"/>
          <rect x="${x}" y="${y}" width="${cellW}" height="6" rx="3" fill="${i === 0 ? "#0f766e" : i === params.panelCount - 1 ? "#15803d" : "#0d9488"}" opacity="${i === 0 || i === params.panelCount - 1 ? 1 : 0.45}"/>
          <rect x="${x + 12}" y="${y + 16}" width="28" height="22" rx="4" fill="#0f172a"/>
          <text x="${x + 26}" y="${y + 31}" text-anchor="middle" fill="#ffffff" font-size="11" font-weight="700" font-family="IBM Plex Mono, monospace">${String(
            frame.frameNumber
          ).padStart(2, "0")}</text>
          <text x="${x + 48}" y="${y + 31}" fill="#0f172a" font-size="${
            isVertical ? 12 : 13
          }" font-weight="700" font-family="Plus Jakarta Sans, Arial, sans-serif">${titleText}</text>
          ${renderInstrumentSketch(params.instrumentClass, x + cellW / 2, sketchY, i)}
          ${actionSvg}
          <text x="${x + 14}" y="${y + cellH - 12}" fill="#b45309" font-size="10.5" font-weight="600" font-family="Plus Jakarta Sans, Arial, sans-serif">${escapeXml(
            `Check: ${frame.safetyNote.slice(0, maxChars)}`
          )}</text>
        </g>
      `;
    })
    .join("");

  const goalLine = (params.taskPrompt ?? "").trim();
  const shortGoal = goalLine
    ? goalLine.length > (isVertical ? 68 : 96)
      ? `${goalLine.slice(0, isVertical ? 67 : 95)}…`
      : goalLine
    : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
    <rect width="${W}" height="${H}" fill="#f8fafc"/>
    <text x="${padX}" y="38" fill="#0f766e" font-size="${isVertical ? 20 : 23}" font-weight="700" font-family="Plus Jakarta Sans, Arial, sans-serif">${escapeXml(
      params.title
    )}</text>
    <text x="${padX}" y="62" fill="#475569" font-size="12" font-family="IBM Plex Mono, monospace">${escapeXml(
      `${params.lab} · ${params.aspectRatio} · ${params.panelCount}-Step Illustrated SOP`
    )}</text>
    ${
      shortGoal
        ? `<text x="${padX}" y="84" fill="#0f172a" font-size="11.5" font-weight="600" font-family="Plus Jakarta Sans, Arial, sans-serif">${escapeXml(
            `Goal: ${shortGoal}`
          )}</text>`
        : ""
    }
    <text x="${W - padX}" y="${isVertical ? 102 : 42}" text-anchor="end" fill="#0f766e" font-size="11.5" font-weight="600" font-family="IBM Plex Mono, monospace">${escapeXml(
      `Student: ${params.studentName} · ${params.quotaUsed}/${params.quotaLimit} today`
    )}</text>
    ${cards}
    <text x="${padX}" y="${H - 16}" fill="#64748b" font-size="10.5" font-family="IBM Plex Mono, monospace">${escapeXml(
      `Sources: ${params.citationsText} · Grounded offline SVG sheet`
    )}</text>
  </svg>`;
}

function buildDeterministicFrames(
  chunk: IndexedSopChunk,
  taskPrompt: string,
  panelCount: StoryboardPanels
): KeyframeStep[] {
  const baseSteps = chunk.procedureSteps ?? [
    "Inspect cables, glassware, and bench clearance before starting.",
    "Verify power supply or reagent setup against the lab sheet.",
    chunk.content,
    chunk.quickCheck,
  ];

  const allNine: KeyframeStep[] = [
    {
      frameNumber: 1,
      title: "PPE & Bench Prep",
      action: `Wear lab coat/goggles and clear space for ${chunk.instrument}.`,
      safetyNote: "Keep liquids clear of mains sockets.",
    },
    {
      frameNumber: 2,
      title: "Visual Inspection",
      action: baseSteps[0] ?? "Inspect cables, probes, seals, or glassware.",
      safetyNote: "Never energize frayed cords.",
    },
    {
      frameNumber: 3,
      title: "Initial Setup / Zero",
      action: baseSteps[1] ?? "Set initial ranges, zero error, or tare.",
      safetyNote: "Verify rated limits first.",
    },
    {
      frameNumber: 4,
      title: "Core Operation",
      action: baseSteps[2] ?? chunk.content.slice(0, 100),
      safetyNote: "Follow SOP order strictly.",
    },
    {
      frameNumber: 5,
      title: "Calibration Check",
      action: baseSteps[3] ?? chunk.quickCheck,
      safetyNote: "Confirm standard test signal.",
    },
    {
      frameNumber: 6,
      title: "Run Procedure",
      action: baseSteps[4] ?? `Perform: ${taskPrompt.slice(0, 80)}`,
      safetyNote: "Avoid forced torque or spills.",
    },
    {
      frameNumber: 7,
      title: "Read & Log Data",
      action: baseSteps[5] ?? "Record stable readings with proper units.",
      safetyNote: "Avoid parallax reading error.",
    },
    {
      frameNumber: 8,
      title: "Verify Repeatability",
      action: baseSteps[6] ?? "Repeat check to verify steady output.",
      safetyNote: "Report drift in Fault Help.",
    },
    {
      frameNumber: 9,
      title: "Safe Shutdown",
      action: "Power OFF, disconnect leads, and tidy lab bench.",
      safetyNote: "Leave unit safe and unpowered.",
    },
  ];

  return panelCount === 6
    ? [allNine[0], allNine[1], allNine[3], allNine[4], allNine[6], allNine[8]].map(
        (f, i) => ({ ...f, frameNumber: i + 1 })
      )
    : allNine;
}

function dimensionsForAspect(aspectRatio: StoryboardAspect): { width: number; height: number } {
  return aspectRatio === "9:16" ? { width: 576, height: 1024 } : { width: 1024, height: 576 };
}

function buildCompactImagePrompt(
  instrument: string,
  lab: string,
  taskPrompt: string,
  aspectRatio: StoryboardAspect,
  panelCount: StoryboardPanels,
  frames: KeyframeStep[]
): string {
  const grid =
    aspectRatio === "9:16"
      ? panelCount === 6
        ? "2x3 vertical grid"
        : "3x3 vertical grid"
      : panelCount === 6
        ? "3x2 horizontal grid"
        : "3x3 grid";
  const cleanGoal = taskPrompt.replace(/\s+/g, " ").trim().slice(0, 140);
  const titles = frames
    .slice(0, panelCount)
    .map((f) => `${f.frameNumber}.${f.title}`)
    .join(", ");
  // Place exact instrument + custom student goal FIRST so URL truncation never drops them.
  return `${instrument} (${lab}) — ${cleanGoal}. Clean animated flat-vector lab tutorial storyboard poster, ${grid} of ${panelCount} numbered panels, off-white background, teal accents, dark ink outlines, gloved hands, textbook diagram: ${titles}. No watermark.`;
}

/**
 * Custom end-to-end animated visual SOP prompt builder authored by Team Fullstack Shinobi.
 * Always centers the exact instrument name requested by the student across setup,
 * calibration, safe operation, live testing/verification, and reading/shutdown in 6-9 frames.
 */
export function buildAnimatedProcedurePrompt(opts: {
  instrumentName: string;
  lab: string;
  goal: string;
  aspectRatio: StoryboardAspect;
  panelCount: StoryboardPanels;
  frames: KeyframeStep[];
}): string {
  const gridSpec =
    opts.aspectRatio === "9:16"
      ? opts.panelCount === 6
        ? "vertical 2 columns by 3 rows (6 neat rounded comic panels)"
        : "vertical 3 columns by 3 rows (9 neat rounded comic panels)"
      : opts.panelCount === 6
        ? "horizontal 3 columns by 2 rows (6 neat rounded comic panels)"
        : "horizontal 3 columns by 3 rows (9 neat rounded comic panels)";

  const panelDescriptions = opts.frames
    .map(
      (f) =>
        `Panel ${String(f.frameNumber).padStart(2, "0")}: "${f.title}" — ${f.action} [Safety cue: ${f.safetyNote}]`
    )
    .join("\n");

  return [
    `Create a SINGLE ultra-clean, publication-grade animated-style scientific storyboard poster (${opts.aspectRatio}) with a ${gridSpec}.`,
    `Exact Instrument Featured: "${opts.instrumentName}" (${opts.lab}).`,
    `Student Goal: Show the complete end-to-end procedure — how to SET UP, SAFELY OPERATE, TEST/VERIFY, and CHECK RESULTS on "${opts.instrumentName}" step by step (${opts.goal}).`,
    `Visual Direction: crisp off-white laboratory textbook canvas (#F8FAFC), clean dark-slate line art, deep teal (#0F766E) numbered step badges (01–0${opts.panelCount}), consistent animated rendering of the SAME "${opts.instrumentName}" hardware across every frame, friendly gloved hands turning exact knobs/probes/glassware, directional motion arrows showing knob turns and signal/liquid flow, subtle green checkmark on the final verification test frame, short legible labels under each panel, zero watermarks, zero dark neon glow.`,
    `Top Title Banner: "${opts.instrumentName} — Setup, Operation & Test (${opts.panelCount}-Step Animated Guide)"`,
    `Frame-by-Frame Sequence:`,
    panelDescriptions,
  ].join("\n");
}

async function tryPollinationsImage(
  compactPrompt: string,
  aspectRatio: StoryboardAspect,
  model: "turbo" | "flux",
  timeoutMs: number
): Promise<{ dataUrl: string; note: string } | null> {
  const { width, height } = dimensionsForAspect(aspectRatio);
  const encoded = encodeURIComponent(compactPrompt.slice(0, 580));
  const seed = Math.floor(Math.random() * 100000);
  const apiKey = process.env.POLLINATIONS_API_KEY?.trim();
  const keyParam = apiKey ? `&key=${encodeURIComponent(apiKey)}` : "";
  const url = `https://image.pollinations.ai/prompt/${encoded}?model=${model}&width=${width}&height=${height}&nologo=true&seed=${seed}${keyParam}`;
  const headers: Record<string, string> = { "User-Agent": "labloop-v2" };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  const res = await fetch(url, {
    method: "GET",
    headers,
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const errJson = (await res.json()) as {
        error?: { code?: string; message?: string };
      };
      if (errJson.error?.code === "FREE_LIMIT" || res.status === 402) {
        const retryMatch = errJson.error?.message?.match(/Retry after\s+\d+s/i);
        const hint = retryMatch ? ` (${retryMatch[0].toLowerCase()})` : " (1 image/45s free limit)";
        throw new Error(`RATE_LIMIT_402: Pollinations free limit reached${hint}`);
      }
      if (errJson.error?.message) {
        detail = `${detail}: ${errJson.error.message.slice(0, 70)}`;
      }
    } catch (parseErr) {
      if (parseErr instanceof Error && parseErr.message.startsWith("RATE_LIMIT_402:")) {
        throw parseErr;
      }
    }
    throw new Error(`Pollinations ${model} ${detail}`);
  }
  const contentType = res.headers.get("content-type") || "";
  if (!contentType.startsWith("image/")) {
    throw new Error(`Pollinations ${model} returned non-image (${contentType || "unknown"})`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 2000) {
    throw new Error(`Pollinations ${model} image payload too small`);
  }
  return {
    dataUrl: `data:${contentType.split(";")[0]};base64,${buf.toString("base64")}`,
    note: `Drawn free via Pollinations (${model}${apiKey ? ", key" : ", no key"}) in ${aspectRatio} (${width}×${height}).`,
  };
}

async function tryHuggingFaceImage(
  compactPrompt: string,
  aspectRatio: StoryboardAspect,
  timeoutMs: number
): Promise<{ dataUrl: string; note: string } | null> {
  const token = process.env.HF_TOKEN?.trim();
  if (!token) {
    throw new Error("HF_TOKEN not configured");
  }
  const model = process.env.HF_IMAGE_MODEL?.trim() || "black-forest-labs/FLUX.1-schnell";
  const { width, height } = dimensionsForAspect(aspectRatio);
  const res = await fetch(`https://router.huggingface.co/hf-inference/models/${model}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      inputs: compactPrompt,
      parameters: { width, height, num_inference_steps: 4 },
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    throw new Error(`Hugging Face HTTP ${res.status}`);
  }
  const contentType = res.headers.get("content-type") || "image/png";
  if (!contentType.startsWith("image/")) {
    throw new Error(`Hugging Face returned non-image (${contentType})`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 2000) {
    throw new Error("Hugging Face image payload too small");
  }
  return {
    dataUrl: `data:${contentType.split(";")[0]};base64,${buf.toString("base64")}`,
    note: `Drawn free via Hugging Face (${model}) in ${aspectRatio}.`,
  };
}

async function tryCloudflareWorkersImage(
  compactPrompt: string,
  aspectRatio: StoryboardAspect,
  timeoutMs: number
): Promise<{ dataUrl: string; note: string } | null> {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID?.trim();
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (!accountId || !apiToken) {
    throw new Error("Cloudflare Workers AI env vars not configured");
  }
  const model =
    process.env.CLOUDFLARE_IMAGE_MODEL?.trim() || "@cf/black-forest-labs/flux-1-schnell";
  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ prompt: compactPrompt, steps: 4 }),
      signal: AbortSignal.timeout(timeoutMs),
    }
  );
  if (!res.ok) {
    throw new Error(`Cloudflare AI HTTP ${res.status}`);
  }
  const contentType = res.headers.get("content-type") || "";
  if (contentType.includes("application/json")) {
    const json = (await res.json()) as { result?: { image?: string } };
    if (!json.result?.image) throw new Error("Cloudflare AI returned empty image JSON");
    return {
      dataUrl: `data:image/jpeg;base64,${json.result.image}`,
      note: `Drawn free via Cloudflare Workers AI (${model}) in ${aspectRatio}.`,
    };
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 2000) throw new Error("Cloudflare AI image payload too small");
  return {
    dataUrl: `data:${contentType.split(";")[0] || "image/png"};base64,${buf.toString("base64")}`,
    note: `Drawn free via Cloudflare Workers AI (${model}) in ${aspectRatio}.`,
  };
}

export async function generateVisualProcedureGuide(params: {
  studentName: string;
  instrumentName?: string;
  taskPrompt: string;
  matchedChunks: IndexedSopChunk[];
  quotaUsed: number;
  quotaLimit: number;
  aspectRatio?: StoryboardAspect;
  panelCount?: StoryboardPanels;
  imageProvider?: ImageProvider;
  mode: "live" | "replay";
}): Promise<VisualGuideResult> {
  const aspectRatio: StoryboardAspect = params.aspectRatio ?? "9:16";
  const panelCount: StoryboardPanels = params.panelCount ?? 9;
  const imageProvider: ImageProvider = params.imageProvider ?? "auto";
  const primary = params.matchedChunks[0];
  const resolvedInstrument = params.instrumentName?.trim() || primary.instrument;
  const guardrailsApplied = [
    "Deterministic electrical/chemical hazard pre-check passed",
    "Grounded strictly in retrieved UGC/AICTE SOP manual chunks",
    "Per-student daily generation quota enforced server-side (max 5/day)",
  ];

  let frames = buildDeterministicFrames(primary, params.taskPrompt, panelCount);
  let imageDataUrl: string | undefined;
  let generatedBy: VisualGuideResult["generatedBy"] = "deterministic-rag-storyboard";
  let generationNote = "Grounded illustrated SVG storyboard preview.";

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const hasGeminiKey = Boolean(apiKey && apiKey !== "MY_GEMINI_API_KEY");
  const ai =
    hasGeminiKey && params.mode === "live"
      ? new GoogleGenAI({
          apiKey,
          httpOptions: { headers: { "User-Agent": "labloop-v1" } },
        })
      : null;

  // Hard Vercel-safe wall-clock budget (22s < vercel.json maxDuration 30s)
  const deadline = Date.now() + 22000;
  const remainingMs = () => deadline - Date.now();

  // Step 1: Refine exact step captions strictly from grounded SOP chunks when Gemini text is available
  if (ai && params.mode === "live" && remainingMs() > 7000) {
    const sopContext = params.matchedChunks
      .map(
        (c) =>
          `[${c.chunkId}] ${c.instrument}: ${c.content} Steps: ${(c.procedureSteps ?? []).join(" | ")}`
      )
      .join("\n");

    try {
      const planInteraction = await Promise.race([
        ai.interactions.create({
          model: "gemini-helium",
          input: [
            `Create exactly ${panelCount} numbered animated storyboard frames (1..${panelCount}) showing the COMPLETE end-to-end procedure for "${resolvedInstrument}" (${primary.lab}): setup, calibration/alignment, safe operation, live verification test, reading results, and safe shutdown.`,
            `Student goal: "${params.taskPrompt}"`,
            `Grounded SOP context ONLY (never invent unsafe steps or fake page numbers):`,
            sopContext,
            `Return JSON frames[] with frameNumber, title (max 4 words), action (max 14 words), safetyNote (max 8 words).`,
          ].join("\n"),
          generation_config: { thinking_level: "low" },
          store: false,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                frames: {
                  type: "array",
                  minItems: panelCount,
                  maxItems: panelCount,
                  items: {
                    type: "object",
                    properties: {
                      frameNumber: { type: "integer" },
                      title: { type: "string" },
                      action: { type: "string" },
                      safetyNote: { type: "string" },
                    },
                    required: ["frameNumber", "title", "action", "safetyNote"],
                  },
                },
              },
              required: ["frames"],
            },
          },
        }),
        new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("Gemini step plan timeout")), 4500)
        ),
      ]);
      const parsedPlan = JSON.parse(planInteraction.output_text?.trim() ?? "{}") as {
        frames?: KeyframeStep[];
      };
      if (Array.isArray(parsedPlan.frames) && parsedPlan.frames.length === panelCount) {
        frames = parsedPlan.frames.map((f, idx) => ({
          frameNumber: idx + 1,
          title: f.title,
          action: f.action,
          safetyNote: f.safetyNote,
        }));
        generatedBy = "gemini-helium-storyboard";
      }
    } catch (err) {
      console.warn(
        "[LABLOOP Visual Guide] Gemini step plan fallback:",
        err instanceof Error ? err.message : err
      );
    }
  }

  // Step 2: Run free-first small/fast image generation chain (unless replay or svg-only)
  if (params.mode === "live" && imageProvider !== "svg-only") {
    const compactPrompt = buildCompactImagePrompt(
      resolvedInstrument,
      primary.lab,
      params.taskPrompt,
      aspectRatio,
      panelCount,
      frames
    );

    const detailedPrompt = buildAnimatedProcedurePrompt({
      instrumentName: resolvedInstrument,
      lab: primary.lab,
      goal: params.taskPrompt,
      aspectRatio,
      panelCount,
      frames,
    });

    const chain: Array<
      "pollinations-turbo" | "pollinations-flux" | "huggingface-schnell" | "cloudflare-flux" | "gemini-image"
    > =
      imageProvider === "auto"
        ? [
            "pollinations-turbo",
            "pollinations-flux",
            "huggingface-schnell",
            "cloudflare-flux",
            "gemini-image",
          ]
        : [imageProvider];

    const failures: string[] = [];
    let pollinationsRateLimited = false;

    for (const candidate of chain) {
      const budget = Math.min(11500, remainingMs());
      if (budget < 2500) {
        failures.push("deadline reached before completing provider chain");
        break;
      }

      try {
        if (candidate === "pollinations-turbo") {
          const out = await tryPollinationsImage(compactPrompt, aspectRatio, "turbo", budget);
          if (out) {
            imageDataUrl = out.dataUrl;
            generatedBy = "pollinations-turbo";
            generationNote = out.note;
            break;
          }
        } else if (candidate === "pollinations-flux") {
          // Both Pollinations models share the same free IP rate limit — skip duplicate 402 wait
          if (pollinationsRateLimited) continue;
          const out = await tryPollinationsImage(compactPrompt, aspectRatio, "flux", budget);
          if (out) {
            imageDataUrl = out.dataUrl;
            generatedBy = "pollinations-flux";
            generationNote = out.note;
            break;
          }
        } else if (candidate === "huggingface-schnell") {
          if (imageProvider === "auto" && !process.env.HF_TOKEN?.trim()) continue;
          const out = await tryHuggingFaceImage(compactPrompt, aspectRatio, budget);
          if (out) {
            imageDataUrl = out.dataUrl;
            generatedBy = "huggingface-schnell";
            generationNote = out.note;
            break;
          }
        } else if (candidate === "cloudflare-flux") {
          if (
            imageProvider === "auto" &&
            (!process.env.CLOUDFLARE_ACCOUNT_ID?.trim() ||
              !process.env.CLOUDFLARE_API_TOKEN?.trim())
          ) {
            continue;
          }
          const out = await tryCloudflareWorkersImage(compactPrompt, aspectRatio, budget);
          if (out) {
            imageDataUrl = out.dataUrl;
            generatedBy = "cloudflare-flux";
            generationNote = out.note;
            break;
          }
        } else if (candidate === "gemini-image") {
          if (!ai) {
            if (imageProvider === "gemini-image") failures.push("GEMINI_API_KEY not configured");
            continue;
          }
          const imgInteraction = await Promise.race([
            ai.interactions.create({
              model: "gemini-3.1-flash-lite-image",
              input: detailedPrompt,
              response_format: {
                type: "image",
                aspect_ratio: aspectRatio,
              },
              store: false,
            }),
            new Promise<never>((_, reject) =>
              setTimeout(() => reject(new Error("Gemini Image timeout")), budget)
            ),
          ]);
          const img = imgInteraction.output_image;
          if (img?.data) {
            const mimeType = img.mime_type || "image/png";
            imageDataUrl = `data:${mimeType};base64,${img.data}`;
            generatedBy = "gemini-3.1-flash-lite-image";
            generationNote = `Drawn via Gemini Image (gemini-3.1-flash-lite-image) in ${aspectRatio} · ${panelCount} panels.`;
            break;
          }
          failures.push("Gemini Image returned no image");
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : "unavailable";
        if (msg.startsWith("RATE_LIMIT_402:")) {
          pollinationsRateLimited = true;
          failures.push(msg.replace("RATE_LIMIT_402: ", ""));
        } else {
          failures.push(`${candidate}: ${msg.slice(0, 80)}`);
        }
        console.warn(`[LABLOOP Visual Guide] ${candidate} failed:`, msg);
      }
    }

    if (!imageDataUrl && failures.length > 0) {
      generationNote = `Online image models busy (${failures[0]}) — showing instant grounded ${aspectRatio} SVG sheet tailored to your prompt.`;
    }
  } else if (imageProvider === "svg-only") {
    generationNote = `Instant offline ${aspectRatio} SVG storyboard (${panelCount} panels, zero network delay).`;
  }

  const title = `${resolvedInstrument} — ${panelCount}-Step Animated SOP`;
  const citationsText = params.matchedChunks
    .map((c) => `${c.chunkId} (${c.pageRef})`)
    .join(" · ");

  const svgMarkup = renderStoryboardSvg({
    title,
    lab: primary.lab,
    instrument: primary.instrument,
    instrumentClass: primary.instrumentClass,
    taskPrompt: params.taskPrompt,
    studentName: params.studentName,
    quotaUsed: params.quotaUsed,
    quotaLimit: params.quotaLimit,
    aspectRatio,
    panelCount,
    frames,
    citationsText,
  });

  return {
    title,
    lab: primary.lab,
    instrument: primary.instrument,
    studentName: params.studentName,
    taskPrompt: params.taskPrompt,
    aspectRatio,
    panelCount,
    imageProvider,
    frames,
    svgMarkup,
    imageDataUrl,
    sourceChunks: params.matchedChunks.map((c) => ({
      chunkId: c.chunkId,
      sourceDoc: c.sourceDoc,
      pageRef: c.pageRef,
    })),
    guardrailsApplied,
    generatedBy,
    generationNote,
  };
}
