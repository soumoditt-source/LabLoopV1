/**
 * @file server/routes/assets.ts
 * @description Read-only API routes for lab equipment inventory, per-asset
 * fault history, technician profiles, manual chunks, and a cached integrity
 * report comparing PDF-grounded SOPs against honest pending-upload stubs.
 * Author: Team Fullstack Shinobi
 */

import fs from "node:fs";
import path from "node:path";
import { Router } from "express";
import manualsRaw from "../../data/manuals.json" with { type: "json" };
import { evaluateFaultMemory, getAllSopChunks } from "../../ml-model/ragRetriever.ts";
import { store } from "../store.ts";

export const assetsRouter = Router();

const MANUAL_CACHE_PATH = path.resolve(process.cwd(), "data/manualCache.json");
const CACHE_TTL_MS = 60 * 60 * 1000;

assetsRouter.get("/assets", (_req, res) => {
  res.json({
    assets: store.getAssets(),
    storageMode: store.storageMode,
  });
});

assetsRouter.get("/assets/:assetId/history", (req, res) => {
  const asset = store.getAssetById(req.params.assetId);
  if (!asset) {
    res.status(404).json({ error: `Asset ${req.params.assetId} not found` });
    return;
  }
  const faultMemory = evaluateFaultMemory(asset, store.getTickets());
  res.json({
    assetId: asset.id,
    model: asset.model,
    history: asset.history,
    faultMemory,
  });
});

assetsRouter.get("/assets/:id", (req, res) => {
  const asset = store.getAssetById(req.params.id);
  if (!asset) {
    res.status(404).json({ error: `Asset ${req.params.id} not found` });
    return;
  }
  res.json({ asset });
});

assetsRouter.get("/technicians", (_req, res) => {
  res.json({ technicians: store.getTechnicians() });
});

assetsRouter.get("/manuals", (_req, res) => {
  res.json({ manuals: manualsRaw });
});

/**
 * GET /api/manuals/fetch-check
 * Verifies grounded vs pending_manual_upload manuals and writes a TTL-cached
 * integrity report to `server/data/manualCache.json`.
 * Never fabricates page numbers for unattached vendor manuals.
 */
assetsRouter.get("/manuals/fetch-check", (_req, res) => {
  try {
    if (fs.existsSync(MANUAL_CACHE_PATH)) {
      const cached = JSON.parse(fs.readFileSync(MANUAL_CACHE_PATH, "utf-8")) as {
        checkedAt: string;
        ttlMs: number;
      };
      if (Date.now() - Date.parse(cached.checkedAt) < (cached.ttlMs ?? CACHE_TTL_MS)) {
        res.json({ ...cached, cacheHit: true });
        return;
      }
    }
  } catch {
    // Regenerate cache cleanly on parse error
  }

  const all = getAllSopChunks();
  const groundedCount = all.filter((c) => !c.pending_manual_upload).length;
  const pendingStubs = all
    .filter((c) => c.pending_manual_upload)
    .map((c) => ({
      chunkId: c.chunkId,
      instrument: c.instrument,
      sourceDoc: c.sourceDoc,
      pendingManualUpload: true,
    }));

  const report = {
    checkedAt: new Date().toISOString(),
    ttlMs: CACHE_TTL_MS,
    authoritativeDocs: ["Tektronix TBS1000B / TBS1000B-EDU User Manual (077-0886-01)"],
    totalIndexedChunks: all.length,
    groundedChunks: groundedCount,
    pendingUploadCount: pendingStubs.length,
    pendingStubs,
    cacheHit: false,
  };

  try {
    fs.writeFileSync(MANUAL_CACHE_PATH, JSON.stringify(report, null, 2), "utf-8");
  } catch {
    // Non-fatal in read-only runtimes
  }

  res.json(report);
});
