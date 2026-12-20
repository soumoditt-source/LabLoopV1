# `backend/` — Express API, Safety Gate & Deterministic Core

All server-side business logic, REST endpoints, hazard lockouts, AI failover chains, and automated tests live here.

## What's Inside
- **`routes/`** — Express REST routers mounted under `/api`:
  - `helper.ts` — Universal Equipment Tutor (What It Is, Primary Use, Use Cases, Formulas, SOP, Safety) + 6/9-panel Visual Poster endpoint
  - `triage.ts` — Safety-gated 2-question fault intake + Zod-validated SVG decision tree
  - `admin.ts` — Live session control, attendance, Excel `.xlsx` export & multi-PDF upload (up to 25 PDFs)
  - `tickets.ts` — Priority repair queue, duplicate merge & status updates
  - `assets.ts` — Lab inventory, repair history, technicians & manual fetch audit
- **`safetyGate.ts`** — Deterministic `PRE_AI` & `POST_AI` whole-word electrical/fire hazard lockout engine.
- **`technicianMatcher.ts`** — Explainable routing formula: `0.50×skill + 0.30×availability − 0.20×workload`.
- **`aiProvider.ts`** — Fast-timeout failover chain (`Gemini → Mistral → OpenRouter → Offline Replay`).
- **`visualGuide.ts`** — Free-first 6/9-panel (`9:16` / `16:9`) illustrated SOP poster generator.
- **`store.ts`** — Live SSE state broadcaster, duplicate ticket merger & strict `5/day` visual quota enforcer.
- **`schemas/diagnosticSchema.ts`** — Shared Zod runtime validation schemas.
- **`prompts/labloopPrompts.ts`** — Structured prompt templates.
- **`testFlow.ts`** — 7/7 deterministic & ML smoke test suite (`npm run test:flow`).
