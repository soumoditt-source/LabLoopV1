/**
 * @file server/routes/triage.ts
 * @description Orchestrates the 2-step fault triage pipeline:
 *  1. PRE-AI Safety Gate -> 2-question clarification -> POST-AI Safety Gate
 *  2. Manual RAG lookup -> Zod-validated decision tree -> POST-AI Safety Gate
 * Any electrical or thermal hazard locks the flow and pins an URGENT ticket.
 * Author: Team Fullstack Shinobi
 */

import { Router } from "express";
import {
  generateClarifications,
  generateDiagnosticTree,
  inferInstrumentClass,
} from "../aiProvider.ts";
import {
  evaluateFaultMemory,
  retrieveManualChunks,
  toCitation,
} from "../../ml-model/ragRetriever.ts";
import { runSafetyGate } from "../safetyGate.ts";
import {
  DiagnosticRequestSchema,
  IntakeRequestSchema,
} from "../schemas/diagnosticSchema.ts";
import { store } from "../store.ts";

export const triageRouter = Router();

/**
 * POST /api/triage/intake
 * Runs PRE-AI Safety Gate -> Multimodal AI / Replay 2-question clarification -> POST-AI Safety Gate.
 * If hazard is detected at either gate, immediately creates an URGENT ESCALATED_HAZARD ticket.
 */
triageRouter.post("/intake", async (req, res) => {
  const parsed = IntakeRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "Invalid intake payload",
      details: parsed.error.flatten(),
    });
    return;
  }

  const input = parsed.data;
  const asset = store.getAssetById(input.assetId);
  const inferredClass = inferInstrumentClass(asset?.instrumentClass, input.symptomText);
  const faultMemory = evaluateFaultMemory(asset, store.getTickets(), input.symptomText);
  const preChunks = retrieveManualChunks(inferredClass, input.symptomText, 3);

  // 1) PRE-AI DETERMINISTIC SAFETY GATE
  const preSafety = runSafetyGate({
    stage: "PRE_AI",
    text: input.symptomText,
    visionFlags: input.visionTags,
    samplePresetHazard: input.sampleId === "hazard-exposed-wire",
  });

  if (preSafety.triggered) {
    const escalation = store.createOrMergeTicket({
      assetId: input.assetId,
      instrumentClass: inferredClass,
      symptomText: input.symptomText,
      imageUrl: undefined,
      stepsTried: [],
      clarifications: [],
      citations: preChunks.slice(0, 1).map(toCitation),
      hazardTriggered: true,
      hazardKeywords: preSafety.matchedKeywords,
      reportedBy: "Safety Gate (PRE-AI)",
      generatedBy: "deterministic-safety-gate",
    });

    res.json({
      status: "HAZARD_LOCKED",
      asset: asset ?? null,
      instrumentClass: inferredClass,
      safety: preSafety,
      faultMemory,
      citations: preChunks.slice(0, 1).map(toCitation),
      escalatedTicket: escalation.ticket,
      generatedBy: "deterministic-safety-gate",
      isFallback: false,
    });
    return;
  }

  // 2) AI / REPLAY 2-QUESTION ADAPTIVE CLARIFICATION
  const aiResult = await generateClarifications({
    assetId: input.assetId,
    assetClass: asset?.instrumentClass,
    symptomText: input.symptomText,
    imageBase64: input.imageBase64,
    imageMimeType: input.imageMimeType,
    mode: input.mode,
  });

  // 3) POST-AI DETERMINISTIC SAFETY GATE (scans AI vision tags + output text)
  const postSafety = runSafetyGate({
    stage: "POST_AI",
    text: input.symptomText,
    visionFlags: [...input.visionTags, ...aiResult.visionTags],
    aiOutputText: aiResult.rawOutputText,
  });

  if (postSafety.triggered) {
    const escalation = store.createOrMergeTicket({
      assetId: input.assetId,
      instrumentClass: aiResult.instrumentClass,
      symptomText: input.symptomText,
      imageUrl: undefined,
      stepsTried: [],
      clarifications: [],
      citations: preChunks.slice(0, 1).map(toCitation),
      hazardTriggered: true,
      hazardKeywords: postSafety.matchedKeywords,
      reportedBy: "Safety Gate (POST-AI)",
      generatedBy: aiResult.generatedBy,
    });

    res.json({
      status: "HAZARD_LOCKED",
      asset: asset ?? null,
      instrumentClass: aiResult.instrumentClass,
      safety: postSafety,
      faultMemory,
      citations: preChunks.slice(0, 1).map(toCitation),
      escalatedTicket: escalation.ticket,
      generatedBy: aiResult.generatedBy,
      isFallback: aiResult.isFallback,
    });
    return;
  }

  const finalChunks = retrieveManualChunks(
    aiResult.instrumentClass,
    input.symptomText,
    3
  );

  res.json({
    status: "NEEDS_CLARIFICATION",
    asset: asset ?? null,
    instrumentClass: aiResult.instrumentClass,
    detectedSummary: aiResult.detectedSummary,
    visionTags: aiResult.visionTags,
    questions: aiResult.questions,
    safety: postSafety,
    faultMemory,
    citations: finalChunks.map(toCitation),
    generatedBy: aiResult.generatedBy,
    isFallback: aiResult.isFallback,
    providerNote: aiResult.providerNote,
  });
});

/**
 * POST /api/triage/tree
 * Runs PRE-AI Safety Gate -> Manual RAG -> Zod-validated SVG Decision Tree -> POST-AI Safety Gate.
 */
triageRouter.post("/tree", async (req, res) => {
  const parsed = DiagnosticRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "Invalid diagnostic tree request",
      details: parsed.error.flatten(),
    });
    return;
  }

  const input = parsed.data;
  const asset = store.getAssetById(input.assetId);
  const combinedText = [
    input.symptomText,
    ...input.answers.map((a) => a.answer),
  ].join(" ");

  const preSafety = runSafetyGate({
    stage: "PRE_AI",
    text: combinedText,
    visionFlags: input.visionTags,
  });

  if (preSafety.triggered) {
    const escalation = store.createOrMergeTicket({
      assetId: input.assetId,
      instrumentClass: input.instrumentClass,
      symptomText: input.symptomText,
      stepsTried: [],
      clarifications: input.answers.map((a) => ({
        question: a.question,
        answer: a.answer,
      })),
      citations: retrieveManualChunks(input.instrumentClass, combinedText, 1).map(toCitation),
      hazardTriggered: true,
      hazardKeywords: preSafety.matchedKeywords,
      reportedBy: "Safety Gate (Tree PRE-AI)",
      generatedBy: "deterministic-safety-gate",
    });

    res.json({
      status: "HAZARD_LOCKED",
      safety: preSafety,
      escalatedTicket: escalation.ticket,
    });
    return;
  }

  const chunks = retrieveManualChunks(input.instrumentClass, combinedText, 4);
  const faultMemory = evaluateFaultMemory(asset, store.getTickets(), combinedText);

  const { tree, rawOutputText } = await generateDiagnosticTree({
    assetId: input.assetId,
    instrumentClass: input.instrumentClass,
    symptomText: input.symptomText,
    answers: input.answers.map((a) => ({ question: a.question, answer: a.answer })),
    chunks,
    mode: input.mode,
  });

  // POST-AI safety check over generated instruction strings
  const postSafety = runSafetyGate({
    stage: "POST_AI",
    text: combinedText,
    aiOutputText: rawOutputText,
  });

  res.json({
    status: "TREE_READY",
    tree,
    safety: postSafety,
    faultMemory,
    citations: chunks.map(toCitation),
  });
});
