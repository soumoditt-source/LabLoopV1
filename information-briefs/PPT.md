# LABLOOP v2 — Final 12-Slide Presentation Deck (`PPT.md`)

> **Event:** Hack Sangram (Kernel 1.0, 2026) · Jadavpur University  
> **Track / Problem Statement:** Problem Statement 4 — *Death to Dashboards*  
> **Team Fullstack Shinobi:**  
> - **Soumoditya Das** (Team Leader — Backend, Safety Gate, ML/RAG, Routing, Testing)  
> - **Rajashri Chowdhury** (Ideator, Helper, Speaker, Presentation Lead & Helping Developer)  
>  
> *Copy each slide directly into PowerPoint, Google Slides, or Canva. Suggested palette: Clean white/slate canvas with **Teal `#0F766E`**, **Cyan `#06B6D4`**, **Indigo `#4F46E5`**, and **Amber `#F59E0B`** accents.*

---

## Slide 1 — Title Slide
- **Title:** **LABLOOP v2**
- **Subtitle:** Zero-Form Multimodal University Laboratory Assistant
- **Tagline:** *Snap it. Speak it. Learn it. Fix it.*
- **Event Strip:** Hack Sangram (Kernel 1.0, 2026) · Jadavpur University · Problem Statement 4: *Death to Dashboards*
- **Team:** **Team Fullstack Shinobi** — Soumoditya Das (Team Leader) & Rajashri Chowdhury
- **Visual Layout:** Dark-slate to crisp-white split card; place a screenshot of the Welcome page showing the animated **4-Arm Lab Bot** and **LABLOOP** flask-waveform logo on the right.
- **Speaker Notes (Rajashri, 10s):** Introduce Team Fullstack Shinobi and the mission: killing clunky lab complaint forms and passive dashboards with a live multimodal loop.

---

## Slide 2 — The Problem: Why Labs Stall Today
- **Headline:** Practical Exams Don't Wait for Dropdown Forms
- **3 Core Pain Points (3-Column Icon Cards):**
  1. **Students Are Stuck:** Unfamiliar oscilloscopes, spectrometers, or titration rigs force students to flip through 100+ page PDFs or wait in line for one TA.
  2. **Broken Forms & Ticket Spam:** Logging a fault requires 5+ dropdown fields; 10 students report the exact same broken bench separately with zero feedback.
  3. **Unsafe & Slow Repairs:** Generic chatbots can hallucinate dangerous electrical steps or fake page numbers, while technicians repeat basic knob checks.
- **Bottom Callout Stat Strip:** `Forms = Friction` · `Generic AI = Unsafe` · `Static Dashboards = Blind Spots`
- **Visual Layout:** Clean 3-column red/amber icon grid showing Student → Form Maze → Frustrated Technician.
- **Speaker Notes (Rajashri, 20s):** Open with the relatable Jadavpur University practical-exam scenario: a flatlined oscilloscope 15 minutes into an exam.

---

## Slide 3 — Our Solution: *Death to Dashboards*
- **Headline:** One Real-Time Closed Loop — Zero Forms Required
- **Core Concept (4-Step Horizontal Flow):**
  1. **Show / Speak:** Quick role login (no password wall), QR scan, photo snap, or voice command.
  2. **Learn Instantly:** Structured Universal Equipment Card (*What It Is, Use Cases, Formulas, SOP, Safety*).
  3. **Diagnose Safely:** Hardcoded `PRE_AI` & `POST_AI` Safety Gate + 2 clarifying chips + SVG decision tree.
  4. **Sync Live:** Duplicate merge + explainable technician dispatch synced to all 3 roles via SSE.
- **Visual Layout:** Horizontal arrow flow across Teal → Cyan → Indigo → Amber badges + crisp UI mockup.
- **Speaker Notes (Rajashri, 20s):** Highlight how LABLOOP replaces static portals with one live loop connecting **Student**, **Lab In-Charge**, and **Technician** simultaneously.

---

## Slide 4 — 3D-Layered Technical Architecture
- **Headline:** Layered Engineering Built for Safety, Speed & Scale
- **Diagram (4 Stacked 3D-Style Cards):**
  - **Layer 1 — Zero-Form Client (React 19, Vite 8, Tailwind v4, Framer Motion):** Persistent CSS mounting (zero reload across tab switches), 60fps scroll bar, 4-Arm Lab Bot, `960px` JPEG photo compression, offline Web Speech I/O.
  - **Layer 2 — Express API & Vercel Serverless (`api/index.ts`):** REST JSON, multipart PDF upload (`×25`), genuine `.xlsx` Excel export, live SSE (`/api/stream`).
  - **Layer 3 — Deterministic Core + Resilient AI Failover:** Safety Gate, Fault Memory, Duplicate Merge, Explainable Routing Formula, Zod validation + **Gemini (7.5s) → Mistral (6s) → OpenRouter (6s) → Offline Reference**.
  - **Layer 4 — Bundled Corpus + Local ML + Adaptive Vector RAG:** `340` unique chunks (`4,105` tokens), pure-TS BM25 + TF-IDF + Naive Bayes (`135 ms`), Upstash Vector (`1536d HYBRID`) / Qdrant Cloud / local vector mirror.
- **Visual Layout:** Isometric stacked 4-layer diagram matching `README.md`.
- **Speaker Notes (Soumoditya, 25s):** Emphasize clear separation: AI handles vision/language, **deterministic TypeScript** enforces safety, citations, deduplication, and dispatch math.

---

## Slide 5 — Real Data & Permanently Bundled 340-Chunk RAG
- **Headline:** Real University Lab Manuals — Zero Re-Upload Required
- **Key Metrics Strip (Big Bold Numbers):**
  - **`340`** Unique Indexed Chunks (`322` uploaded PDFs + `18` curated base entries)
  - **`80`** Exact Duplicates Removed via SHA-256 Content Fingerprinting
  - **`4,105`** Stemmed Vocabulary Tokens (`135 ms` CPU training time)
  - **`340`** Normalized Cosine Vectors Bundled for Vercel Cold Starts
- **Source Manuals Included:**
  - Tektronix TBS1000B CRO User Manual (`64`) · B.M.S. Chemistry Manual (`70`) · EMI Lab (`50`) · MRCET EM Lab (`49`) · RTU Physics Manual (`43`) · CET BPUT EEM Lab (`33`) · CBSE Chemistry SOP (`10`) · Lab Safety Guide (`3`) · Curated Bio/PSU/DMM Stubs (`18`)
- **Live Upload Ready:** `/admin` drag-and-drop accepts **up to 25 PDFs per batch** with automatic lab classification & duplicate skipping.
- **Visual Layout:** Horizontal bar chart of chunk counts per lab/PDF + screenshot of `/admin` Vector RAG card.
- **Speaker Notes (Soumoditya, 25s):** Stress that our real uploaded PDFs are permanently bundled inside the app—and new PDFs uploaded live auto-deduplicate and sync to Upstash/Qdrant instantly.

---

## Slide 6 — Universal Multimodal Equipment Tutor
- **Headline:** Ask About *Any* Lab Equipment — Photo, Voice, or Text
- **Structured Output Card (6 Color-Coded Zones):**
  - **Identified Instrument** + **Honest Grounding Badge** (`Grounded in Lab PDF` · `PDF + Lab Knowledge` · `General Lab Knowledge`)
  - **What Is It?** & **Primary Use** (working principle & core bench purpose)
  - **Key Lab Use Cases** (3–5 practical B.Tech / B.Sc. experiments)
  - **Key Formulas & Equations** (e.g., `µ = sin((A+Dm)/2)/sin(A/2)`, `RCF = 1.118×10⁻⁵×r×RPM²`, `N₁V₁ = N₂V₂`)
  - **End-to-End Operating SOP** (5–8 imperative steps from pre-check to shutdown)
  - **Safety Precautions & Self-Check** + 1-click **Draw 9:16 Step Image**
- **Honesty Guarantee:** Never fabricates PDF page numbers when equipment lies outside uploaded PDFs.
- **Visual Layout:** Side-by-side mockup showing a student photo upload on the left and the rich structured guide card on the right.
- **Speaker Notes (Rajashri, 20s):** Highlight how this goes far beyond a static FAQ—upload a photo of *any* apparatus and get instant formulas, SOPs, and safety guidance.

---

## Slide 7 — Deterministic Engineering (Why It's Not an AI Wrapper)
- **Headline:** Safety, Memory & Dispatch Run on Hardcoded Math — Not Prompts
- **4 Engineering Pillars (2×2 Grid):**
  1. **PRE_AI & POST_AI Safety Gate:** Whole-word hazard scan (`smoke`, `spark`, `shock`, `exposed wire`, `melted`, `fire`, `short circuit`) locks UI red *before* any AI call and pins `URGENT` at queue index `0`.
  2. **Fault Memory (`≥ 2` Incidents):** Flags repeat failing hardware (e.g. `LAB3-CRO-04` recurring CH1 BNC fault) so technicians fix root causes instead of resetting knobs.
  3. **Duplicate Ticket Auto-Merge:** 10 students reporting one broken CRO merge into **1 canonical ticket** (`mergedReportsCount++`), stopping queue spam.
  4. **Explainable Technician Matcher:** Transparent equation shown on every card:  
     `Score = (0.50 × skillMatch) + (0.30 × availability) − (0.20 × activeWorkload)`
- **Visual Layout:** 2×2 clean cards with red hazard lock icon, orange alert icon, merge arrow icon, and formula card.
- **Speaker Notes (Soumoditya, 25s):** Point directly to Priya Nair's `0.80` score math and the `LAB3-CRO-07` exposed-wire red lockout demo.

---

## Slide 8 — Visual SOP Posters & 60fps UX Innovation
- **Headline:** Visual Learning at Zero GPU Cost & Silky 60fps Polish
- **Key Highlights (Two-Column Split):**
  - **Left — 6/9-Panel Illustrated SOP Posters:**
    - `9:16` mobile or `16:9` landscape visual guides tailored to the exact instrument name
    - Strict server-side **5/day per-student quota** tied to Attendance
    - Free-first chain: **Pollinations Turbo → Flux** *(zero key)* → HF → Cloudflare → Gemini → offline SVG
    - Keeps generating in the background even when switching tabs!
  - **Right — Vibrant 60fps Front-End:**
    - Original **4-Arm Animated Lab Bot** mascot (100% custom Team Fullstack Shinobi vector art, zero copyright issues)
    - GPU-composited scroll progress bar (`scaleX`), floating ambient orbs, smooth hover-lift cards
    - Zero-reload persistent React shell across all workspaces
- **Visual Layout:** 9:16 illustrated poster sample on the left + Welcome page 4-Arm Lab Bot screenshot on the right.
- **Speaker Notes (Rajashri, 15s):** Note how visual posters help first-year and non-native English students understand setup fast without reading dense manuals.

---

## Slide 9 — Resilience, Security & Tech Stack Economics
- **Headline:** Built to Survive Bad Wi-Fi — and Run on $0/Month Free Tiers
- **Failover Waterfall Diagram:**
  - `Gemini Vision (7.5s)` → `Mistral Small (6s)` → `OpenRouter Gemma-3 Free (6s)` → `Built-in Offline Reference + Local 340-Chunk RAG`
- **Zero-Cost Highlights:**
  - CPU-trained TypeScript ML (`135 ms`, **0 GPU cost**)
  - Deterministic embeddings (auto-fits `256d` / `1536d HYBRID`, **0 embedding API fee**)
  - Free-tier Vercel Serverless + Upstash Vector / Qdrant Cloud
  - Server-side `process.env` secrets only; `.env*` gitignored; `0` hardcoded keys
- **Visual Layout:** Waterfall arrow diagram + green `$0 GPU / Free-Tier Ready` badge + compact tech logo strip.
- **Speaker Notes (Soumoditya, 15s):** Reassure judges that even if venue Wi-Fi cuts out mid-pitch, LABLOOP keeps answering formulas, SOPs, voice briefings, and safety lockouts smoothly.

---

## Slide 10 — Live Demo Walkthrough (3-Panel Live View)
- **Headline:** Watch All 3 Roles Sync Instantly Over Server-Sent Events
- **Live Demo Script (4 Steps):**
  1. **Welcome (`/`):** Role login → 4-Arm Lab Bot toggle → live `340` chunk counter
  2. **Helper Bot (`/student`):** Ask Vernier Spectrometer / upload photo → structured card + formulas + citation → draw `9:16` poster & switch tabs (zero reset!)
  3. **Fault Triage (3-Panel Live View):** Trigger `LAB3-CRO-04` (Fault Memory + SVG tree + duplicate merge) → trigger `LAB3-CRO-07` (`exposed wire` red lockout at index `0`)
  4. **Close the Loop (`/technician` & `/admin`):** Click *In Progress → Resolved* (voice note) → live Student update + one-click `.xlsx` Excel export
- **Visual Layout:** Full-width annotated screenshot of the **3-Panel Live View** (Student | Lab In-Charge | Technician).
- **Speaker Notes (Both, live demo ~60–90s):** Drive cleanly; pause 1 second on each live SSE update so judges see zero page reloads.

---

## Slide 11 — Business, Social & Educational Impact + Roadmap
- **Headline:** Measurable Value for Every University Department
- **3 Impact Columns:**
  - **Institutional / Business Impact:** Eliminates duplicate technician dispatches, shifts budget from band-aid fixes to chronic-fault replacement (`Fault Memory`), provides instant NAAC/NBA `.xlsx` audit logs, runs at minimal cost.
  - **Student & Safety Impact:** Voice + visual 9:16 posters break language barriers; hardcoded Safety Gate prevents electrical/chemical accidents before AI responds; clear pre-checks cut burnt-equipment e-waste.
  - **Scalability Roadmap:** Drop-in PostgreSQL / Firestore persistence (`store.ts` adapter), campus SSO, multi-building technician routing, QR sticker rollouts across ECE, Physics, Chemistry & Bio blocks.
- **Visual Layout:** Clean 3-column impact card grid + simple 3-phase horizontal roadmap arrow (`Hackathon MVP → Dept Pilot → Campus Rollout`).
- **Speaker Notes (Rajashri, 20s):** Tie impact back to real Indian universities like Jadavpur University—practical safety, faster labs, lower repair spend, zero expensive SaaS lock-in.

---

## Slide 12 — Winning Close & Judge Q&A Backup
- **Headline:** *LABLOOP — Snap it. Speak it. Learn it. Fix it.*
- **Verification Proof Strip (3× Tested):**
  - `7 / 7` Automated Deterministic & ML Smoke Tests Passed
  - `340` Clean Chunks · `0` Duplicates · `4,105` Tokens · `135 ms` Training
  - `0` Leaked Secrets · Strict `tsc --noEmit` + Vite Production Build Passed
  - Vercel Serverless Ready (`vercel.json` + `api/index.ts`)
- **Team & Repo Links:**
  - **Team Fullstack Shinobi** — Soumoditya Das (Team Leader) & Rajashri Chowdhury
  - Live URL: `[Insert Your Vercel URL]` · GitHub: `[Insert Your GitHub Repo URL]`
- **Quick Q&A Backup Notes (on slide footer or appendix):**
  - *Hallucination prevention?* Honest grounding badges + `manuals.json` verification + `PRE/POST` Safety Gate.
  - *Why not ChatGPT?* No safety lockouts, no duplicate merge, no Fault Memory, no explainable technician score, no live SSE lab sync.
  - *Scaling PDFs?* `unpdf` batch uploader handles up to 25 PDFs at once with SHA-256 deduplication and adaptive Upstash/Qdrant vector sync.
- **Speaker Notes (Both, 10s):** End strong together and invite judge questions confidently!
