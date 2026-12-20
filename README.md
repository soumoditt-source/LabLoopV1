# LABLOOP v2 — Zero-Form Multimodal University Laboratory Assistant

> **Hack Sangram (Kernel 1.0, 2026)** · Jadavpur University · **Problem Statement 4: Death to Dashboards**  
> **Team Fullstack Shinobi:**  
> - **Soumoditya Das (Team Leader)** — Full-stack architecture, deterministic Safety Gate, local ML + Vector RAG engine, Fault Memory, technician routing, SSE sync, automated test suite  
> - **Rajashri Chowdhury** — Ideator, Helper, Speaker, Presentation Lead & Helping Developer

---

## 1. Executive Summary

University students lose critical practical-exam minutes fighting dropdown-heavy maintenance portals whenever an oscilloscope, power supply, spectrometer, or titration bench fails—or hesitating to ask how to operate unfamiliar hardware.

**LABLOOP replaces forms and passive dashboards** with a real-time multimodal closed loop:
- **Zero-Friction Intro Login:** Password-free Student / Lab In-Charge / Technician role entry + 1-tap Guest Demo + original 60fps 4-arm animated Lab Bot mascot.
- **Pre-Loaded 340-Chunk Real Lab Corpus:** **322 unique PDF chunks** extracted from **8 university lab manuals** + **18 curated base entries** (**4,105 stemmed tokens**, **340 cosine vectors**) are **permanently bundled inside `server/data/`**—ready immediately on local Node and Vercel Serverless cold starts with zero re-uploading.
- **Universal Lab Equipment Tutor:** Type, speak, or snap/upload a photo of **any** lab instrument (from uploaded PDFs or general scientific knowledge) to receive a textbook-grade card: **What It Is**, **Primary Use**, **Key Use Cases**, **Formulas & Equations**, **End-to-End SOP**, **Safety Precautions**, **Self-Check**, and **Honest Grounding Badges** (never fabricating PDF page numbers).
- **Deterministic Engineering (Not a Thin AI Wrapper):** Hardcoded `PRE_AI` & `POST_AI` Safety Gate lockouts, Fault Memory repeat-failure alerts (`≥ 2` prior incidents), automatic duplicate ticket merging, transparent technician scoring formula, and strict server-side `5/day` visual poster quotas.

---

## 2. Complete Tech Stack

| Layer | Technology / Package | Version | Role in LABLOOP |
| --- | --- | :---: | --- |
| **Frontend UI** | React + TypeScript | `19.0.1` / `7.0.2` | Modular SPA with persistent zero-reset workspace mounting |
| **Build Tool** | Vite + `@vitejs/plugin-react` | `8.3.0` / `6.1.1` | Fast bundling (`dist/`) & optimized production output |
| **Styling** | Tailwind CSS v4 (`@tailwindcss/vite`) | `4.3.3` | Utility-first design system, responsive layout, clean light theme |
| **Animations** | Framer Motion | `15.0.3` | 60fps GPU-composited 4-arm Lab Bot, scroll progress bar, floating orbs |
| **Icons** | `lucide-react` | `0.546.0` | Crisp consistent vector icons across all views |
| **QR & Camera** | `qrcode` + `jsqr` + WebRTC Canvas | `1.5.4` / `1.4.0` | Bench QR sticker generation, scanning & `960px` JPEG photo compression |
| **Voice I/O** | Web Speech API (Synthesis + Recognition) | Browser-native | Offline welcome briefing & hands-free voice dictation (zero cost) |
| **Backend API** | Express.js + `tsx` + `dotenv` | `4.21.2` / `4.21.0` | REST API, Server-Sent Events (`/api/stream`), Vercel serverless entry |
| **Validation** | Zod | `4.6.7` | Strict runtime schema validation for AI JSON, triage trees & uploads |
| **PDF Ingestion** | `multer` + `unpdf` | `2.5.0` / `3.1.0` | Multi-PDF batch upload (up to 25 files × 20 MB), page-by-page extraction |
| **Excel Export** | SheetJS (`xlsx`) | `0.18.5` | Genuine Microsoft Excel `.xlsx` attendance logbook export |
| **Local ML Engine** | Pure TypeScript (`mlEngine.ts`) | Custom | BM25 + TF-IDF Cosine + Multinomial Naive Bayes (`135 ms` CPU training) |
| **Vector RAG DB** | Upstash Vector / Qdrant Cloud / Local | REST API | Adaptive dense + sparse HYBRID embeddings (`256d` / `1536d`, zero API cost) |
| **AI Chat/Vision** | `@google/genai` (Gemini) → Mistral → OpenRouter | `2.4.0` | Fast-timeout multimodal failover chain + offline scientific reference |
| **Visual SOPs** | Pollinations Turbo/Flux → HF → CF → Gemini → SVG | REST API | Free-first 6/9-panel (`9:16` / `16:9`) illustrated procedure posters |
| **Deployment** | GitHub + Vercel Serverless (`vercel.json`) | Node 22 | Static SPA (`dist/`) + serverless `/api/*` (`api/index.ts`, `maxDuration: 30s`) |

---

## 3. 3D-Layered Technical Architecture

```text
          ╔════════════════════════════════════════════════════════════════════╗
          ║              LAYER 1 — ZERO-FORM CLIENT (React 19, 60fps)          ║
          ║  Welcome (/) · Quick Role Login · 4-Arm Lab Bot · Scroll Bar       ║
          ║  Offline Voice Brief · QR Stickers & Test Fault Photos (/qr)       ║
          ║  ┌───────────────┐   ┌────────────────┐   ┌────────────────────┐   ║
          ║  │    Student    │   │ Lab In-Charge  │   │     Technician     │   ║
          ║  │   /student    │   │     /admin     │   │    /technician     │   ║
          ║  └───────┬───────┘   └───────┬────────┘   └─────────┬──────────┘   ║
          ║  Persistent CSS Mount (zero reload/reset across tab switches)      ║
          ╚══════════╪═══════════════════╪══════════════════════╪══════════════╝
                     │  REST JSON + multipart PDFs (×25) + SSE  │
                     ▼                   ▼                      ▼
        ╔════════════════════════════════════════════════════════════════════╗
        ║            LAYER 2 — EXPRESS API & VERCEL SERVERLESS ENTRY         ║
        ║        server.ts  ◄──  api/index.ts  ◄──  vercel.json (/api/*)     ║
        ║  • /api/helper/ask           • /api/helper/visual-guide (5/day)    ║
        ║  • /api/triage/intake        • /api/triage/tree (Zod SVG tree)     ║
        ║  • /api/sop/upload-pdf (×25) • /api/vector/status & /search        ║
        ║  • /api/tickets (auto-merge) • /api/attendance/export (.xlsx)      ║
        ║  • /api/stream (Live Server-Sent Events across all 3 roles)        ║
        ╚════════════════════╤══════════════════════════╤════════════════════╝
                             │                          │
        ╔════════════════════▼────────────┐ ╔═══════════▼════════════════════╗
        ║ LAYER 3A — DETERMINISTIC CORE   │ ║ LAYER 3B — RESILIENT AI CHAIN  ║
        ║ • PRE_AI & POST_AI Safety Gate  │ ║ • Universal Equipment Tutor:   ║
        ║   (whole-word hazard lockout)   │ ║   Gemini (7.5s) → Mistral (6s) ║
        ║ • SHA-256 PDF Deduplication     │ ║   → OpenRouter (6s) → Built-in ║
        ║ • Lab Dept Auto-Classifier      │ ║   Scientific Reference + RAG   ║
        ║ • Fault Memory (≥ 2 incidents)  │ ║ • Fault Triage SVG Flowchart:  ║
        ║ • Duplicate Ticket Auto-Merge   │ ║   Gemini → Mistral → OR →      ║
        ║ • Explainable Routing Formula   │ ║   Offline Replay Fallback      ║
        ║   0.50×skill+0.30×avail-0.20×ld │ ║ • 6/9-Panel Visual Posters:    ║
        ║ • Strict 5/day Visual Quota     │ ║   Pollinations Turbo/Flux (0$) ║
        ║ • Zod Runtime Schema Guards     │ ║   → HF → CF → Gemini → SVG     ║
        ╚════════════════════╤════════════┘ ╚═══════════╤════════════════════╝
                             │                          │
                             ▼                          ▼
        ╔════════════════════════════════════════════════════════════════════╗
        ║        LAYER 4 — BUNDLED CORPUS, LOCAL ML & ADAPTIVE VECTOR RAG    ║
        ║  • Permanently Bundled Data (`server/data/` — 0 re-upload needed!) ║
        ║    ├─ uploaded_sops.json      (322 unique PDF chunks, 0 dupes)     ║
        ║    ├─ manuals.json            (18 curated base chunks, 5 stubs)    ║
        ║    ├─ vector_store.json       (340 normalized cosine vectors)      ║
        ║    └─ sop_model_trained.json  (4,105 stemmed tokens, 135 ms train) ║
        ║  • Pure TS Hybrid ML (`mlEngine.ts`): BM25 + TF-IDF + Naive Bayes  ║
        ║  • Cloud Vector Priority (`qdrantRag.ts`):                         ║
        ║    1. Upstash Vector REST (auto-matches 256 / 1536 HYBRID dims)    ║
        ║    2. Qdrant Cloud Free Tier REST                                  ║
        ║    3. Built-in persistent local vector mirror (zero-config)        ║
        ╚════════════════════════════════════════════════════════════════════╝
```

### Key Runtime Data Flows
1. **PDF Batch Upload Flow (`/admin`):**  
   `Up to 25 PDFs` → `%PDF-` magic header check → `unpdf` page extraction → ~350-word overlapping chunks → **SHA-256 deduplication** → **auto-lab & instrument classification** → retrain `mlEngine` once → persist to `uploaded_sops.json` (on writable Node) → upsert vectors to Upstash/Qdrant/local store.
2. **Universal Equipment Tutor Flow (`/student` → Instrument Helper Bot):**  
   `Text / Voice / 960px JPEG Photo` → `PRE_AI` Safety Gate → 5-min TTL text cache → Hybrid RAG lookup across **340 chunks** → Gemini Vision / Mistral / OpenRouter / Offline Reference → `POST_AI` Safety Gate → **Structured Card** (`What It Is`, `Primary Use`, `Use Cases`, `Formulas`, `End-to-End SOP`, `Safety Tips`, honest grounding badge + citations).
3. **Fault Triage & Closed-Loop Sync Flow (`/student` → `/technician`):**  
   `QR + Photo + Symptom` → `PRE_AI` Safety Gate (red lockout → index `0` if hazard) → **Fault Memory** check (`≥ 2` prior incidents) → **2 clarifying chips** → **Zod-validated SVG tree** → Escalation (`duplicate merge` if non-hazard open ticket exists) → **Explainable Technician Match** → live **SSE broadcast** updates all 3 workspaces instantly.

---

## 4. Pre-Loaded Real Lab Corpus (340 Unique Chunks, 0 Duplicates)

| Source PDF / Corpus | Unique Chunks | Primary Lab Department |
| --- | :---: | --- |
| `LABORATORY_MANUAL.pdf` (B.M.S. Engineering Chemistry) | 70 | Chemistry Lab |
| `TBS1000B-User-Manual-077088601_2 _1_.pdf` (Tektronix CRO) | 64 | Instrumentation & ECE Lab |
| `EMI-lab.pdf` (Electrical Measurements & Instrumentation) | 50 | Instrumentation & ECE Lab |
| `Electrical Measurements Lab Manual.pdf` (MRCET EM Lab) | 49 | Instrumentation & ECE Lab |
| `Engineering-Physics-Experiments-Lab-Manual-1 _1_.pdf` (RTU Physics) | 43 | Physics Lab |
| `283_EEM LAb manual-madhab.pdf` (CET BPUT EEM Lab) | 33 | Instrumentation & ECE Lab |
| `ChemistryLabSOP.pdf` (CBSE Essential Chemistry SOP) | 10 | Chemistry Lab |
| `Lab Safety _ Security.pdf` (Electrical Safety Guide) | 3 | Instrumentation & ECE Lab |
| Curated Base Manuals & Honest Pending Stubs (`manuals.json`) | 18 | All 4 Labs (incl. Bio Lab) |
| **Total Ready Out of the Box** | **340** | **4,105 tokens · 340 vectors** |

---

## 5. End-to-End Deployment: GitHub → Vercel

### Step 1 — Push Repository to GitHub
- `.env*` is already in `.gitignore` (only empty `.env.example` is tracked — **zero real API keys committed**).
- `server/data/*.json` **is tracked** so all **340 chunks & vectors** deploy straight into Vercel automatically.
- Verify locally before pushing:
  ```bash
  npm run test:flow
  npm run lint
  npm run build
  ```

### Step 2 — Import & Configure in Vercel
1. Go to **Vercel Dashboard → Add New → Project** and import your GitHub repository.
2. Confirm these exact **Build & Output Settings** (Vercel auto-detects `vercel.json`):
   | Setting | Exact Value |
   | --- | --- |
   | **Framework Preset** | `Vite` (or `Other` — `vercel.json` controls everything) |
   | **Root Directory** | `./` (repo root) |
   | **Build Command** | `npm run build` |
   | **Output Directory** | `dist` |
   | **Install Command** | `npm install` |
   | **Node.js Version** | `22.x` |
   | **Serverless API Entry** | `api/index.ts` (auto-mapped via `/api/(.*)` rewrite, `maxDuration: 30s`) |

### Step 3 — Add Environment Variables in Vercel
Open **Project Settings → Environment Variables** and add variables matching [`.env.example`](./.env.example):
- **Recommended AI Keys (server-side only, never prefix with `VITE_`):**
  - `GEMINI_API_KEY` *(primary Vision + structured JSON)*
  - `MISTRAL_API_KEY` *(optional fast backup)*
  - `OPENROUTER_API_KEY` *(optional free backup)*
- **Recommended Free Cloud Vector DB (choose one; blank still works with bundled 340-chunk store):**
  - `UPSTASH_VECTOR_REST_URL` + `UPSTASH_VECTOR_REST_TOKEN` *(auto-adapts to `256` or `1536` HYBRID indexes)*
  - *or* `QDRANT_URL` + `QDRANT_API_KEY` + `QDRANT_COLLECTION=labloop_sops`
- **Optional Visual Poster Backups (Pollinations Turbo/Flux works free with NO key):**
  - `HF_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`
- **Environment Scope:** Select **Production**, **Preview**, and **Development** → click **Save** → click **Redeploy**.

### Step 4 — Verify Live Production Deployment
Open your deployed URL and confirm:
- `https://<your-app>.vercel.app/` → Welcome page with **340** indexed chunks & 4-Arm Lab Bot
- `https://<your-app>.vercel.app/api/health` → `{"ok":true,"ml":{"indexedChunks":340,"vocabularySize":4105,...}}`
- `https://<your-app>.vercel.app/api/vector/status` → `vectorCount: 340` (or cloud count when Upstash/Qdrant is configured)

---

## 6. Clean Repository Structure

```text
labloop/
├── api/index.ts                      # Vercel serverless wrapper exporting Express app
├── server/
│   ├── aiProvider.ts                 # Gemini -> Mistral -> OpenRouter -> Offline triage failover
│   ├── mlEngine.ts                   # Pure TS BM25 + TF-IDF Cosine + Multinomial Naive Bayes
│   ├── mlSopModel.ts                 # CLI trainer -> compiles sop_model_trained.json & vector_store.json
│   ├── qdrantRag.ts                  # Adaptive Vector DB (Upstash HYBRID / Qdrant / Local)
│   ├── ragRetriever.ts               # Static + disk SOP loader, SHA-256 dedup, lab detector, Fault Memory
│   ├── safetyGate.ts                 # Deterministic PRE_AI & POST_AI hazard lockout engine
│   ├── technicianMatcher.ts          # Explainable formula: 0.50*skill + 0.30*avail - 0.20*load
│   ├── store.ts                      # Live SSE broadcaster, duplicate merge, 5/day quota
│   ├── visualGuide.ts                # Free-first 6/9-panel animated procedure poster generator
│   ├── testFlow.ts                   # 7/7 deterministic & ML smoke test suite
│   ├── data/                         # Bundled 340-chunk corpus, vectors, trained ML & demo seed
│   ├── routes/                       # admin.ts, assets.ts, helper.ts, tickets.ts, triage.ts
│   └── schemas/diagnosticSchema.ts   # Shared Zod contracts
├── src/
│   ├── App.tsx                       # Persistent zero-reset shell, role badge & 60fps scroll bar
│   ├── pages/                        # WelcomePage, StudentView, AdminView, TechnicianView, QrCodesPage
│   ├── components/                   # LabScientistBot, ScrollProgressBar, InstrumentHelperChat, etc.
│   └── lib/                          # Typed API client, voice recognition & offline welcome voice
├── vercel.json                       # Vercel build, serverless function & SPA rewrite rules
├── .env.example                      # Empty environment variable template (zero secrets)
├── PPT.md                            # Complete 12-slide Hack Sangram winning deck blueprint
├── INFORMATION_BRIEF.md              # Judge Q&A, scoring matrix, business & social impact
├── PRESENTATION_SPEECH.md            # Timed 3-minute stage pitch script
└── DEVELOPMENT_LOG.md                # Engineering milestones & scaling roadmap
```

---

## 7. Core API Contract

| Group | Endpoints |
| --- | --- |
| **Health & Live Sync** | `GET /api/health` · `GET /api/health/readiness` · `GET /api/ml/metrics` · `GET /api/stream` (SSE) |
| **Vector RAG & PDFs** | `GET /api/vector/status` · `GET /api/vector/search?q=...` · `POST /api/sop/upload-pdf` (×25) · `POST /api/sop` |
| **Inventory & Manuals** | `GET /api/assets` · `GET /api/assets/:id` · `GET /api/assets/:assetId/history` · `GET /api/technicians` · `GET /api/manuals/fetch-check` |
| **Equipment Tutor & Triage** | `POST /api/helper/ask` · `POST /api/helper/visual-guide` · `POST /api/triage/intake` · `POST /api/triage/tree` |
| **Tickets & Admin** | `GET /api/tickets` · `POST /api/tickets` (auto-merge) · `PATCH /api/tickets/:id` · `GET /api/tickets/export-summary` · `GET /api/attendance/export` (`.xlsx`) |

---

## 8. Local Development Commands

```bash
npm install
npx tsx server/mlSopModel.ts   # Rebuild compiled ML artifact + clean 340-vector store (~135 ms)
npm run test:flow              # Run 7/7 deterministic & ML smoke checks
npm run lint                   # Strict TypeScript check (tsc --noEmit)
npm run build                  # Production Vite build -> dist/
npm run dev                    # Start Express API + Vite frontend on http://localhost:3000
```

---

## 9. Complete Documentation Suite

- [`PPT.md`](./PPT.md) — **12-slide final presentation deck** (layout, bullets, diagrams & speaker notes)
- [`PRESENTATION_SPEECH.md`](./PRESENTATION_SPEECH.md) — Timed 3-minute stage pitch script
- [`INFORMATION_BRIEF.md`](./INFORMATION_BRIEF.md) — Judging scorecard matrix, business/social impact & 16 judge Q&As
- [`.env.example`](./.env.example) — Exact empty `.env` structure ready for local & Vercel deployment
