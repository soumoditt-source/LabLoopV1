/**
 * @file server/qdrantRag.ts
 * @description Free, multi-backend Vector RAG adapter for LABLOOP.
 * Priority order (all support zero-cost / no-card setups via plain HTTP fetch):
 *  1. Upstash Vector REST (`UPSTASH_VECTOR_REST_URL` + `UPSTASH_VECTOR_REST_TOKEN`)
 *  2. Qdrant Cloud Free Tier REST (`QDRANT_URL` + `QDRANT_API_KEY`)
 *  3. Built-in persistent local vector store (`server/data/vector_store.json` + in-memory)
 * Embeddings use a deterministic 256-dimension normalized signed-hash + TF
 * float vector so PDF ingestion and semantic search work instantly with zero API cost.
 */

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { IndexedSopChunk } from "./mlEngine.ts";

export const VECTOR_DIM = 256;
const VECTOR_STORE_PATH = path.resolve(process.cwd(), "server/data/vector_store.json");

export type VectorBackendMode = "upstash-vector" | "qdrant-cloud" | "local-vector";

interface LocalVectorRecord {
  id: string;
  chunkId: string;
  vector: number[];
  payload: {
    chunkId: string;
    lab: string;
    instrument: string;
    instrumentClass: string;
    topic: string;
    sourceDoc: string;
    section: string;
    pageRef: string;
    pending_manual_upload: boolean;
    content: string;
    symptomKeywords: string[];
  };
}

export interface VectorSearchHit {
  chunkId: string;
  score: number;
  sourceDoc: string;
  pageRef: string;
  topic: string;
  lab: string;
  instrument: string;
  backend: VectorBackendMode;
}

export interface VectorStatus {
  mode: VectorBackendMode;
  collection: string;
  vectorCount: number;
  dimension: number;
  embeddingModel: string;
  qdrantConfigured: boolean;
  upstashConfigured: boolean;
  qdrantEndpointHost: string | null;
  upstashEndpointHost: string | null;
  lastSyncedAt: string | null;
  lastError: string | null;
}

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "are", "not", "but",
  "you", "your", "have", "has", "was", "were", "will", "can", "into", "then",
  "when", "where", "what", "which", "while", "how", "all", "any", "one", "two",
]);

function stemToken(token: string): string {
  if (token.length > 5 && token.endsWith("ing")) return token.slice(0, -3);
  if (token.length > 4 && token.endsWith("ed")) return token.slice(0, -2);
  if (token.length > 4 && token.endsWith("es")) return token.slice(0, -2);
  if (token.length > 3 && token.endsWith("s")) return token.slice(0, -1);
  return token;
}

/**
 * Computes a normalized deterministic float vector from text for any target
 * dimension (defaults to 256; auto-adapts to 1536/384/768 when connected to
 * an existing Upstash Vector index). Free, zero-latency, zero API cost.
 */
export function embedText(text: string, dim = VECTOR_DIM): number[] {
  const safeDim = Math.max(64, Math.min(4096, Math.floor(dim)));
  const vec = new Float64Array(safeDim);
  const rawTokens = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

  const tokens = rawTokens.map(stemToken);
  const bigrams: string[] = [];
  for (let i = 0; i < tokens.length - 1; i++) {
    bigrams.push(`${tokens[i]}_${tokens[i + 1]}`);
  }

  const allFeatures = [...tokens, ...bigrams];
  if (allFeatures.length === 0) {
    return Array.from({ length: safeDim }, () => 0);
  }

  for (const feat of allFeatures) {
    const hash = crypto.createHash("sha256").update(feat).digest();
    const bucket = ((hash[0] << 8) | hash[1]) % safeDim;
    const sign = (hash[2] & 1) === 0 ? 1 : -1;
    const weight = feat.includes("_") ? 1.35 : 1.0;
    vec[bucket] += sign * weight;
  }

  let normSq = 0;
  for (let i = 0; i < safeDim; i++) {
    normSq += vec[i] * vec[i];
  }
  const norm = Math.sqrt(normSq);
  if (norm === 0) {
    return Array.from({ length: safeDim }, () => 0);
  }
  return Array.from(vec, (v) => Number((v / norm).toFixed(6)));
}

/**
 * Computes a deterministic sparse term-frequency vector ({ indices, values })
 * required by Upstash Vector HYBRID indexes for combined keyword + semantic search.
 */
export function buildSparseVector(text: string): { indices: number[]; values: number[] } {
  const weights = new Map<number, number>();
  const rawTokens = text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

  for (const raw of rawTokens) {
    const token = stemToken(raw);
    const hash = crypto.createHash("sha256").update(`sp:${token}`).digest();
    const idx = hash.readUInt32BE(0) & 0x7fffffff;
    weights.set(idx, (weights.get(idx) ?? 0) + 1);
  }

  if (weights.size === 0) {
    return { indices: [1], values: [0.001] };
  }

  const entries = Array.from(weights.entries())
    .sort((a, b) => a[0] - b[0])
    .slice(0, 128);
  return {
    indices: entries.map(([i]) => i),
    values: entries.map(([, count]) => Number((1 + Math.log(count)).toFixed(4))),
  };
}

function chunkIdToUuid(chunkId: string): string {
  const hex = crypto.createHash("sha256").update(`labloop:${chunkId}`).digest("hex").slice(0, 32);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

function getSafeUrlConfig(rawUrl: string | undefined): { url: string; host: string } | null {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol !== "https:" &&
      parsed.hostname !== "localhost" &&
      parsed.hostname !== "127.0.0.1"
    ) {
      return null;
    }
    return { url: trimmed.replace(/\/+$/, ""), host: parsed.host };
  } catch {
    return null;
  }
}

function getUpstashConfig(): { url: string; token: string; host: string } | null {
  const safe = getSafeUrlConfig(process.env.UPSTASH_VECTOR_REST_URL);
  const token = process.env.UPSTASH_VECTOR_REST_TOKEN?.trim();
  if (!safe || !token) return null;
  return { url: safe.url, token, host: safe.host };
}

function getQdrantConfig(): { url: string; apiKey: string; collection: string; host: string } | null {
  const safe = getSafeUrlConfig(process.env.QDRANT_URL);
  if (!safe) return null;
  const collection = (process.env.QDRANT_COLLECTION?.trim() || "labloop_sops").replace(
    /[^a-zA-Z0-9_-]/g,
    "_"
  );
  return {
    url: safe.url,
    apiKey: process.env.QDRANT_API_KEY?.trim() || "",
    collection,
    host: safe.host,
  };
}

let localStore: Map<string, LocalVectorRecord> = new Map();
let localLoaded = false;
let qdrantCollectionReady = false;
let upstashDimension: number | null = null;
let upstashIsHybrid = false;
let cloudVectorCount: number | null = null;
let lastSyncedAt: string | null = null;
let lastError: string | null = null;

async function ensureUpstashDimension(cfg: { url: string; token: string }): Promise<{
  dimension: number;
  isHybrid: boolean;
}> {
  if (upstashDimension !== null) {
    return { dimension: upstashDimension, isHybrid: upstashIsHybrid };
  }
  try {
    const info = await fetch(`${cfg.url}/info`, {
      method: "GET",
      headers: { Authorization: `Bearer ${cfg.token}` },
      signal: AbortSignal.timeout(4000),
    });
    if (info.ok) {
      const data = (await info.json()) as {
        result?: {
          dimension?: number;
          vectorCount?: number;
          indexType?: string;
          denseIndex?: { dimension?: number };
          sparseIndex?: Record<string, unknown>;
        };
      };
      const dim = data.result?.denseIndex?.dimension ?? data.result?.dimension;
      if (typeof dim === "number" && dim >= 64 && dim <= 4096) {
        upstashDimension = dim;
      }
      if (data.result?.indexType === "HYBRID" || Boolean(data.result?.sparseIndex)) {
        upstashIsHybrid = true;
      }
      if (typeof data.result?.vectorCount === "number") {
        cloudVectorCount = data.result.vectorCount;
      }
    }
  } catch {
    // Fallback to default VECTOR_DIM if /info probe fails transiently
  }
  return { dimension: upstashDimension ?? VECTOR_DIM, isHybrid: upstashIsHybrid };
}

function ensureLocalLoaded(): void {
  if (localLoaded) return;
  localLoaded = true;
  try {
    if (fs.existsSync(VECTOR_STORE_PATH)) {
      const raw = JSON.parse(fs.readFileSync(VECTOR_STORE_PATH, "utf-8")) as {
        records?: LocalVectorRecord[];
        updatedAt?: string;
      };
      if (Array.isArray(raw.records)) {
        for (const rec of raw.records) {
          if (rec && typeof rec.chunkId === "string" && Array.isArray(rec.vector)) {
            localStore.set(rec.chunkId, rec);
          }
        }
      }
      lastSyncedAt = raw.updatedAt ?? null;
    }
  } catch {
    // Keep empty in-memory map if disk file is missing or unreadable
  }
}

function persistLocalStore(): void {
  if (process.env.VERCEL) return;
  try {
    const dir = path.dirname(VECTOR_STORE_PATH);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const updatedAt = new Date().toISOString();
    const payload = {
      dimension: VECTOR_DIM,
      embeddingModel: "labloop-local-hash-tf-256",
      updatedAt,
      records: Array.from(localStore.values()),
    };
    fs.writeFileSync(VECTOR_STORE_PATH, JSON.stringify(payload), "utf-8");
    lastSyncedAt = updatedAt;
  } catch {
    // Read-only filesystem fallback — keep vectors in memory cleanly
  }
}

function chunkToRecord(chunk: IndexedSopChunk): LocalVectorRecord {
  const combinedText = [
    chunk.lab,
    chunk.instrument,
    chunk.topic,
    chunk.sourceDoc,
    chunk.section,
    chunk.symptomKeywords.join(" "),
    chunk.content,
    (chunk.procedureSteps ?? []).join(" "),
  ].join(" ");

  return {
    id: chunkIdToUuid(chunk.chunkId),
    chunkId: chunk.chunkId,
    vector: embedText(combinedText),
    payload: {
      chunkId: chunk.chunkId,
      lab: chunk.lab,
      instrument: chunk.instrument,
      instrumentClass: chunk.instrumentClass,
      topic: chunk.topic,
      sourceDoc: chunk.sourceDoc,
      section: chunk.section,
      pageRef: chunk.pageRef,
      pending_manual_upload: chunk.pending_manual_upload,
      content: chunk.content.slice(0, 2000),
      symptomKeywords: chunk.symptomKeywords.slice(0, 20),
    },
  };
}

function qdrantHeaders(apiKey: string): Record<string, string> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (apiKey) headers["api-key"] = apiKey;
  return headers;
}

async function ensureQdrantCollection(cfg: {
  url: string;
  apiKey: string;
  collection: string;
}): Promise<boolean> {
  if (qdrantCollectionReady) return true;
  try {
    const check = await fetch(`${cfg.url}/collections/${encodeURIComponent(cfg.collection)}`, {
      method: "GET",
      headers: qdrantHeaders(cfg.apiKey),
      signal: AbortSignal.timeout(4000),
    });
    if (check.ok) {
      const data = (await check.json()) as { result?: { points_count?: number } };
      if (typeof data.result?.points_count === "number") {
        cloudVectorCount = data.result.points_count;
      }
      qdrantCollectionReady = true;
      return true;
    }

    const create = await fetch(`${cfg.url}/collections/${encodeURIComponent(cfg.collection)}`, {
      method: "PUT",
      headers: qdrantHeaders(cfg.apiKey),
      body: JSON.stringify({
        vectors: {
          size: VECTOR_DIM,
          distance: "Cosine",
        },
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!create.ok) {
      throw new Error(`Qdrant create collection HTTP ${create.status}`);
    }
    qdrantCollectionReady = true;
    return true;
  } catch (err) {
    lastError = err instanceof Error ? err.message : "Qdrant connection unavailable";
    return false;
  }
}

export function seedLocalVectorsIfEmpty(chunks: IndexedSopChunk[]): void {
  ensureLocalLoaded();
  let added = 0;
  for (const chunk of chunks) {
    if (!localStore.has(chunk.chunkId)) {
      localStore.set(chunk.chunkId, chunkToRecord(chunk));
      added++;
    }
  }
  if (added > 0) {
    lastSyncedAt = new Date().toISOString();
    persistLocalStore();
  }
}

/**
 * Replaces the local vector mirror cleanly from the given deduplicated chunks.
 * Used by `mlSopModel.ts` after batch PDF cleanup so vector_store.json matches
 * the exact bundled corpus without stale duplicate entries.
 */
export function rebuildLocalVectorStore(chunks: IndexedSopChunk[]): number {
  localLoaded = true;
  localStore = new Map();
  for (const chunk of chunks) {
    localStore.set(chunk.chunkId, chunkToRecord(chunk));
  }
  lastSyncedAt = new Date().toISOString();
  persistLocalStore();
  return localStore.size;
}

export async function upsertSopVectors(
  chunks: IndexedSopChunk[]
): Promise<{ backend: VectorBackendMode; upserted: number; error?: string }> {
  if (chunks.length === 0) {
    return { backend: getVectorStatus().mode, upserted: 0 };
  }

  ensureLocalLoaded();
  const records = chunks.map(chunkToRecord);

  // Always keep local mirror in sync as fast zero-latency fallback
  for (const rec of records) {
    localStore.set(rec.chunkId, rec);
  }
  lastSyncedAt = new Date().toISOString();
  persistLocalStore();

  // 1. Upstash Vector REST (no-card free tier, serverless-native, auto-adapts to DENSE/HYBRID & dimension)
  const upstash = getUpstashConfig();
  if (upstash) {
    try {
      const { dimension: targetDim, isHybrid } = await ensureUpstashDimension(upstash);
      const BATCH = 100;
      for (let i = 0; i < records.length; i += BATCH) {
        const batch = records.slice(i, i + BATCH).map((r) => {
          const textForEmbedding = [
            r.payload.lab,
            r.payload.instrument,
            r.payload.topic,
            r.payload.sourceDoc,
            r.payload.section,
            r.payload.symptomKeywords.join(" "),
            r.payload.content,
          ].join(" ");
          const point: Record<string, unknown> = {
            id: r.chunkId,
            vector: targetDim === VECTOR_DIM ? r.vector : embedText(textForEmbedding, targetDim),
            metadata: r.payload,
          };
          if (isHybrid) {
            point.sparseVector = buildSparseVector(textForEmbedding);
          }
          return point;
        });
        const resp = await fetch(`${upstash.url}/upsert`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${upstash.token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(batch),
          signal: AbortSignal.timeout(8000),
        });
        if (!resp.ok) {
          throw new Error(`Upstash Vector HTTP ${resp.status}`);
        }
      }
      cloudVectorCount = Math.max(cloudVectorCount ?? 0, localStore.size);
      lastError = null;
      lastSyncedAt = new Date().toISOString();
      return { backend: "upstash-vector", upserted: records.length };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upstash upsert failed";
      lastError = msg;
      // Fall through to Qdrant or local vector mirror
    }
  }

  // 2. Qdrant Cloud Free Tier REST
  const cfg = getQdrantConfig();
  if (cfg) {
    const ready = await ensureQdrantCollection(cfg);
    if (ready) {
      try {
        const resp = await fetch(
          `${cfg.url}/collections/${encodeURIComponent(cfg.collection)}/points?wait=true`,
          {
            method: "PUT",
            headers: qdrantHeaders(cfg.apiKey),
            body: JSON.stringify({
              points: records.map((r) => ({
                id: r.id,
                vector: r.vector,
                payload: r.payload,
              })),
            }),
            signal: AbortSignal.timeout(8000),
          }
        );
        if (!resp.ok) {
          throw new Error(`Qdrant upsert HTTP ${resp.status}`);
        }
        cloudVectorCount = Math.max(cloudVectorCount ?? 0, localStore.size);
        lastError = null;
        lastSyncedAt = new Date().toISOString();
        return { backend: "qdrant-cloud", upserted: records.length };
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Qdrant upsert failed";
        lastError = msg;
        return {
          backend: "local-vector",
          upserted: records.length,
          error: `${msg}; saved in local vector fallback.`,
        };
      }
    }
  }

  return {
    backend: "local-vector",
    upserted: records.length,
    error: lastError ?? undefined,
  };
}

export async function searchSopVectors(
  query: string,
  limit = 5
): Promise<VectorSearchHit[]> {
  ensureLocalLoaded();
  const queryVec = embedText(query);

  // 1. Upstash Vector REST (auto-adapts query vector dimension & HYBRID sparseVector)
  const upstash = getUpstashConfig();
  if (upstash) {
    try {
      const { dimension: targetDim, isHybrid } = await ensureUpstashDimension(upstash);
      const upstashQueryVec = targetDim === VECTOR_DIM ? queryVec : embedText(query, targetDim);
      const bodyPayload: Record<string, unknown> = {
        vector: upstashQueryVec,
        topK: limit,
        includeMetadata: true,
      };
      if (isHybrid) {
        bodyPayload.sparseVector = buildSparseVector(query);
      }
      const resp = await fetch(`${upstash.url}/query`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${upstash.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(bodyPayload),
        signal: AbortSignal.timeout(3500),
      });
      if (resp.ok) {
        const data = (await resp.json()) as {
          result?: Array<{
            id: string;
            score: number;
            metadata?: LocalVectorRecord["payload"];
          }>;
        };
        lastError = null;
        return (data.result ?? [])
          .filter((r) => r.metadata?.chunkId || r.id)
          .map((r) => ({
            chunkId: r.metadata?.chunkId ?? r.id,
            score: Number(r.score.toFixed(4)),
            sourceDoc: r.metadata?.sourceDoc ?? "Uploaded SOP",
            pageRef: r.metadata?.pageRef ?? "Page 1",
            topic: r.metadata?.topic ?? "",
            lab: r.metadata?.lab ?? "",
            instrument: r.metadata?.instrument ?? "",
            backend: "upstash-vector" as const,
          }));
      }
    } catch (err) {
      lastError = err instanceof Error ? err.message : "Upstash search failed";
    }
  }

  // 2. Qdrant Cloud Free Tier REST
  const cfg = getQdrantConfig();
  if (cfg) {
    const ready = await ensureQdrantCollection(cfg);
    if (ready) {
      try {
        const resp = await fetch(
          `${cfg.url}/collections/${encodeURIComponent(cfg.collection)}/points/search`,
          {
            method: "POST",
            headers: qdrantHeaders(cfg.apiKey),
            body: JSON.stringify({
              vector: queryVec,
              limit,
              with_payload: true,
            }),
            signal: AbortSignal.timeout(3500),
          }
        );
        if (resp.ok) {
          const data = (await resp.json()) as {
            result?: Array<{
              score: number;
              payload?: LocalVectorRecord["payload"];
            }>;
          };
          lastError = null;
          return (data.result ?? [])
            .filter((r) => r.payload?.chunkId)
            .map((r) => ({
              chunkId: r.payload!.chunkId,
              score: Number(r.score.toFixed(4)),
              sourceDoc: r.payload!.sourceDoc,
              pageRef: r.payload!.pageRef,
              topic: r.payload!.topic,
              lab: r.payload!.lab,
              instrument: r.payload!.instrument,
              backend: "qdrant-cloud" as const,
            }));
        }
      } catch (err) {
        lastError = err instanceof Error ? err.message : "Qdrant search failed";
      }
    }
  }

  // 3. Built-in local vector store fallback
  return Array.from(localStore.values())
    .map((rec) => ({
      chunkId: rec.chunkId,
      score: Number(cosineSimilarity(queryVec, rec.vector).toFixed(4)),
      sourceDoc: rec.payload.sourceDoc,
      pageRef: rec.payload.pageRef,
      topic: rec.payload.topic,
      lab: rec.payload.lab,
      instrument: rec.payload.instrument,
      backend: "local-vector" as const,
    }))
    .filter((hit) => hit.score > 0.02)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export function getVectorStatus(): VectorStatus {
  ensureLocalLoaded();
  const upstash = getUpstashConfig();
  const cfg = getQdrantConfig();
  const mode: VectorBackendMode =
    upstash && !lastError
      ? "upstash-vector"
      : cfg && !lastError
        ? "qdrant-cloud"
        : "local-vector";

  return {
    mode,
    collection: cfg?.collection ?? "labloop_sops",
    vectorCount: mode !== "local-vector" ? Math.max(cloudVectorCount ?? 0, localStore.size) : localStore.size,
    dimension: mode === "upstash-vector" && upstashDimension ? upstashDimension : VECTOR_DIM,
    embeddingModel:
      mode === "upstash-vector" && upstashDimension
        ? `labloop-adaptive-hash-tf-${upstashDimension} (free, zero-key)`
        : `labloop-local-hash-tf-${VECTOR_DIM} (free, zero-key)`,
    qdrantConfigured: Boolean(cfg),
    upstashConfigured: Boolean(upstash),
    qdrantEndpointHost: cfg?.host ?? null,
    upstashEndpointHost: upstash?.host ?? null,
    lastSyncedAt,
    lastError,
  };
}
