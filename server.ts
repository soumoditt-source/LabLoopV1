/**
 * @file server.ts
 * @description Main Express server entry point for LABLOOP.
 * Mounts REST routers (`/api/assets`, `/api/triage`, `/api/tickets`, `/api/helper`,
 * `/api`), exposes Server-Sent Events (`/api/stream`) for real-time 3-panel sync,
 * and attaches Vite dev middleware in development or static `dist/` in production.
 * Migration note: run with `node server.ts` in production (or `tsx server.ts` in dev).
 */

import "dotenv/config";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { getMlMetrics, getVectorStatus } from "./ml-model/ragRetriever.ts";
import { adminRouter } from "./backend/routes/admin.ts";
import { assetsRouter } from "./backend/routes/assets.ts";
import { helperRouter } from "./backend/routes/helper.ts";
import { ticketsRouter } from "./backend/routes/tickets.ts";
import { triageRouter } from "./backend/routes/triage.ts";
import { store } from "./backend/store.ts";

const app = express();
const PORT = Number(process.env.PORT ?? 3000);

app.use(express.json({ limit: "12mb" }));

// Lightweight health check used by uptime monitors, Vercel smoke tests & CI
app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    app: "LABLOOP",
    version: "2.0.0",
    runtime: process.env.VERCEL ? "vercel-serverless" : "node-express",
    storageMode: store.storageMode,
    ml: getMlMetrics(),
    vector: getVectorStatus(),
    providers: {
      geminiConfigured: Boolean(
        process.env.GEMINI_API_KEY?.trim() &&
          process.env.GEMINI_API_KEY.trim() !== "MY_GEMINI_API_KEY"
      ),
      mistralConfigured: Boolean(process.env.MISTRAL_API_KEY?.trim()),
      openRouterConfigured: Boolean(process.env.OPENROUTER_API_KEY?.trim()),
      qdrantConfigured: Boolean(process.env.QDRANT_URL?.trim()),
      upstashConfigured: Boolean(
        process.env.UPSTASH_VECTOR_REST_URL?.trim() &&
          process.env.UPSTASH_VECTOR_REST_TOKEN?.trim()
      ),
    },
  });
});

app.get("/api/health/readiness", (_req, res) => {
  const geminiReady = Boolean(
    process.env.GEMINI_API_KEY?.trim() &&
      process.env.GEMINI_API_KEY.trim() !== "MY_GEMINI_API_KEY"
  );
  const openRouterReady = Boolean(process.env.OPENROUTER_API_KEY?.trim());
  const mistralReady = Boolean(process.env.MISTRAL_API_KEY?.trim());
  const activeAiProvider = geminiReady
    ? "gemini-helium"
    : mistralReady
      ? "mistral"
      : openRouterReady
        ? "openrouter"
        : "offline-replay";

  const imagesDir = path.resolve(process.cwd(), "assets/images");
  const expectedAssets = [
    "cro_no_waveform_1797709597841.jpg",
    "psu_overcurrent_1797709597844.jpg",
    "hazard_exposed_wire_1797709598132.jpg",
    "dmm_blank_1797709598795.jpg",
  ];
  const demoAssetsPresent = expectedAssets.map((file) => ({
    file,
    exists: fs.existsSync(path.join(imagesDir, file)),
  }));

  res.json({
    ok: true,
    app: "LABLOOP",
    version: "2.0.0",
    runtime: process.env.VERCEL ? "vercel-serverless" : "node-express",
    storageMode: store.storageMode,
    activeAiProvider,
    imageProviders: {
      pollinationsFreeNoKey: true,
      huggingFaceConfigured: Boolean(process.env.HF_TOKEN?.trim()),
      cloudflareWorkersConfigured: Boolean(
        process.env.CLOUDFLARE_ACCOUNT_ID?.trim() &&
          process.env.CLOUDFLARE_API_TOKEN?.trim()
      ),
      geminiImageKeyPresent: geminiReady,
    },
    ml: getMlMetrics(),
    vector: getVectorStatus(),
    demoAssetsPresent,
  });
});

// Server-Sent Events stream for live 3-panel sync (Student <-> Lab In-Charge <-> Technician)
app.get("/api/stream", (req, res) => {
  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");
  res.flushHeaders?.();

  let closed = false;
  let keepAlive: ReturnType<typeof setInterval> | null = null;

  const cleanup = () => {
    if (closed) return;
    closed = true;
    if (keepAlive) {
      clearInterval(keepAlive);
      keepAlive = null;
    }
    store.off("change", onChange);
  };

  const safeWrite = (chunk: string) => {
    if (closed || res.writableEnded || res.destroyed) {
      cleanup();
      return;
    }
    try {
      res.write(chunk);
    } catch {
      cleanup();
    }
  };

  const sendState = (eventType: string) => {
    const payload = JSON.stringify({
      eventType,
      tickets: store.getTickets(),
      technicians: store.getTechnicians(),
      assets: store.getAssets(),
      session: store.getSession(),
      attendance: store.getAttendance(),
      mlMetrics: getMlMetrics(),
      timestamp: new Date().toISOString(),
    });
    safeWrite(`data: ${payload}\n\n`);
  };

  const onChange = (evt: { type?: string }) => sendState(evt.type ?? "update");
  store.on("change", onChange);

  sendState("connected");

  keepAlive = setInterval(() => {
    safeWrite(": ping\n\n");
  }, 20000);

  req.on("close", cleanup);
  req.on("aborted", cleanup);
  res.on("error", cleanup);
});

// Mount feature routers under /api (matches vercel.json rewrite rule)
app.use("/api", assetsRouter);
app.use("/api", adminRouter);
app.use("/api/helper", helperRouter);
app.use("/api/triage", triageRouter);
app.use("/api/tickets", ticketsRouter);

// One-click stage reset restoring clean seeded demo state (never deletes bundled SOPs)
app.post("/api/demo/reset", (_req, res) => {
  store.reset();
  res.json({
    ok: true,
    tickets: store.getTickets(),
    technicians: store.getTechnicians(),
    assets: store.getAssets(),
    session: store.getSession(),
    attendance: store.getAttendance(),
  });
});

const isVercel = Boolean(process.env.VERCEL);
const isProd = process.env.NODE_ENV === "production";
const distDir = path.resolve(process.cwd(), "dist");

// Start HTTP listener only outside Vercel serverless (Vercel invokes exported `app` directly)
async function startLocalServer(): Promise<void> {
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`LABLOOP v2.0.0 server running on http://localhost:${PORT}`);
  });
}

if (!isVercel) {
  void startLocalServer();
}

export default app;
