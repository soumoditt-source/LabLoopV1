# LABLOOP v2 — Zero-Form Multimodal University Laboratory Assistant

> **Hack Sangram (Kernel 1.0, 2026)** · Jadavpur University · **Problem Statement 4: Death to Dashboards**  
> **Developed by Team Fullstack Shinobi:**  
> - **Soumoditya Das (Team Leader)** — Full-stack architecture, deterministic Safety Gate, local ML + Vector RAG engine, Fault Memory, technician routing, SSE sync, automated tests  
> - **Rajashri Chowdhury** — Ideator, Helper, Speaker, Presentation Lead & Helping Developer

---

## 1. The Problem & Why LABLOOP Wins

University students lose crucial practical exam minutes filling clunky maintenance forms whenever an oscilloscope, power supply, spectrometer, or titration bench fails—or hesitating to ask how to operate unfamiliar equipment. **LABLOOP eliminates forms and passive dashboards** with a fast, multimodal closed loop:

1. **Zero-Friction Intro Login:** Password-free Student / Lab In-Charge / Technician role entry + 1-tap Guest Demo + animated 60fps 4-arm Lab Bot mascot.
2. **Pre-Loaded 340-Chunk Real Lab Corpus (Zero Re-Upload Needed):** **322 deduplicated chunks** extracted from **8 unique uploaded university PDFs** + **18 curated base manual chunks** (**4,105 stemmed tokens**, **340 vector records**) are **permanently bundled inside `server/data/`** and hydrated instantly on both local Node and Vercel Serverless cold starts.
3. **Universal Lab Equipment Tutor (Any Equipment + Photo):** Snap/upload a photo, speak, or type **any lab instrument**—whether inside our PDF manuals or from general scientific knowledge—and get a structured textbook-grade card: **What It Is**, **Primary Use**, **Use Cases**, **Key Formulas**, **End-to-End SOP**, **Safety Tips**, **Self-Check**, and **Honest Citations** (never fabricating PDF page numbers).
4. **Deterministic Engineering, Not a Thin AI Wrapper:** Hardcoded `PRE_AI` & `POST_AI` Safety Gate lockouts, Fault Memory repeat-failure alerts (`≥ 2` incidents), duplicate ticket merging, explainable technician scoring formula, and strict server-side `5/day` visual poster quotas.

---

## 2. 3D-Layered Technical Architecture

```text
                ┌────────────────────────────────────────────────────────────┐
                │          LAYER 1 — ZERO-FORM CLIENT (React 19 + 60fps)     │
                │  • Welcome (/) : Role Login + 4-Arm Lab Bot + Voice Intro  │
                │  • Persistent Shell : zero reload/reset across tab switches│
                │  ┌──────────────┐ ┌───────────────┐ ┌──────────────────┐   │
                │  │   Student    │ │ Lab In-Charge │ │    Technician    │   │
                │  │  /student    │ │    /admin     │ │   /technician    │   │
                │  └──────┬───────┘ └───────┬───────┘ └────────┬─────────┘   │
                │  Scroll Progress Bar · 960px Photo Compression · QR (/qr)  │
                └─────────┼─────────────────┼──────────────────┼─────────────┘
                          │ REST JSON + multipart PDFs (×25) + Live SSE
                          ▼                 ▼                  ▼
       ┌──────────────────────────────────────────────────────────────────────┐
       │         LAYER 2 — EXPRESS API & VERCEL SERVERLESS ADAPTER            │
       │    server.ts  ◄──  api/index.ts  ◄──  vercel.json (/api/* -> Fn)     │
       │    /api/helper/ask · /api/helper/visual-guide · /api/triage/*        │
       │    /api/sop/upload-pdf (×25, auto-dedup & auto-lab) · /api/stream    │
       └──────────────────┬────────────────────────────────┬──────────────────┘
                          │                                │
       ┌──────────────────▼───────────────┐ ┌──────────────▼──────────────────┐
       │ LAYER 3A — DETERMINISTIC RULES   │ │ LAYER 3B — RESILIENT AI CHAINS  │
       │ • PRE_AI & POST_AI Safety Gate   │ │ • Multimodal Equipment Tutor:   │
       │ • Duplicate Ticket Auto-Merge    │ │   Gemini (7.5s) → Mistral (6s)  │
       │ • Fault Memory (≥ 2 incidents)   │ │   → OpenRouter (6s) → Offline   │
       │ • Explainable Routing Formula    │ │   Reference + Local ML RAG      │
       │ • Strict 5/day Visual Quota      │ │ • 6/9-Panel Visual SOP Posters: │
       │ • Zod Output Schema Validation   │ │   Pollinations Turbo/Flux (free)│
       └──────────────────┬───────────────┘ │   → HF → CF → Gemini → SVG      │
                          │                 └──────────────┬──────────────────┘
                          ▼                                ▼
       ┌──────────────────────────────────────────────────────────────────────┐
       │       LAYER 4 — BUNDLED CORPUS + HYBRID ML + VECTOR RAG ENGINE       │
       │ • Permanently Bundled JSON (`server/data/` — 340 unique chunks!)     │
       │   – `uploaded_sops.json` (322 clean PDF chunks, 0 duplicates)        │
       │   – `manuals.json` (18 curated base chunks, 5 honest stubs)          │
       │   – `sop_model_trained.json` (4,105 vocab tokens, trained in 135 ms) │
       │   – `vector_store.json` (340 normalized cosine vectors)              │
       │ • Pure TS Hybrid ML (`mlEngine.ts`): BM25 + TF-IDF + Naive Bayes     │
       │ • Adaptive Cloud Vector DB (`qdrantRag.ts`):                         │
       │     1. Upstash Vector REST (auto-matches 256 / 1536 HYBRID dims)     │
       │     2. Qdrant Cloud Free Tier REST                                   │
       │     3. Zero-config local vector store mirror                         │
       └──────────────────────────────────────────────────────────────────────┘
```

---

## 3. Pre-Loaded Lab Knowledge Corpus (340 Unique Chunks, 0 Duplicates)

All uploaded PDFs are deduplicated via SHA-256 content fingerprinting, auto-classified into their true lab departments, statically imported into the serverless bundle, and synced into `server/data/vector_store.json`:

| Source Document | Unique Chunks | Primary Lab Department |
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
| **Total Indexed Corpus (Ready Out of the Box)** | **340** | **4,105 stemmed tokens · 340 vectors** |

*Uploading new PDFs in `/admin` (up to 25 PDFs per batch) automatically skips duplicate pages, classifies each chunk into the right lab, retrains ML live, and upserts vectors to Upstash / Qdrant / local store.*

---

## 4. Clean Repository Map

```text
labloop/
├── api/index.ts                      # Vercel serverless entry wrapping Express app
├── server/
│   ├── aiProvider.ts                 # Gemini -> Mistral -> OpenRouter -> Offline triage failover
│   ├── mlEngine.ts                   # Pure TS BM25 + TF-IDF Cosine + Multinomial Naive Bayes
│   ├── mlSopModel.ts                 # CLI trainer -> builds sop_model_trained.json & vector_store.json
│   ├── qdrantRag.ts                  # Adaptive Vector DB (Upstash HYBRID 1536d / Qdrant / Local)
│   ├── ragRetriever.ts               # Static + disk SOP loader, SHA-256 dedup, lab detector, Fault Memory
│   ├── safetyGate.ts                 # Deterministic PRE_AI & POST_AI hazard lockout engine
│   ├── technicianMatcher.ts          # Explainable formula: 0.50*skill + 0.30*avail - 0.20*load
│   ├── store.ts                      # Live SSE broadcaster, duplicate merge, 5/day visual quota
│   ├── visualGuide.ts                # Free-first 6/9-panel animated procedure poster generator
│   ├── testFlow.ts                   # 7/7 deterministic & ML smoke test suite
│   ├── data/
│   │   ├── manuals.json              # 18 curated base SOP chunks (incl. honest stubs)
│   │   ├── uploaded_sops.json        # 322 permanently saved unique PDF chunks
│   │   ├── vector_store.json         # 340 pre-computed cosine vector records
│   │   ├── sop_model_trained.json    # Compiled zero-token ML artifact (4,105 tokens)
│   │   └── seedData.ts               # Demo assets, technician roster & repair logs
│   ├── routes/
│   │   ├── admin.ts                  # Sessions, attendance, .xlsx export, multi-PDF upload (×25)
│   │   ├── assets.ts                 # Assets, history, technicians & manual audit report
│   │   ├── helper.ts                 # Universal Equipment Tutor (What/Use/Formulas/SOP/Safety) + Visuals
│   │   ├── tickets.ts                # Queue, auto-merge, status updates & export
│   │   └── triage.ts                 # PRE/POST-AI Safety Gate + 2-question intake + SVG tree
│   └── schemas/diagnosticSchema.ts   # Shared Zod validation contracts
├── src/
│   ├── App.tsx                       # Persistent zero-reset shell, role badge & 60fps scroll bar
│   ├── pages/
│   │   ├── WelcomePage.tsx           # Quick role login, floating orbs, 4-arm Lab Bot & voice intro
│   │   ├── StudentView.tsx           # Persistent 3-mode student workspace
│   │   ├── AdminView.tsx             # Session control, .xlsx export & batch PDF RAG uploader
│   │   ├── TechnicianView.tsx        # URGENT-pinned queue, score breakdown & voice notes
│   │   └── QrCodesPage.tsx           # Printable bench QR tags & sample fault photos
│   ├── components/
│   │   ├── LabScientistBot.tsx       # Original 2D/3D-layered 60fps 4-arm animated mascot
│   │   ├── ScrollProgressBar.tsx     # GPU-composited scroll progress & load sweep bar
│   │   ├── InstrumentHelperChat.tsx  # Structured equipment card renderer + 960px photo compression
│   │   └── ...                       # Camera modal, SVG decision tree, Safety Lock, etc.
│   └── lib/                          # Typed API client, voice recognition & offline welcome voice
├── vercel.json                       # Vercel build + /api/* serverless + SPA rewrites
├── .env.example                      # Safe env var template (zero real secrets)
├── INFORMATION_BRIEF.md              # Judge Q&A, scoring matrix, business & social impact
└── PRESENTATION_SPEECH.md            # Winning 3-minute stage pitch script
```

---

## 5. Business, Educational & Safety Impact

- **Higher Lab Uptime & Faster Repairs:** Duplicate report merging + Fault Memory stops technicians from chasing repeated symptoms and surfaces chronic failing hardware (`≥ 2` prior incidents) immediately.
- **Zero-Cost Sustainable Stack:** Local TypeScript ML (`135 ms` CPU training), free deterministic embeddings, free Pollinations visual posters, and free-tier Upstash/Qdrant let any Indian university deploy without recurring GPU bills.
- **Safer, More Accessible Labs:** Whole-word deterministic hazard lockouts protect students before AI even responds; voice input + offline welcome speech + visual 6/9-panel posters break language barriers for first-year students.
- **Reduced E-Waste & Burnt Equipment:** Pre-use formulas, safety tips, and verified knob checks reduce accidental probe/DMM/PSU blowouts across large batches.

---

## 6. Local Quick Start & Verification

```bash
npm install
npx tsx server/mlSopModel.ts   # Rebuild ML artifact + clean 340-vector store (~135 ms)
npm run test:flow              # 7/7 deterministic & ML smoke checks
npm run lint                   # Strict TypeScript check (tsc --noEmit)
npm run build                  # Production Vite build -> dist/
npm run dev                    # Express API + Vite dev server on http://localhost:3000
```

---

## 7. Vercel & GitHub Deployment

1. Push to GitHub (`.env*` is gitignored — zero secrets committed; all 340 PDF chunks + vectors travel cleanly inside `server/data/`).
2. Import repository into **Vercel** (auto-uses `vercel.json`).
3. Configure optional server-side environment variables from `.env.example` (`GEMINI_API_KEY`, `MISTRAL_API_KEY`, `OPENROUTER_API_KEY`, `UPSTASH_VECTOR_REST_URL`, `UPSTASH_VECTOR_REST_TOKEN`, `HF_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`).
4. Verify live readiness at `/api/health` and `/api/vector/status`.

---

## 8. Handover & Presentation Docs

- [`INFORMATION_BRIEF.md`](./INFORMATION_BRIEF.md) — Judging scorecard mapping, business/social impact, technical deep-dive & 16 judge Q&A answers
- [`PRESENTATION_SPEECH.md`](./PRESENTATION_SPEECH.md) — Timed 3-minute stage pitch script for Hack Sangram (Kernel 1.0)
- [`DEVELOPMENT_LOG.md`](./DEVELOPMENT_LOG.md) — Engineering milestones & scaling roadmap
