# LABLOOP v2.0.0 — Developer File & Folder Guide

A quick, plain-English map of every folder and file pushed to GitHub so any developer or judge can locate features in seconds.

## Top-Level Configuration & Docs

| Path | Purpose |
| --- | --- |
| `.github/workflows/ci.yml` | GitHub Actions CI/CD pipeline (type-check, 7/7 tests, corpus integrity, Vercel export, Vite build) |
| `vercel.json` | Vercel deploy lock: Mumbai region (`bom1`), 30s API timeout, security headers, SPA rewrites |
| `.env.example` | Clean empty environment variable template (copy to `.env` or import into Vercel; zero secrets) |
| `.gitignore` / `.gitattributes` | Excludes secrets, `.vercel/`, local metadata, `node_modules/`, `dist/`; normalizes LF line endings |
| `package.json` | Version `2.0.0`, `Node >= 20`, scripts (`dev`, `build`, `lint`, `test:flow`, `train:ml`, `verify`) |
| `server.ts` | Express API entry point, live SSE `/api/stream`, health endpoints & Vite dev middleware |
| `api/index.ts` | Vercel Serverless wrapper re-exporting Express `app` for `/api/*` |
| `README.md` | Full tech stack, 3D technical architecture, 340-chunk corpus & Vercel deploy guide |
| `PPT.md` | Complete 12-slide Hack Sangram (Kernel 1.0, 2026) presentation deck blueprint |
| `INFORMATION_BRIEF.md` | Judge scorecard mapping, business/social impact & 16 Q&A answers |
| `PRESENTATION_SPEECH.md` | Timed 3-minute stage pitch script |
| `DEVELOPMENT_LOG.md` | Engineering milestones & scaling roadmap |

## Backend (`/server`)

| Path | Responsibility |
| --- | --- |
| `server/safetyGate.ts` | Deterministic `PRE_AI` & `POST_AI` whole-word hazard lockout engine |
| `server/mlEngine.ts` | Pure TypeScript hybrid BM25 + TF-IDF Cosine + Multinomial Naive Bayes |
| `server/mlSopModel.ts` | CLI trainer compiling `sop_model_trained.json` and rebuilding `vector_store.json` |
| `server/qdrantRag.ts` | Adaptive Vector DB client (Upstash HYBRID `1536d`, Qdrant Cloud, local mirror) |
| `server/ragRetriever.ts` | Static + disk loader for 340 SOP chunks, SHA-256 deduplication, auto-lab classifier, Fault Memory |
| `server/technicianMatcher.ts` | Explainable routing equation: `0.50×skill + 0.30×availability − 0.20×workload` |
| `server/aiProvider.ts` | Fast-timeout triage failover (`Gemini → Mistral → OpenRouter → Offline Replay`) |
| `server/visualGuide.ts` | Free-first 6/9-panel (`9:16` / `16:9`) illustrated SOP poster generator |
| `server/store.ts` | Real-time SSE state store, duplicate ticket merge & strict `5/day` visual quota |
| `server/testFlow.ts` | 7/7 automated deterministic & ML smoke test suite |
| `server/schemas/diagnosticSchema.ts` | Shared Zod runtime validation schemas |
| `server/routes/admin.ts` | Lab session, attendance, Excel `.xlsx` export, batch PDF upload (up to 25 PDFs) |
| `server/routes/assets.ts` | Assets, repair history, technicians & manual fetch-check report |
| `server/routes/helper.ts` | Universal Equipment Tutor (What/Use/Use Cases/Formulas/SOP/Safety) + Visual Posters |
| `server/routes/tickets.ts` | Ticket queue, auto-merge, status updates & summary export |
| `server/routes/triage.ts` | Safety-gated 2-question intake + Zod-validated SVG decision tree |
| `server/data/uploaded_sops.json` | 322 permanently bundled unique chunks from 8 uploaded university PDFs |
| `server/data/manuals.json` | 18 curated base SOP chunks (including 5 honest pending stubs) |
| `server/data/vector_store.json` | 340 pre-computed cosine vector records |
| `server/data/sop_model_trained.json` | Compiled local ML artifact (`4,105` stemmed vocabulary tokens) |
| `server/data/seedData.ts` | Demo instruments, technician roster & historical repair logs |

## Frontend (`/src`)

| Path | Responsibility |
| --- | --- |
| `src/App.tsx` | Persistent zero-reset shell, role badge, sticky nav & 60fps scroll progress bar |
| `src/types.ts` | Shared frontend TypeScript API contracts |
| `src/index.css` | Tailwind CSS v4 import, smooth scrolling & slim scrollbar styling |
| `src/pages/WelcomePage.tsx` | Quick role login, Guest Demo, floating orbs, 4-Arm Lab Bot switcher & offline voice brief |
| `src/pages/StudentView.tsx` | Persistent 3-mode student workspace (Attendance, Equipment Helper, Fault Triage) |
| `src/pages/AdminView.tsx` | Session control, live attendance, `.xlsx` export & drag-drop multi-PDF RAG uploader |
| `src/pages/TechnicianView.tsx` | `URGENT`-pinned queue, score math breakdown, status updates & voice notes |
| `src/pages/QrCodesPage.tsx` | Printable bench QR stickers & downloadable test fault photos |
| `src/components/LabScientistBot.tsx` | Original 2D/3D-layered 60fps animated 4-arm lab scientist mascot |
| `src/components/LabGlassScene.tsx` | Animated scientific glassware & measurement showcase |
| `src/components/LabLoopLogo.tsx` | Animated flask-waveform brand mark |
| `src/components/ScrollProgressBar.tsx` | GPU-composited scroll progress & initial load sweep bar |
| `src/components/InstrumentHelperChat.tsx` | Structured equipment guide cards, `960px` photo compression & 6/9-panel poster builder |
| `src/components/FaultChatIntake.tsx` | 2-question fault triage intake with camera & voice |
| `src/components/DecisionTreeSvg.tsx` | Interactive SVG troubleshooting flowchart |
| `src/components/SafetyHazardLock.tsx` | Emergency red hazard lockout screen |
| `src/components/AttendancePanel.tsx` | Live attendance check-in & quota status |
| `src/components/CameraCaptureModal.tsx` | WebRTC live camera photo capture modal |
| `src/components/QrAssetSelector.tsx` | Live QR scanner (`jsqr`) & asset selector |
| `src/components/ResilienceFooter.tsx` | Live/Offline Replay toggle & stage Demo Reset |
| `src/lib/api.ts` | Typed REST client helpers |
| `src/lib/useVoiceInput.ts` | Browser Web Speech Recognition dictation hook |
| `src/lib/useWelcomeVoice.ts` | Offline Web Speech Synthesis welcome intro hook |
