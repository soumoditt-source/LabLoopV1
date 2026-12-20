/**
 * @file server/testFlow.ts
 * @description Automated 7-check smoke test suite run via `npm run test:flow`.
 * Verifies PRE/POST-AI Safety Gate lockouts, ML lab classification, RAG grounding,
 * Fault Memory alerts, exact technician score math, duplicate merge, URGENT queue
 * pinning, and the strict 5/day visual SOP quota.
 * Author: Team Fullstack Shinobi
 */

import assert from "node:assert/strict";
import { classifyLabQuery, evaluateFaultMemory, getMlMetrics, retrieveManualChunks } from "../ml-model/ragRetriever.ts";
import { runSafetyGate } from "./safetyGate.ts";
import { store, VISUAL_QUOTA_LIMIT } from "./store.ts";
import { pickTopTechnician, scoreTechnician } from "./technicianMatcher.ts";

console.log("Running LABLOOP deterministic & ML engine smoke tests...\n");

// 1. Safety Gate — PRE_AI text trigger
const preHazard = runSafetyGate({
  stage: "PRE_AI",
  text: "I see exposed wire and smell burning plastic near the rear IEC port.",
});
assert.equal(preHazard.triggered, true, "PRE_AI should trigger on exposed wire + burning");
assert.ok(preHazard.matchedKeywords.includes("exposed wire"));
assert.ok(preHazard.matchedKeywords.includes("burning"));
console.log("PASS 1/7: Safety Gate (PRE_AI text hazard lockout)");

// 2. Safety Gate — POST_AI output trigger + non-hazard pass
const postHazard = runSafetyGate({
  stage: "POST_AI",
  text: "Flat line on CH1",
  aiOutputText: "Warning: possible short circuit near transformer",
});
assert.equal(postHazard.triggered, true, "POST_AI should catch AI output mentioning short circuit");
const cleanCheck = runSafetyGate({
  stage: "PRE_AI",
  text: "Channel 1 shows a flat baseline after pressing Autoset.",
});
assert.equal(cleanCheck.triggered, false, "Routine flat line must not trigger safety lockout");
console.log("PASS 2/7: Safety Gate (POST_AI catch & non-hazard pass)");

// 3. Local ML Engine (BM25 + TF-IDF Cosine + Naive Bayes across 4 labs)
const metrics = getMlMetrics();
assert.ok(metrics.indexedChunks >= 15, `Expected >=15 indexed SOP chunks, got ${metrics.indexedChunks}`);
assert.ok(metrics.labsCovered.length === 4, "Should cover all 4 labs (Physics, Chemistry, Instrumentation & ECE, Bio)");

const chemPred = classifyLabQuery("burette rinsing acid base titration phenolphthalein meniscus");
assert.equal(chemPred.predictedLab, "Chemistry Lab");
const phyPred = classifyLabQuery("prism minimum deviation collimator spectrometer");
assert.equal(phyPred.predictedLab, "Physics Lab");
const bioPred = classifyLabQuery("centrifuge rotor balance rpm tube lid");
assert.equal(bioPred.predictedLab, "Bio Lab");
const ecePred = classifyLabQuery("oscilloscope flat trace probe comp autoset");
assert.equal(ecePred.predictedLab, "Instrumentation & ECE Lab");
console.log("PASS 3/7: Local ML Classifier predicts Physics, Chemistry, Bio, and ECE accurately");

// 4. Manual RAG + Fault Memory (>= 2 prior incidents)
store.reset();
const cro04 = store.getAssetById("LAB3-CRO-04");
const cro07 = store.getAssetById("LAB3-CRO-07");
const croChunks = retrieveManualChunks("oscilloscope", "no waveform flat line", 3);
assert.ok(croChunks.some((c) => c.chunkId === "CRO-M1"), "Should retrieve CRO-M1");

const psuChunks = retrieveManualChunks("dc_power_supply", "red cc overcurrent 0v", 2);
assert.equal(psuChunks[0]?.pending_manual_upload, true, "PSU stub must carry pending_manual_upload: true");

const memory04 = evaluateFaultMemory(cro04, store.getTickets(), "no waveform");
assert.equal(memory04.triggered, true, "LAB3-CRO-04 has 2 seeded incidents and must trigger Fault Memory");
assert.equal(memory04.priorCount, 2);

const memory07 = evaluateFaultMemory(cro07, store.getTickets(), "no waveform");
assert.equal(memory07.triggered, false, "LAB3-CRO-07 has 0 prior incidents");
console.log("PASS 4/7: Manual RAG grounding, PSU stub honesty & Fault Memory alert");

// 5. Explainable Technician Matcher formula verification
const arnab = store.getTechnicians().find((t) => t.id === "tech-arnab")!;
const priya = store.getTechnicians().find((t) => t.id === "tech-priya")!;
const arnabScore = scoreTechnician(arnab, "oscilloscope", false);
assert.equal(arnabScore.score, 0.55, `Expected Arnab CRO score 0.55, got ${arnabScore.score}`);
const topPsu = pickTopTechnician(store.getTechnicians(), "dc_power_supply", false);
assert.equal(topPsu.technicianId, priya.id, "Priya must rank #1 for DC Power Supply");
assert.equal(topPsu.score, 0.8, `Expected Priya PSU score 0.80, got ${topPsu.score}`);
console.log("PASS 5/7: Explainable Technician Matcher formula exact match");

// 6. Duplicate Issue Merge + Hazard Pinning Priority
store.reset();
const first = store.createOrMergeTicket({
  assetId: "LAB3-CRO-04",
  instrumentClass: "oscilloscope",
  symptomText: "First report: flat trace on CH1",
  stepsTried: [],
  clarifications: [],
  citations: [],
  hazardTriggered: false,
  hazardKeywords: [],
  reportedBy: "Student A",
  generatedBy: "test",
});
assert.equal(first.merged, false);

const second = store.createOrMergeTicket({
  assetId: "LAB3-CRO-04",
  instrumentClass: "oscilloscope",
  symptomText: "Second report: same CH1 flat trace",
  stepsTried: [],
  clarifications: [],
  citations: [],
  hazardTriggered: false,
  hazardKeywords: [],
  reportedBy: "Student B",
  generatedBy: "test",
});
assert.equal(second.merged, true, "Concurrent non-hazard report on open assetId must merge");
assert.equal(second.ticket.mergedReportsCount, 2);

const hazard = store.createOrMergeTicket({
  assetId: "LAB3-CRO-04",
  instrumentClass: "oscilloscope",
  symptomText: "Smoke from rear vent",
  stepsTried: [],
  clarifications: [],
  citations: [],
  hazardTriggered: true,
  hazardKeywords: ["smoke"],
  reportedBy: "Safety Gate",
  generatedBy: "deterministic-safety-gate",
});
assert.equal(hazard.merged, false, "Hazard escalations must bypass duplicate merge");
assert.equal(hazard.ticket.priority, "URGENT");
assert.equal(store.getTickets()[0].id, hazard.ticket.id, "URGENT hazard must pin to index 0");
console.log("PASS 6/7: Duplicate Issue Merge & URGENT hazard queue pinning");

// 7. Live Admin Session + Attendance + 5/day Visual Guide Quota
store.reset();
const ses = store.updateSession({
  isOpen: true,
  labName: "Physics Lab",
  date: "2026-12-20",
  timeSlot: "02:00 PM – 04:30 PM",
  inChargeName: "Prof. S. Mukherjee",
});
assert.equal(ses.isOpen, true);
const entry = store.addAttendance({
  name: "Ananya Bose",
  rollNo: "002410701042",
  branch: "ECE",
  labName: "Physics Lab",
});
for (let i = 1; i <= VISUAL_QUOTA_LIMIT; i++) {
  const q = store.consumeVisualQuota(entry.id);
  assert.equal(q.allowed, true, `Generation ${i} should be allowed`);
}
const blocked = store.consumeVisualQuota(entry.id);
assert.equal(blocked.allowed, false, "6th visual guide generation in same day must be blocked");
console.log("PASS 7/7: Admin session, attendance logbook & strict 5/day visual quota");

console.log("\nAll 7 LABLOOP checks passed.");
