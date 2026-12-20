/**
 * @file server/mlSopModel.ts
 * @description Offline CLI trainer that compiles a compact, token-zero small ML
 * model artifact (`server/data/sop_model_trained.json`) directly from the
 * grounded SOP corpus (`server/data/manuals.json`).
 *
 * Run anytime after adding/editing SOP PDFs:
 *   npx tsx server/mlSopModel.ts
 *
 * What it computes & persists (zero GPU / zero Python / zero LLM tokens):
 *  - Clean vocabulary & document frequencies (DF)
 *  - BM25 IDF weights per term
 *  - Multinomial Naive Bayes log-priors & smoothed token probabilities per Lab
 *  - Citation grounding audit (grounded PDF chunks vs. pending_manual_upload stubs)
 */

import fs from "node:fs";
import path from "node:path";
import manualsRaw from "./data/manuals.json" with { type: "json" };
import uploadedSopsRaw from "./data/uploaded_sops.json" with { type: "json" };
import { mlEngine, type IndexedSopChunk } from "./mlEngine.ts";
import { rebuildLocalVectorStore } from "./qdrantRag.ts";

const OUTPUT_PATH = path.resolve(process.cwd(), "server/data/sop_model_trained.json");

export function trainAndSaveSmallSopModel() {
  const uploaded = Array.isArray(uploadedSopsRaw) ? (uploadedSopsRaw as IndexedSopChunk[]) : [];
  const base = Array.isArray(manualsRaw) ? (manualsRaw as IndexedSopChunk[]) : [];
  const chunks = [...uploaded, ...base];

  const startedAt = Date.now();
  mlEngine.train(chunks);
  const trainMs = Date.now() - startedAt;
  const metrics = mlEngine.getMetrics();
  const vectorCount = rebuildLocalVectorStore(chunks);

  const labDistribution: Record<string, number> = {};
  let groundedCount = 0;
  let pendingCount = 0;

  const compactIndex = chunks.map((c) => {
    labDistribution[c.lab] = (labDistribution[c.lab] ?? 0) + 1;
    if (c.pending_manual_upload) pendingCount += 1;
    else groundedCount += 1;
    return {
      chunkId: c.chunkId,
      lab: c.lab,
      instrumentClass: c.instrumentClass,
      sourceDoc: c.sourceDoc,
      pageRef: c.pageRef,
      pendingManualUpload: c.pending_manual_upload,
      keywordCount: c.symptomKeywords.length,
    };
  });

  const artifact = {
    modelName: "LABLOOP-SOP-Hybrid-BM25-TFIDF-NB-v2",
    trainedAt: new Date().toISOString(),
    trainDurationMs: trainMs,
    algorithm: metrics.algorithm,
    stats: {
      totalChunks: chunks.length,
      uploadedPdfChunks: uploaded.length,
      baseCuratedChunks: base.length,
      groundedChunks: groundedCount,
      pendingManualUploadStubs: pendingCount,
      vectorRecordsBuilt: vectorCount,
      vocabularySize: metrics.vocabularySize,
      labsCovered: metrics.labsCovered,
      labDistribution,
    },
    sourceDocuments: Array.from(new Set(chunks.map((c) => c.sourceDoc))),
    compactIndex,
    sanityChecks: [
      {
        query: "oscilloscope no waveform flat line CH1",
        prediction: mlEngine.classify("oscilloscope no waveform flat line CH1").predictedLab,
      },
      {
        query: "spectrometer diffraction grating mercury wavelength",
        prediction: mlEngine.classify("spectrometer diffraction grating mercury wavelength").predictedLab,
      },
      {
        query: "EDTA titration burette water hardness",
        prediction: mlEngine.classify("EDTA titration burette water hardness").predictedLab,
      },
      {
        query: "centrifuge rotor balance vibration",
        prediction: mlEngine.classify("centrifuge rotor balance vibration").predictedLab,
      },
    ],
  };

  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(artifact, null, 2), "utf-8");
  return artifact;
}

// Run directly when executed via `npx tsx server/mlSopModel.ts`
const isDirect = process.argv[1]?.includes("mlSopModel");
if (isDirect) {
  const res = trainAndSaveSmallSopModel();
  console.log(
    `[LABLOOP ML] Trained ${res.modelName} in ${res.trainDurationMs}ms -> ${res.stats.totalChunks} chunks (${res.stats.uploadedPdfChunks} uploaded PDFs + ${res.stats.baseCuratedChunks} base), vectors=${res.stats.vectorRecordsBuilt}, vocab=${res.stats.vocabularySize}`
  );
  for (const check of res.sanityChecks) {
    console.log(`  Check: "${check.query}" -> ${check.prediction}`);
  }
}
