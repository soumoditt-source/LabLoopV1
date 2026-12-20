/**
 * @file server/safetyGate.ts
 * @description Deterministic PRE_AI and POST_AI electrical/fire safety gate.
 * Runs pure whole-word keyword matching against student symptoms, transcripts,
 * vision tags, and LLM outputs BEFORE any troubleshooting advice is returned.
 * Never delegate electrical hazard lockouts exclusively to an LLM.
 */

import type { SafetyResult } from "./schemas/diagnosticSchema.ts";

export const HAZARD_KEYWORDS: readonly string[] = [
  "smoke",
  "burning",
  "burn",
  "spark",
  "sparks",
  "shock",
  "exposed wire",
  "melted",
  "fire",
  "short circuit",
];

function matchKeywords(rawText: string): string[] {
  const normalized = rawText.toLowerCase();
  const hits: string[] = [];

  for (const keyword of HAZARD_KEYWORDS) {
    // Match whole word or exact phrase so words like "burnish" don't false-trigger unnecessarily.
    const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`\\b${escaped}\\b`, "i");
    if (regex.test(normalized)) {
      hits.push(keyword);
    }
  }

  return hits;
}

export interface SafetyScanInput {
  stage: "PRE_AI" | "POST_AI";
  text?: string;
  visionFlags?: string[];
  aiOutputText?: string;
  samplePresetHazard?: boolean;
}

/**
 * Deterministic safety gate executed BOTH before and after any LLM call.
 * Electrical hazard decisions are never delegated to model judgment.
 */
export function runSafetyGate(input: SafetyScanInput): SafetyResult {
  const found = new Set<string>();
  const sources = new Set<"text" | "visionFlags" | "aiOutput" | "samplePreset">();

  if (input.text) {
    const textHits = matchKeywords(input.text);
    if (textHits.length > 0) {
      textHits.forEach((h) => found.add(h));
      sources.add("text");
    }
  }

  if (input.visionFlags && input.visionFlags.length > 0) {
    const visionHits = matchKeywords(input.visionFlags.join(" "));
    if (visionHits.length > 0) {
      visionHits.forEach((h) => found.add(h));
      sources.add("visionFlags");
    }
  }

  if (input.aiOutputText) {
    const aiHits = matchKeywords(input.aiOutputText);
    if (aiHits.length > 0) {
      aiHits.forEach((h) => found.add(h));
      sources.add("aiOutput");
    }
  }

  if (input.samplePresetHazard) {
    found.add("exposed wire");
    sources.add("samplePreset");
  }

  const matchedKeywords = Array.from(found);
  const triggered = matchedKeywords.length > 0;

  if (!triggered) {
    return {
      triggered: false,
      stage: input.stage,
      matchedKeywords: [],
      matchedSource: [],
      reason: "No electrical or thermal hazard keywords detected.",
      actionRequired: "Proceed with adaptive 2-question clarification.",
    };
  }

  return {
    triggered: true,
    stage: input.stage,
    matchedKeywords,
    matchedSource: Array.from(sources),
    reason: `Deterministic ${input.stage} safety rule triggered by: ${matchedKeywords.join(", ")}.`,
    actionRequired:
      "Stop all self-checks immediately. Switch off bench power at the wall isolator only if safe to reach without touching the instrument or cable, clear the bench, and wait for the assigned lab technician.",
  };
}
