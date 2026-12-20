# LABLOOP v2 — Winning Judge Brief, Scoring Matrix & Complete Technical Guide

> **Project:** LABLOOP — Zero-Form Multimodal University Laboratory Assistant  
> **Event:** Hack Sangram (Kernel 1.0, 2026) · Jadavpur University · **Problem Statement 4: Death to Dashboards**  
> **Team Fullstack Shinobi:**  
> - **Soumoditya Das (Team Leader)** — Backend architecture, Safety Gate, local ML + Vector RAG, Fault Memory, technician routing, SSE sync, test suite  
> - **Rajashri Chowdhury** — Ideator, Helper, Speaker, Presentation Lead & Helping Developer

Read this sheet before presenting so you can explain **every technical decision, scoring criterion, business impact, and judge question** clearly and confidently.

---

## 1. The 30-Second Elevator Pitch

> "When a lab instrument fails or confuses a student during a college practical, portals bury them under dropdown forms while technicians waste hours repeating basic checks. **LABLOOP kills the form and the dashboard.** A student snaps a photo or speaks one sentence—and gets **instant structured tutoring** (What it is, Use Cases, Key Formulas, End-to-End SOP, Safety Tips) backed by **340 permanently indexed lab manual chunks**, while **deterministic backend code** enforces electrical safety lockouts, catches repeat failures, merges duplicate reports, ranks technicians with transparent math, and syncs all three roles live."

---

## 2. How LABLOOP Hits Every Hackathon Scoring Criterion

| Judging Criterion | What Makes LABLOOP Stand Out (Winner Edge) | Proof to Show Live |
| --- | --- | --- |
| **Innovation & Track Fit (*Death to Dashboards*)** | Zero complaint forms, zero dropdown mazes. Replaces dashboards with a 1-tap camera/voice/text multimodal loop + 6–9 panel illustrated SOP posters. | Show Welcome Login → Student Voice/Photo → Instant 3-Panel Live Sync |
| **Technical Depth & Real Engineering** | Pure TypeScript **BM25 + TF-IDF + Multinomial Naive Bayes** (`4,105` vocab tokens, trained in `135 ms`), **SHA-256 PDF deduplication**, **adaptive Upstash/Qdrant Vector RAG**, **Zod-validated SVG trees**, and **live SSE sync** — zero thin LLM wrapper. | Show `/api/ml/metrics`, `/api/vector/status`, and `server/data/sop_model_trained.json` |
| **Real Data & Honest Grounding** | **322 clean uploaded PDF chunks** from 8 university manuals + 18 curated chunks (**340 total, 0 duplicates**) **bundled right into the app**. Never hallucinates fake page numbers; clearly badges `Grounded in Lab PDF` vs `PDF + Lab Knowledge` vs `General Lab Knowledge`. | Ask about Tektronix CRO (PDF-grounded) vs. a new equipment photo (Universal Lab Knowledge) |
| **Safety & Reliability** | Two-stage hardcoded `PRE_AI` & `POST_AI` **Safety Gate** locks electrical/fire hazards red before any AI call, plus **Gemini → Mistral → OpenRouter → Offline Reference** failover and persistent tab mounting (zero reloads mid-generation). | Trigger `LAB3-CRO-07` (`exposed wire`) → red lockout pinned to queue index `0` |
| **UI / UX Polish & Performance** | Password-free role login + Guest Demo, original 60fps GPU-animated **4-arm Lab Bot mascot**, vibrant floating elements, smooth scroll progress bar, client-side `960px` JPEG compression. | Toggle `4-Arm Lab Bot` ↔ `Lab Glassware`, scroll smoothly, switch tabs during image draw |
| **Business Impact & Scalability** | Cuts downtime, prevents duplicate technician dispatch, lowers accidental instrument burnouts, exports real Excel `.xlsx` attendance sheets, runs at **$0 GPU / free-tier cloud cost**, and scales cleanly to any university building. | Show duplicate ticket merge (`mergedReportsCount`) + `.xlsx` export + Priya Nair `0.80` score formula |

---

## 3. Business, Educational & Social Impact

### Institutional & Business Impact
- **Eliminates Redundant Dispatch Cost:** Duplicate ticket auto-merge prevents 10 students reporting one broken CRO from generating 10 work orders; technicians see combined evidence in **1 canonical ticket**.
- **Prevents Chronic Equipment Spend:** Fault Memory flags any instrument with `≥ 2` prior incidents (e.g. `LAB3-CRO-04` recurring BNC fault), shifting budget from repeat band-aid fixes to root-cause repair or replacement.
- **Zero-Cost Operational Sustainability:** Runs on CPU-trained TypeScript ML (`135 ms`), deterministic free embeddings, free Pollinations visual posters, and free-tier Upstash/Qdrant/Vercel hosting—no expensive GPU cluster or per-seat SaaS fee.
- **Audit-Ready Administration:** Instant one-click Microsoft Excel (`.xlsx`) attendance logs + timestamped repair notes satisfy university/NBA/NAAC lab compliance audits effortlessly.

### Student & Safety Impact
- **Zero Fear / Accessibility:** First-year or non-native English students can **speak**, **snap a photo**, or generate a **9:16 visual step poster** instead of memorizing dense PDF manuals.
- **Prevents Electrical & Chemical Accidents:** Deterministic Safety Gate catches `smoke`, `spark`, `shock`, `exposed wire`, `melted`, `fire`, and `short circuit` immediately; every tutoring card highlights key safety precautions and formulas.
- **Reduces E-Waste & Burnt Instruments:** Correct pre-check steps (e.g., never measuring voltage on an A/mA DMM jack, setting PSU current limit first, checking 1X/10X CRO probes) save costly lab hardware every semester.

---

## 4. Exact Pre-Loaded Real Corpus (No Re-Upload Needed!)

| Metric | Exact Verified Value |
| --- | --- |
| **Total Unique Indexed Chunks** | **340** (`322` uploaded PDF chunks + `18` curated base manual chunks) |
| **Duplicates Automatically Removed** | **80** exact SHA-256 duplicate chunks stripped cleanly |
| **Unique Uploaded University PDFs** | **8** (`LABORATORY_MANUAL.pdf`, `TBS1000B-User-Manual-077088601_2 _1_.pdf`, `EMI-lab.pdf`, `Electrical Measurements Lab Manual.pdf`, `Engineering-Physics-Experiments-Lab-Manual-1 _1_.pdf`, `283_EEM LAb manual-madhab.pdf`, `ChemistryLabSOP.pdf`, `Lab Safety _ Security.pdf`) |
| **Stemmed Vocabulary Size** | **4,105** tokens |
| **Vector Store Records** | **340** normalized vectors (`server/data/vector_store.json`) |
| **Local ML Training Speed** | **135 ms** on CPU (0 GPU, 0 API tokens) |
| **Department Classification Accuracy** | **4 / 4** sanity checks (ECE, Physics, Chemistry, Bio) |
| **Deployment Safety** | Statically ES-imported JSON — works on **Vercel read-only serverless** cold starts! |

---

## 5. Top 16 Judge Q&A (Ready-to-Speak Answers)

1. **"Why not just build a normal ChatGPT wrapper?"**  
   Because chatbots hallucinate page numbers, miss electrical hazards, and flood maintenance queues. In LABLOOP, AI handles language & vision understanding, while **deterministic code** enforces safety lockouts, PDF citations, SHA-256 deduplication, Fault Memory, duplicate ticket merging, and technician scoring.
2. **"What if a student uploads a photo of equipment NOT in your 8 PDFs?"**  
   Our upgraded Universal Lab Equipment Tutor inspects the image via Gemini Vision, identifies the instrument, and returns a structured card (**What It Is**, **Primary Use**, **Use Cases**, **Formulas**, **End-to-End SOP**, **Safety Tips**) honestly labeled `General Lab Knowledge`—never fabricating a fake PDF page number!
3. **"Did you have to re-upload your PDFs every time the server restarts?"**  
   No! All **322 deduplicated chunks** from the uploaded PDFs are permanently saved in `server/data/uploaded_sops.json`, statically imported into the backend bundle (so even Vercel serverless cold starts have them immediately), and indexed into `vector_store.json` + `sop_model_trained.json`.
4. **"How do you stop duplicate PDFs from skewing RAG scores?"**  
   Every chunk gets a normalized **SHA-256 content fingerprint** inside `server/ragRetriever.ts`. Uploading the same PDF twice skips duplicates automatically and reports `duplicatesSkipped`.
5. **"How do you fix mixed PDF uploads landing in the wrong lab?"**  
   `detectLabFromContent()` scores weighted domain keywords across Chemistry, Physics, Bio, and ECE/Instrumentation for every uploaded file/page—so batch-uploading all manuals at once automatically routes Chemistry to Chemistry Lab and Physics to Physics Lab!
6. **"Did you actually train a machine learning model?"**  
   Yes! `server/mlSopModel.ts` trains a pure-TypeScript **BM25 + TF-IDF Cosine + Multinomial Naive Bayes** model in **135 ms** across **340 chunks & 4,105 tokens**, saving `server/data/sop_model_trained.json` and rebuilding all **340 vectors**.
7. **"How does your Vector DB work for free?"**  
   `server/qdrantRag.ts` uses zero-cost normalized deterministic dense + sparse term-frequency embeddings (auto-adapting to **256** or **1536 HYBRID** dimensions). It connects to **Upstash Vector** or **Qdrant Cloud Free Tier**, with a permanent local vector mirror fallback.
8. **"How do you prevent dangerous electrical repair advice?"**  
   Two-stage deterministic `Safety Gate` (`server/safetyGate.ts`) runs **before and after** every AI call. Whole-word hazard detection locks the screen red, blocks self-checks, and pins `URGENT / ESCALATED_HAZARD` at technician queue index `0`.
9. **"What happens if venue Wi-Fi or Gemini fails on stage?"**  
   Strict fast timeouts (**Gemini 7.5s → Mistral 6s → OpenRouter 6s → built-in offline scientific reference + local ML RAG**). Even completely offline, formulas, SOP steps, safety tips, and welcome voice continue working!
10. **"Why doesn't the page reload or cancel my image when I switch tabs?"**  
    `src/App.tsx` and `src/pages/StudentView.tsx` keep workspaces mounted via CSS `hidden` toggles instead of unmounting them—preserving active requests, photos, and chat history seamlessly.
11. **"How do you decide which technician gets the repair ticket?"**  
    Transparent formula displayed right on the card: `Score = (0.50 × skillMatch) + (0.30 × availability) − (0.20 × activeWorkload)`.
12. **"What happens when 15 students report the same broken oscilloscope?"**  
    Open non-hazard tickets on the same `assetId` auto-merge (`mergedReportsCount++`) with appended evidence—keeping the queue clean while proving urgency.
13. **"How do you handle the copyright of your animated mascot?"**  
    Our **4-Arm Lab Bot** (`src/components/LabScientistBot.tsx`) is 100% original Team Fullstack Shinobi vector artwork rendered with GPU-composited 60fps transforms—zero copyrighted characters or trademarks.
14. **"Why is your image generation affordable for a college?"**  
    Enforces a strict **server-side 5/day per-student quota** tied to Attendance check-in, and chains free models first (**Pollinations Turbo/Flux** → Hugging Face → Cloudflare → Gemini → offline SVG).
15. **"Are API keys safe on GitHub and Vercel?"**  
    Yes. Zero keys are hardcoded anywhere in the repo, `.env*` is gitignored, and all private keys run strictly in server-side `process.env`.
16. **"What is your roadmap to scale across a whole university?"**  
    Swap the in-memory session/ticket adapter (`server/store.ts`) to Firestore or PostgreSQL, add campus-building SSO, and upload each department's PDF manuals once through `/admin`.

---

## 6. Winning 3-Minute Demo Flow

1. **Welcome (`/`)**: Show the vibrant role login card, scroll progress bar, and toggle **4-Arm Lab Bot** ↔ **Lab Glassware**.
2. **Instrument Helper Bot (`/student`)**: Ask `"How to use Vernier Spectrometer?"` (or upload a lab photo) → point out **What It Is, Primary Use, Use Cases, Formulas, End-to-End SOP, Safety Tips, and Grounded PDF citation**. Trigger **Draw 9:16 step image** and switch tabs to prove zero reset!
3. **3-Panel Live View**: Trigger `LAB3-CRO-04` (Fault Memory + SVG tree + duplicate merge), then `LAB3-CRO-07` (**exposed wire** → red hazard lockout pinned to index `0`).
4. **Technician (`/technician`)**: Show Priya Nair's exact score breakdown, click **In Progress**, dictate a voice note, mark **Resolved**, watch Student update live.
5. **Lab In-Charge (`/admin`)**: Show the live **340-chunk / 4,105-token / 340-vector** engine and one-click `.xlsx` Excel attendance export.

---

*Built end-to-end by **Team Fullstack Shinobi** — Soumoditya Das & Rajashri Chowdhury.*
