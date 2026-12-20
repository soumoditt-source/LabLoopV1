/**
 * @file server/prompts/labloopPrompts.ts
 * @description Strict RAG-constrained prompt builders for LABLOOP intake triage
 * and grounded diagnostic decision-tree generation.
 *
 * Anti-hallucination guarantees:
 *  - Forces strictly 2 concise follow-up questions with clickable options.
 *  - Requires every diagnostic step to cite a retrieved manual chunk ID + pageRef
 *    (or carry the `pending_manual_upload` disclaimer verbatim).
 *  - Surfaces `FAULT_HISTORY` whenever an asset has >= 2 prior resolved tickets.
 *  - Never permits unsafe instructions (opening chassis, floating scope ground, etc.).
 */

import type { IndexedSopChunk } from "../../ml-model/mlEngine.ts";

export interface PromptAssetTicket {
  id: string;
  date: string;
  symptom: string;
  resolution: string;
}

/**
 * Builds the zero-form multimodal intake prompt enforcing instrument extraction
 * and strictly 2 concise follow-up questions with short clickable chip options.
 */
export function buildIntakePrompt(
  userTranscript: string,
  qrAssetId: string,
  assetHistorySummary: string
): string {
  return [
    "You are LABLOOP's deterministic university laboratory triage assistant (Jadavpur University).",
    "Extract the instrument class and symptom summary from the student's message (and photo if provided).",
    "Ask STRICTLY 2 concise follow-up questions with 2 to 4 short clickable chip options each to disambiguate operator error vs. hardware fault.",
    "Do NOT instruct opening chassis, floating oscilloscope probe reference leads, or bypassing fuses.",
    `Asset QR ID: ${qrAssetId}`,
    `Prior Fault History: ${assetHistorySummary || "No prior faults logged."}`,
    `Student Report: "${userTranscript}"`,
    "Return valid JSON matching intakeSchema only.",
  ].join("\n");
}

/**
 * Builds the grounded diagnostic tree prompt forcing every node to cite an exact
 * retrieved manual chunk ID + pageRef (or explicit pending_manual_upload disclaimer)
 * and flagging FAULT_HISTORY when pastAssetTickets.length >= 2.
 */
export function buildDiagnosticTreePrompt(
  intakeData: {
    assetId: string;
    instrumentClass: string;
    symptomText: string;
    answers: Array<{ question: string; answer: string }>;
  },
  retrievedManualChunks: IndexedSopChunk[],
  pastAssetTickets: PromptAssetTicket[]
): string {
  const chunkLines = retrievedManualChunks.map((c) => {
    const statusTag = c.pending_manual_upload
      ? "[PENDING_MANUAL_UPLOAD — include verification disclaimer, do NOT fabricate page numbers]"
      : `[GROUNDED — ${c.sourceDoc}, ${c.pageRef}]`;
    return `- ${c.chunkId} | ${c.instrument} | ${c.section} | ${statusTag}\n  ${c.content}`;
  });

  const faultHistoryBlock =
    pastAssetTickets.length >= 2
      ? [
          `FAULT_HISTORY ALERT (${pastAssetTickets.length} prior incidents on ${intakeData.assetId}):`,
          ...pastAssetTickets.map(
            (t) => `  - ${t.id} (${t.date}): ${t.symptom} -> ${t.resolution}`
          ),
          "You MUST surface this repeat-fault pattern clearly in the tree summary and groundedSources.",
        ].join("\n")
      : `Prior Asset History: ${pastAssetTickets.length} incident(s) on record.`;

  const qaLines = intakeData.answers
    .map((a, idx) => `  Q${idx + 1}: ${a.question} => ${a.answer}`)
    .join("\n");

  return [
    "You are LABLOOP's Manual-RAG diagnostic flowchart builder.",
    "Generate a safe 3-to-4 step Yes/No diagnostic decision tree matching diagnosticTreeSchema.",
    "Every single node MUST cite an exact chunk ID and pageRef from the retrieved chunks below in groundedSources.",
    "If a chunk is marked PENDING_MANUAL_UPLOAD, preserve that disclaimer honestly and never invent page numbers.",
    `Asset ID: ${intakeData.assetId} (${intakeData.instrumentClass})`,
    `Symptom: "${intakeData.symptomText}"`,
    `Clarification Answers:\n${qaLines}`,
    faultHistoryBlock,
    `Retrieved Manual Chunks:\n${chunkLines.join("\n")}`,
    "Return valid JSON matching diagnosticTreeSchema only.",
  ].join("\n");
}
