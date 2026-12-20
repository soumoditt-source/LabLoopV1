# LABLOOP — Development Log & Deployment Handover

> **Project:** LABLOOP — Zero-Form Multimodal University Laboratory Assistant  
> **Event:** Hack Sangram (Kernel 1.0), Jadavpur University (Problem Statement 4: *Death to Dashboards*)  
> **Team Fullstack Shinobi:** Soumoditya Das (Team Leader — Backend / Safety / ML / RAG) · Rajashri Chowdhury (Ideator, Helper, Speaker, Presentation Lead & Helping Developer)  
> **Last Updated:** 2026-12-19

---

## 1. Architecture Overview

LABLOOP is a deterministic-first, full-stack React + Express + TypeScript web application where **backend code governs safety, RAG citations, duplicate ticket merging, quota limits, and technician routing**—never an unconstrained chatbot wrapper.

```text
Browser (React 19 + Vite + Tailwind v4 + Framer Motion)
  ├── /                -> WelcomePage (animated glassware, bespoke logo, 18s offline female voice, live API metrics)
  ├── /student         -> StudentView (Attendance | Instrument Helper Bot | Lab Fault Help)
  ├── /admin           -> AdminView (Session control, live SSE attendance, .xlsx export, live SOP chunk indexing)
  ├── /technician      -> TechnicianView (Priority queue, URGENT hazard pin, match breakdown, voice repair notes)
  ├── /qr              -> QrCodesPage (Printable asset QR stickers + downloadable test instrument photos)
  └── 3-Panel Live View-> Side-by-side Student | Lab In-Charge | Technician synchronized live via SSE

Express Server (server.ts, port 3000)
  ├── GET  /api/health                 -> Server health, storage mode, ML index metrics, configured provider flags
  ├── GET  /api/stream                 -> Server-Sent Events (SSE) broadcast stream for live closed-loop sync
  ├── GET  /api/assets                 -> Seeded lab instrument inventory & repair history
  ├── GET  /api/tickets                -> Active/resolved repair tickets + technician roster
  ├── POST /api/tickets                -> Create or duplicate-merge ticket with deterministic technician score
  ├── PATCH /api/tickets/:id           -> Update status (Assigned / In Progress / Resolved) & append repair notes
  ├── POST /api/triage/intake          -> PRE_AI Safety Gate + instrument detection + 2 adaptive questions
  ├── POST /api/triage/tree            -> Zod-validated diagnostic SVG decision tree + POST_AI Safety Gate
  ├── POST /api/helper/ask             -> Multimodal SOP Helper Bot (text, voice transcript, uploaded/captured photo)
  ├── POST /api/helper/visual-guide    -> 9:16 or 16:9 single-image 6/9-panel visual SOP (free-first model chain)
  ├── GET  /api/attendance             -> Current lab session & checked-in students
  ├── POST /api/attendance             -> Student attendance check-in
  ├── POST /api/session                -> Open/close live lab session (Lab In-Charge)
  ├── GET  /api/attendance/export.xlsx -> Real Excel export generated server-side via `xlsx`
  ├── GET  /api/ml/metrics             -> Real-time BM25 / TF-IDF / Naive Bayes index statistics
  ├── POST /api/sop                    -> Live index custom SOP chunk & retrain local ML classifier
  └── POST /api/demo/reset             -> Reset state store back to clean seeded snapshot
```

---

## 2. What Has Been Built & Verified

### Frontend (`src/`)
- **Bespoke Logo (`src/components/LabLoopLogo.tsx`)**: Precision Erlenmeyer flask + closed-loop oscilloscope waveform SVG mark used in the persistent header and Welcome Page.
- **Animated Welcome Page (`src/pages/WelcomePage.tsx` + `src/components/LabGlassScene.tsx`)**:
  - Framer Motion choreography with inline vector scientific objects (burette titration droplets, sloshing Erlenmeyer flask with rising bubbles, graduated cylinder with animated meniscus, sweeping oscilloscope calibration trace, sliding Vernier caliper scale).
  - Pulls **live metrics directly from the Express API** (`indexedChunks`, `assets.length`, `availableTechCount`, `openTicketsCount`, `attendance.length`) — zero hardcoded fake counters.
- **Offline Female AI Welcome Voice (`src/lib/useWelcomeVoice.ts`)**:
  - Speaks an ~18-second introduction on entry using the browser **Web Speech Synthesis API** (`window.speechSynthesis`).
  - Automatically prefers installed female English voices (100% offline, zero API cost).
  - Gracefully handles browser autoplay policies with first-gesture fallback, plus **Play / Replay / Stop / Mute**, progress bar, animated equalizer, and readable transcript.
- **Live Camera Capture (`src/components/CameraCaptureModal.tsx`)**: Real `getUserMedia` live camera preview with front/rear camera flip, snap, retake, and confirm — wired into both **Lab Fault Help** and **Instrument Helper Bot**.
- **Voice Command Input (`src/lib/useVoiceInput.ts`)**: Web Speech Recognition across Instrument Helper chat, Visual SOP prompt, Lab Fault Help chat, and Technician repair notes.
- **Clean Tap-to-Upload Fault Help (`src/components/FaultChatIntake.tsx`)**: Zero pre-loaded images in chat intake; offers side-by-side Upload Photo & Capture with Camera, voice mic, 2-question adaptive chips, interactive SVG Decision Tree, Fault Memory banner, and full-lock red Safety Hazard screen.
- **Instrument Helper Bot & Visual SOP Generator (`src/components/InstrumentHelperChat.tsx`)**:
  - Multimodal text/voice/photo RAG assistant across 4 UGC/AICTE labs.
  - Generates **single-image 9:16 or 16:9 posters with 6 or 9 panels** enforcing the server-side **5/day per-student quota**.
  - Model selector defaulting to **Auto (Free Chain)**: Pollinations Turbo (no key) → Pollinations Flux (no key) → Hugging Face `FLUX.1-schnell` (`HF_TOKEN`) → Cloudflare Workers AI (`CLOUDFLARE_ACCOUNT_ID` + `CLOUDFLARE_API_TOKEN`) → Gemini Image (`gemini-3.1-flash-lite-image`, paid key) → Instant offline SVG storyboard.
- **Lab In-Charge Admin View (`src/pages/AdminView.tsx`)**: Real session open/close controls, live SSE attendance table, real `.xlsx` Excel download, and live custom SOP chunk uploader that retrains the local ML engine immediately.
- **Technician Queue (`src/pages/TechnicianView.tsx`)**: Priority sorting (`URGENT` hazards pinned at top), explainable technician match formula breakdown (`0.50*skill + 0.30*availability - 0.20*workload`), 1-tap status changes, and voice/text repair notes.
- **QR & Test Photos (`src/pages/QrCodesPage.tsx`)**: Printable scannable QR codes and downloadable test instrument images (cleanly separated from Fault Help intake).

### Backend (`server/`)
- **Safety Gate (`server/safetyGate.ts`)**: Hardcoded PRE_AI and POST_AI whole-word keyword gate (`smoke`, `burning`, `burn`, `spark`, `sparks`, `shock`, `exposed wire`, `melted`, `fire`, `short circuit`).
- **Local ML Engine (`server/mlEngine.ts`)**: Pure TypeScript hybrid **BM25 + TF-IDF Cosine Similarity + Multinomial Naive Bayes** trained on startup in `<20ms` across 4 labs (`Physics Lab`, `Chemistry Lab`, `Instrumentation & ECE Lab`, `Bio Lab`).
- **RAG & Fault Memory (`server/ragRetriever.ts`)**: Grounded chunks from `server/data/manuals.json` with honest `pending_manual_upload: true` flags wherever vendor PDFs are not attached (zero fabricated page numbers). Triggers Repeat Fault Alert when `priorCount >= 2`.
- **AI Provider Chain (`server/aiProvider.ts` & `server/visualGuide.ts`)**:
  - Text/Vision/JSON: Gemini (`gemini-helium` via Interactions API) → Mistral (`MISTRAL_API_KEY`) → OpenRouter (`OPENROUTER_API_KEY`) → Offline Replay Fallback.
  - Visual Storyboards: Free Pollinations Turbo / Flux (confirmed HTTP 200 live with zero key) → Hugging Face FLUX.1-schnell → Cloudflare Workers AI FLUX → Gemini paid image → grounded SVG fallback.
- **Live Store (`server/store.ts`)**: EventEmitter SSE hub holding sessions, attendance, daily quotas, assets, technicians, tickets, and duplicate merge counters.

---

## 3. Data Transparency (Real Live State vs. Seeded Demo Inventory)

- **Real Live Data (computed dynamically at runtime):** Attendance records, session open/close status, Excel `.xlsx` exports, daily 5/day visual quota counters, ML vocabulary/chunk metrics, Safety Gate decisions, technician match scores, duplicate merge counts, ticket status transitions, and live SSE broadcasts.
- **Seeded Starter Inventory (`server/data/seedData.ts` & `server/data/manuals.json`):** Starter assets (`LAB3-CRO-04`, `LAB2-PSU-01`, `LAB3-CRO-07`, `LAB1-DMM-03`), technician roster (Arnab Sen, Priya Nair, Debashis Roy), and **18 structured SOP chunks** (**13 grounded directly in printed pages across 8 unique attached PDFs**; **5 honest `pending_manual_upload: true` stubs** for unattached vendor manuals: `PSU-M1`, `PSU-M2`, `DMM-M1`, `BIO-MIC-1`, `BIO-CENT-1`).
- **Trained Portable Small ML Artifact (`server/mlSopModel.ts` -> `server/data/sop_model_trained.json`):** Zero-token CLI trainer compiling `LABLOOP-SOP-Hybrid-BM25-TFIDF-NB-v1` in **13 ms** (`18` chunks, `979` stemmed tokens, `4/4` lab sanity checks passed).
- **Handover & Migration Docs:** `INFORMATION_BRIEF.md`, `PRESENTATION_SPEECH.md`, `API_KEYS_TEMPLATE.api`, `README.md`, and `DEVELOPMENT_LOG.md`.

---

## 4. Environment Variables (`.env.example` & `API_KEYS_TEMPLATE.api`)

| Variable | Required? | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | Recommended | Primary Vision + Structured JSON (`gemini-helium`) and optional paid `gemini-3.1-flash-lite-image` |
| `MISTRAL_API_KEY` / `MISTRAL_MODEL` | Optional | Secondary LLM fallback (`mistral-small-latest`) |
| `OPENROUTER_API_KEY` / `OPENROUTER_MODEL` | Optional | Tertiary LLM fallback (`google/gemma-3-27b-it:free`) |
| `HF_TOKEN` / `HF_IMAGE_MODEL` | Optional | Free Hugging Face Router image model (`black-forest-labs/FLUX.1-schnell`) |
| `CLOUDFLARE_ACCOUNT_ID` / `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_IMAGE_MODEL` | Optional | Free Cloudflare Workers AI edge image model (`@cf/black-forest-labs/flux-1-schnell`) |
| `FIREBASE_PROJECT_ID` / `FIREBASE_CLIENT_EMAIL` / `FIREBASE_PRIVATE_KEY` | Optional | Persistent Firestore backend (in-memory SSE store activates automatically when omitted) |
| `APP_URL` / `PORT` | Default `3000` | Server bind URL & port |

*Note: Pollinations Turbo and Pollinations Flux require **zero API keys** and work out of the box.*

---

## 5. What Is Left / Next Engineering Milestones

1. **Full Multi-PDF Ingestion Pipeline (Up to 13 PDFs × ~40 Pages = ~520 Pages)**
   - Install a server-side PDF text extractor (`pdf-parse` or `unpdf`), add `POST /api/sop/upload-pdf` in `server/routes/admin.ts`, split extracted pages into overlapping ~350–500 word chunks carrying exact `{ sourceDoc, pageRef, lab, instrument }` metadata, and retrain `mlEngine` + regenerate `sop_model_trained.json`.
   - For scanned image-only PDFs, add an OCR pass (Tesseract or Gemini Vision page OCR) prior to chunking.
   - Persist indexed chunks to disk (`server/data/custom-manuals.json`), SQLite, or Firestore/pgvector so they survive server restarts.
2. **Persistent Database Adapter (`server/store.ts`)**: Wire live Firebase Firestore Admin SDK (or Cloud SQL / PostgreSQL) so attendance logs, tickets, and asset repair histories persist across restarts and deployments.
3. **Authentication & Role-Based Access Control (RBAC)**: Gate `/admin` and `/technician` behind university SSO / Firebase Auth once deploying beyond hackathon demo mode.
4. **QR & Asset Registry Management UI**: Allow Lab In-Charge to add/edit lab instruments directly and bulk-import assets via CSV/Excel.
5. **Automated Browser E2E Tests**: Extend `server/testFlow.ts` with Playwright checks for camera fallback, voice button states, and Excel file download headers.

---

## 6. Verification Checklist

- [x] Small ML SOP model compiled (`npx tsx server/mlSopModel.ts`) — **13 ms**, 18 chunks (13 PDF-grounded / 5 pending stubs), vocab `979`, 4/4 sanity checks
- [x] TypeScript check (`npm run lint` -> `tsc --noEmit`) — passes
- [x] Production Vite build (`npm run build` / `compile_applet`) — passes
- [x] Deterministic & ML smoke suite (`npm run test:flow`) — **7/7** checks pass
- [x] Live free image generation endpoint (`Pollinations Turbo`) — verified HTTP `200 image/jpeg` with zero API key
- [x] Welcome page animation, bespoke logo, and offline female voice intro — wired cleanly
- [x] Handover suite ready: `README.md`, `INFORMATION_BRIEF.md`, `PRESENTATION_SPEECH.md`, `DEVELOPMENT_LOG.md`, `API_KEYS_TEMPLATE.api`
