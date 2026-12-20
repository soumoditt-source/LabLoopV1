/**
 * @file server/ragRetriever.ts
 * @description Hybrid Manual RAG & Fault Memory retrieval coordinator.
 * Loads grounded SOP chunks from `server/data/manuals.json`, trains the local
 * BM25 + TF-IDF Cosine + Naive Bayes engine (`mlEngine.ts`), supports live Admin
 * SOP chunk indexing at runtime, and flags assets with >= 2 prior incidents.
 * To ingest large PDFs (e.g. 13 x 40-page manuals), parse and append chunks here
 * or swap `dynamicChunks` for a persistent vector/SQL store.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import manualsRaw from "../data/manuals.json" with { type: "json" };
import uploadedSopsRaw from "../data/uploaded_sops.json" with { type: "json" };
import { mlEngine, type IndexedSopChunk, type LabClassification, type RetrievalHit } from "./mlEngine.ts";
import {
  getVectorStatus,
  searchSopVectors,
  seedLocalVectorsIfEmpty,
  upsertSopVectors,
} from "./qdrantRag.ts";
import type {
  Asset,
  Citation,
  FaultMemoryAlert,
  InstrumentClass,
  LabDepartment,
  Ticket,
} from "../backend/schemas/diagnosticSchema.ts";

export type ManualChunk = IndexedSopChunk;
export { getVectorStatus, searchSopVectors };

const UPLOADED_SOPS_PATH = path.resolve(process.cwd(), "data/uploaded_sops.json");

/**
 * Generates a normalized content fingerprint so uploading the same PDF twice
 * never creates duplicate chunks or skews BM25 / vector ranking scores.
 */
function contentFingerprint(content: string): string {
  const norm = (content || "").replace(/\s+/g, " ").trim().toLowerCase();
  return crypto.createHash("sha256").update(norm).digest("hex");
}

/**
 * Infers the most accurate lab department from a PDF filename + page text.
 * Prevents mixed batch uploads from all landing inside a single default lab.
 */
export function detectLabFromContent(sourceDoc: string, content: string): LabDepartment {
  const combined = `${sourceDoc} ${content}`.toLowerCase();
  const chemScore = (combined.match(/\b(chemistry|titration|burette|pipette|reagent|acid|base|edta|molarity|normality|ph meter|solution|beaker|flask|indicator|phenolphthalein|hardness|alkalinity|chemical|hydroxide|hydrochloric|sulphuric|sulfuric|conical)\b/g) || []).length;
  const bioScore = (combined.match(/\b(biology|microscope|centrifuge|micropipette|pcr|dna|rna|bacteria|cell|agar|petri|specimen|slide|blood|incubation|autoclave|biosafety|stain|gram)\b/g) || []).length;
  const physScore = (combined.match(/\b(spectrometer|diffraction|grating|prism|interferometer|newton ring|laser|wavelength|focal length|pendulum|vernier|screw gauge|optics|refractive index|hall effect|zener|planck|magnetic field|viscosity|surface tension)\b/g) || []).length;
  const eceScore = (combined.match(/\b(oscilloscope|tektronix|tbs1000|bnc|waveform|trigger|probe|multimeter|kelvin|wheatstone|bridge|wattmeter|ammeter|voltmeter|transistor|resistor|capacitor|inductor|breadboard|circuit|power supply|voltage|current|frequency|impedance|transformer|earthing|electrical|electronics|measurement|eem|emi)\b/g) || []).length;

  const docLow = sourceDoc.toLowerCase();
  if (docLow.includes("tbs1000") || docLow.includes("eem") || docLow.includes("emi") || docLow.includes("electrical") || docLow.includes("safety")) {
    if (chemScore > eceScore * 2 && !docLow.includes("tbs1000")) return "Chemistry Lab";
    return "Instrumentation & ECE Lab";
  }
  if (docLow.includes("chemistry") || docLow.includes("laboratory_manual")) {
    if (bioScore > chemScore * 2) return "Bio Lab";
    return "Chemistry Lab";
  }
  if (docLow.includes("physics")) {
    if (chemScore > physScore * 2 && chemScore >= 3) return "Chemistry Lab";
    return "Physics Lab";
  }

  const max = Math.max(chemScore, bioScore, physScore, eceScore);
  if (max === 0) return "Instrumentation & ECE Lab";
  if (chemScore === max) return "Chemistry Lab";
  if (bioScore === max) return "Bio Lab";
  if (physScore === max) return "Physics Lab";
  return "Instrumentation & ECE Lab";
}

/**
 * Infers the canonical instrument class tag from manual text or filename.
 */
export function detectInstrumentClassFromContent(text: string): InstrumentClass {
  const l = text.toLowerCase();
  if (/(oscilloscope|waveform|\bcro\b|bnc|tektronix|tbs1000|autoset)/.test(l)) return "oscilloscope";
  if (/(power supply|\bpsu\b|constant current|voltage limit|overcurrent)/.test(l)) return "dc_power_supply";
  if (/(function generator|signal generator|sine wave|square wave)/.test(l)) return "function_generator";
  if (/(multimeter|\bdmm\b|fluke|continuity|ohmmeter)/.test(l)) return "multimeter";
  if (/(spectrometer|diffraction grating|prism|minimum deviation)/.test(l)) return "spectrometer";
  if (/(vernier|screw gauge|micrometer|caliper)/.test(l)) return "vernier_screw";
  if (/(burette|titration|conical flask|phenolphthalein|edta)/.test(l)) return "titration_burette";
  if (/(ph meter|electrode buffer|buffer solution)/.test(l)) return "ph_meter";
  if (/(analytical balance|weighing balance|mg accuracy)/.test(l)) return "analytical_balance";
  if (/(microscope|objective lens|eyepiece|focus knob)/.test(l)) return "compound_microscope";
  if (/(centrifuge|rotor|rpm|rcf)/.test(l)) return "centrifuge";
  if (/(micropipette|pipette tip)/.test(l)) return "micropipette";
  return "unknown";
}

function deduplicateChunks(chunks: IndexedSopChunk[]): {
  unique: IndexedSopChunk[];
  duplicatesSkipped: number;
} {
  const seen = new Set<string>();
  const unique: IndexedSopChunk[] = [];
  let duplicatesSkipped = 0;

  for (const chunk of chunks) {
    const fp = contentFingerprint(chunk.content);
    if (seen.has(fp)) {
      duplicatesSkipped++;
      continue;
    }
    seen.add(fp);
    unique.push(chunk);
  }
  return { unique, duplicatesSkipped };
}

/**
 * Loads persisted uploaded PDF chunks.
 * Uses the statically bundled JSON (`uploadedSopsRaw`) as the guaranteed base
 * on serverless hosts like Vercel, then overlays any newer chunks saved to disk
 * on writable Node.js deployments.
 */
function loadPersistedUploadedChunks(): IndexedSopChunk[] {
  const bundled = Array.isArray(uploadedSopsRaw) ? (uploadedSopsRaw as IndexedSopChunk[]) : [];
  if (process.env.VERCEL) {
    return deduplicateChunks(bundled).unique;
  }
  try {
    if (fs.existsSync(UPLOADED_SOPS_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(UPLOADED_SOPS_PATH, "utf-8"));
      if (Array.isArray(parsed) && parsed.length > 0) {
        return deduplicateChunks([...(parsed as IndexedSopChunk[]), ...bundled]).unique;
      }
    }
  } catch {
    // Ignore unreadable persisted file and rely on statically bundled PDF chunks
  }
  return deduplicateChunks(bundled).unique;
}

function savePersistedUploadedChunks(chunks: IndexedSopChunk[]): void {
  if (process.env.VERCEL) return;
  try {
    const dir = path.dirname(UPLOADED_SOPS_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(UPLOADED_SOPS_PATH, JSON.stringify(chunks, null, 2), "utf-8");
  } catch {
    // Read-only filesystem — keep chunks in memory cleanly
  }
}

let uploadedChunks: IndexedSopChunk[] = loadPersistedUploadedChunks();
let dynamicChunks: IndexedSopChunk[] = [
  ...uploadedChunks,
  ...(manualsRaw as IndexedSopChunk[]),
];

// Train local ML retrieval & Naive Bayes classifier immediately on startup
mlEngine.train(dynamicChunks);
seedLocalVectorsIfEmpty(dynamicChunks);

export const REPEAT_FAULT_THRESHOLD = 2;

export function getAllSopChunks(): IndexedSopChunk[] {
  return dynamicChunks;
}

export function addCustomSopChunk(chunk: IndexedSopChunk): void {
  const existing = new Set(uploadedChunks.map((c) => contentFingerprint(c.content)));
  if (existing.has(contentFingerprint(chunk.content))) return;
  uploadedChunks = [chunk, ...uploadedChunks];
  dynamicChunks = [chunk, ...dynamicChunks];
  savePersistedUploadedChunks(uploadedChunks);
  mlEngine.train(dynamicChunks);
  void upsertSopVectors([chunk]);
}

export async function addCustomSopChunksBatch(
  chunks: IndexedSopChunk[]
): Promise<{
  backend: "upstash-vector" | "qdrant-cloud" | "local-vector";
  upserted: number;
  duplicatesSkipped: number;
  error?: string;
}> {
  if (chunks.length === 0) {
    return { backend: getVectorStatus().mode, upserted: 0, duplicatesSkipped: 0 };
  }
  const existing = new Set(uploadedChunks.map((c) => contentFingerprint(c.content)));
  const fresh: IndexedSopChunk[] = [];
  let duplicatesSkipped = 0;

  for (const chunk of chunks) {
    const fp = contentFingerprint(chunk.content);
    if (existing.has(fp)) {
      duplicatesSkipped++;
      continue;
    }
    existing.add(fp);
    fresh.push(chunk);
  }

  if (fresh.length === 0) {
    return { backend: getVectorStatus().mode, upserted: 0, duplicatesSkipped };
  }

  uploadedChunks = [...fresh, ...uploadedChunks];
  dynamicChunks = [...fresh, ...dynamicChunks];
  savePersistedUploadedChunks(uploadedChunks);
  mlEngine.train(dynamicChunks);
  const res = await upsertSopVectors(fresh);
  return { ...res, duplicatesSkipped };
}

export function resetSopChunks(): void {
  dynamicChunks = [...uploadedChunks, ...(manualsRaw as IndexedSopChunk[])];
  mlEngine.train(dynamicChunks);
}

export function toCitation(chunk: IndexedSopChunk, score?: number): Citation {
  return {
    chunkId: chunk.chunkId,
    lab: chunk.lab,
    instrument: chunk.instrument,
    sourceDoc: chunk.sourceDoc,
    section: chunk.section,
    pageRef: chunk.pageRef,
    pendingManualUpload: chunk.pending_manual_upload,
    disclaimer: chunk.disclaimer,
    score,
  };
}

export function classifyLabQuery(queryText: string): LabClassification {
  return mlEngine.classify(queryText);
}

export function getMlMetrics() {
  return mlEngine.getMetrics();
}

export function retrieveManualHits(
  queryText: string,
  opts?: { labFilter?: string; instrumentClass?: InstrumentClass; limit?: number }
): RetrievalHit[] {
  return mlEngine.retrieve(queryText, opts);
}

/**
 * Retrieves grounded manual chunks ranked by the hybrid BM25 + TF-IDF Cosine ML engine.
 */
export function retrieveManualChunks(
  instrumentClass: InstrumentClass,
  queryText: string,
  limit = 4
): IndexedSopChunk[] {
  const hits = mlEngine.retrieve(queryText, { instrumentClass, limit });
  return hits.map((h) => h.chunk);
}

/**
 * Evaluates historical resolved tickets + live resolved tickets on the same assetId.
 * Flags a repeat fault alert whenever >= 2 prior incidents exist on that asset.
 */
export function evaluateFaultMemory(
  asset: Asset | undefined,
  allTickets: Ticket[],
  _currentSymptomText?: string
): FaultMemoryAlert {
  if (!asset) {
    return {
      triggered: false,
      priorCount: 0,
      threshold: REPEAT_FAULT_THRESHOLD,
      summary: "No prior maintenance history found for this asset tag.",
      priorIncidents: [],
    };
  }

  const seededIncidents = asset.history.map((h) => ({
    id: h.id,
    date: h.date,
    symptom: h.symptom,
    resolution: h.resolution,
  }));

  const resolvedLiveIncidents = allTickets
    .filter((t) => t.assetId === asset.id && t.status === "RESOLVED")
    .map((t) => ({
      id: t.id,
      date: t.updatedAt.slice(0, 10),
      symptom: t.symptomText,
      resolution: t.repairNotes[t.repairNotes.length - 1]?.text ?? "Marked resolved by technician",
    }));

  const priorIncidents = [...seededIncidents, ...resolvedLiveIncidents];
  const priorCount = priorIncidents.length;
  const triggered = priorCount >= REPEAT_FAULT_THRESHOLD;

  if (!triggered) {
    return {
      triggered: false,
      priorCount,
      threshold: REPEAT_FAULT_THRESHOLD,
      summary:
        priorCount === 0
          ? "First recorded check for this asset."
          : `${priorCount} prior incident recorded (alert triggers at ${REPEAT_FAULT_THRESHOLD}+).`,
      priorIncidents,
    };
  }

  const combinedResolutions = priorIncidents.map((i) => i.resolution.toLowerCase()).join(" ");
  let pattern = "Repeated fault on same unit";
  if (combinedResolutions.includes("bnc")) {
    pattern = "Intermittent CH1 BNC connector";
  } else if (combinedResolutions.includes("fuse")) {
    pattern = "Recurring mains fuse failure";
  }

  return {
    triggered: true,
    priorCount,
    threshold: REPEAT_FAULT_THRESHOLD,
    pattern,
    summary: `Repeat fault detected: ${priorCount} prior incidents on ${asset.id} (${pattern}). Prioritize hardware inspection instead of routine knob resets.`,
    priorIncidents,
  };
}
