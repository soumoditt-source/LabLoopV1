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
- **Pre-Loaded 340-Chunk Real Lab Corpus:** **322 unique PDF chunks** extracted from **8 university lab manuals** + **18 curated base entries** (**4,105 stemmed tokens**, **340 cosine vectors**) are **permanently bundled inside `data/`**—ready immediately on local Node and Vercel Serverless cold starts with zero re-uploading.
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
        ║  • Permanently Bundled Data (`data/` — 0 re-upload needed!)        ║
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
   `QR + Photo + Symptom` → `PRE_AI` Safety Gate (red lockout → index `0` if hazard) → **Fault Memory** check (`≥ 2` prior incidents) → **2 clarifying chips** → **Zod-validated SVG tree** → Escalation (`duplicate merge` if non-hazard open ticket exists) → **Explainable Technician Match** → live **SSE / cross-tab sync** updates all 3 workspaces instantly.

---

## 3B. End-to-End Mind Map, RAG Pipeline & Complete Math Guide

> **Easy Memory Hook — `C → B → H → F → S`**  
> **C**lean (tokenize + stem) → **B**ayes (predict lab) → **H**ybrid (BM25 + Cosine + 256d Vector) → **F**usion (55% BM25 + 45% Cosine + Boosts) → **S**afety Gate & Top-4 chunks → AI

### 3B.1 Visual Closed-Loop Mind Map (Rendered on GitHub)

```mermaid
flowchart TD
    subgraph OFFLINE["OFFLINE / ADMIN CORPUS LOOP (ml-model/ragRetriever.ts)"]
        P1["📄 Up to 25 Lab PDFs<br/>(unpdf page extraction)"] --> P2["✂️ Chunking<br/>(~350 words, overlapping)"]
        P2 --> P3["🔐 SHA-256 Deduplication<br/>(0 duplicate chunks)"]
        P3 --> P4["🏷️ Auto Lab & Instrument Tagging<br/>(Chem / Bio / Phys / ECE)"]
        P4 --> P5["⚡ Train Local ML Engine (<20ms)<br/>340 chunks · 4,105 vocab tokens"]
        P4 --> P6["🧮 256-d Hash Vector Embed<br/>(Upstash / Qdrant / vector_store.json)"]
    end

    subgraph CHAT["LIVE CHATBOT → RAG → AI → SAFETY LOOP (backend/routes/helper.ts)"]
        U["🎓 Student Input<br/>(Text / Voice / 960px Photo)"] --> G1{"🛑 PRE_AI Safety Gate<br/>(10 exact hazard words)"}
        G1 -- "Hazard Found" --> LCK["🚨 HAZARD LOCKOUT<br/>Stop AI · Auto-Escalate"]
        G1 -- "Safe" --> CH{"⚡ 5-Min Text Cache?<br/>(max 60 entries)"}
        CH -- "Hit" --> OUT
        CH -- "Miss" --> T["1️⃣ Clean & Tokenize<br/>lowercase · stopwords · stem"]
        T --> NB["2️⃣ Multinomial Naive Bayes<br/>log(Prior) + Σ log(Laplace +1) → Softmax"]
        T --> BM["3️⃣ BM25 Keyword Score<br/>(Best Matching 25 · k1=1.5, b=0.75)"]
        T --> CO["4️⃣ TF-IDF + Cosine Similarity<br/>(unit vectors · dot product)"]
        P5 --> NB
        P5 --> BM
        P5 --> CO
        BM --> FU["5️⃣ Hybrid Fusion Score<br/>0.55×BM25_norm + 0.45×Cosine + Boosts"]
        CO --> FU
        FU --> TOP["6️⃣ Top-4 Grounded SOP Chunks<br/>+ Honest Citations & Page Refs"]
        TOP --> AI["7️⃣ AI Failover Chain<br/>Gemini (7.5s) → Mistral (6s) →<br/>OpenRouter (6s) → Offline Ref"]
        AI --> G2{"🛡️ POST_AI Safety Gate<br/>(re-scan AI answer & steps)"}
        G2 --> OUT["📋 Structured Equipment Card<br/>What · Use · Formulas · SOP · Safety"]
    end

    subgraph LOOP["CLOSED-LOOP FAULT & FEEDBACK CYCLE (backend/routes/tickets.ts)"]
        LCK --> TK["🎫 Fault Ticket Created<br/>(Duplicate auto-merge if non-hazard)"]
        OUT -- "Still Broken?" --> FM["🧠 Fault Memory Check<br/>(≥ 2 prior resolved incidents?)"]
        FM --> TK
        TK --> RT["📐 Explainable Tech Routing<br/>0.50×Skill + 0.30×Avail − 0.20×Load"]
        RT --> TECH["🔧 Technician Resolves & Adds Notes"]
        TECH --> SYNC["📡 Live SSE / Cross-Tab Sync<br/>Updates Student, Admin & Tech"]
        TECH -. "Resolved ticket feeds back" .-> FM
        P6 -. "Semantic /api/vector/search" .-> TOP
    end
```

### 3B.2 Boxed Step-by-Step Flow (Easy ASCII Loop View)

```text
  ┌────────────────────────────────────────────────────────────────────────────┐
  │                        PHASE A — KNOWLEDGE PREPARATION                     │
  │  [PDF Manuals (8 bundled + up to 25 live uploads)]                         │
  │        │                                                                   │
  │        ▼                                                                   │
  │  [Chunking] ──► Splits long manuals into 340 focused SOP chunks            │
  │        │         (so search finds the exact page, not a 50-page PDF)       │
  │        ▼                                                                   │
  │  [SHA-256 Dedup] ──► Fingerprints each chunk; drops exact duplicates       │
  │        │                                                                   │
  │        ▼                                                                   │
  │  [Dual Indexing] ──► (1) mlEngine.ts: vocab=4,105, DF, avgDocLen, Bayes    │
  │                      (2) qdrantRag.ts: 256-d normalized signed-hash vecs   │
  └──────────────────────────────────┬─────────────────────────────────────────┘
                                     │ (Always ready in RAM, <20ms train)
                                     ▼
  ┌────────────────────────────────────────────────────────────────────────────┐
  │                  PHASE B — LIVE CHATBOT QUESTION LOOP                      │
  │                                                                            │
  │  (1) STUDENT ASKS ──► Text, Voice, or 960px JPEG Photo                     │
  │         │                                                                  │
  │         ▼                                                                  │
  │  (2) PRE_AI SAFETY GATE (`backend/safetyGate.ts`)                          │
  │         ├── Found: smoke, burning, spark, shock, exposed wire, fire...?    │
  │         │      YES ──► STOP! Lock UI red + Dispatch Technician immediately │
  │         │      NO  ──► Continue                                            │
  │         ▼                                                                  │
  │  (3) 5-MIN TTL CACHE ──► Same text question within 5 min? Return instant!  │
  │         │ (cache miss or image attached)                                   │
  │         ▼                                                                  │
  │  (4) TOKENIZE & STEM (`ml-model/mlEngine.ts`)                              │
  │         "Calibrating the oscilloscope probes!" → ["calibrat","oscilloscop",│
  │         "probe"]  (lowercase, drop stopwords, strip -ing/-ed/-es/-s...)    │
  │         │                                                                  │
  │         ├──────────────────────────┬─────────────────────────┐             │
  │         ▼                          ▼                         ▼             │
  │  (5A) NAIVE BAYES           (5B) BM25 KEYWORD         (5C) TF-IDF COSINE   │
  │  Predicts Lab Dept          Exact rare words score    Measures topic angle │
  │  (Chem/Bio/Phys/ECE)        high; caps word spam      between question &   │
  │  + Softmax % confidence     & balances page length    chunk (0.0 to 1.0)   │
  │         │                          │                         │             │
  │         └──────────────────────────┴────────────┬────────────┘             │
  │                                                 ▼                          │
  │  (6) HYBRID FUSION SCORE                                                   │
  │      Total = (0.55 × BM25_norm) + (0.45 × Cosine) + Boosts                 │
  │      Boosts: +1.6 instrumentClass | +0.9 labFilter | +0.55 symptomKeyword  │
  │         │                                                                  │
  │         ▼                                                                  │
  │  (7) TOP 4 CHUNKS SELECTED ──► Exact PDF name, section & pageRef attached  │
  │         │                      (Honest flag if chunk is a pending stub!)   │
  │         ▼                                                                  │
  │  (8) AI FAILOVER CHAIN (`backend/routes/helper.ts`)                        │
  │      Gemini (7.5s, Vision+JSON) → Mistral (6s) → OpenRouter (6s)           │
  │      → Built-in Scientific Reference + RAG (always works offline!)         │
  │         │                                                                  │
  │         ▼                                                                  │
  │  (9) POST_AI SAFETY GATE ──► Re-scans AI output before student sees it!    │
  │         │                                                                  │
  │         ▼                                                                  │
  │ (10) STRUCTURED CARD ──► What It Is · Use · Formulas · SOP · Safety · Cite │
  └──────────────────────────────────┬─────────────────────────────────────────┘
                                     │ (If equipment is faulty or hazard)
                                     ▼
  ┌────────────────────────────────────────────────────────────────────────────┐
  │                 PHASE C — CLOSED-LOOP FAULT & MEMORY CYCLE                 │
  │                                                                            │
  │  [Fault Memory] Checks prior resolved tickets on same Asset ID             │
  │        └── ≥ 2 prior incidents? ──► Shows REPEAT FAULT alert!              │
  │        ▼                                                                   │
  │  [Ticket Dispatch & Auto-Merge] Non-hazard duplicate tickets merge into 1  │
  │        ▼                                                                   │
  │  [Explainable Technician Match] (`backend/technicianMatcher.ts`)           │
  │      Score = (0.50 × Skill) + (0.30 × Availability) − (0.20 × Workload)    │
  │        ▼                                                                   │
  │  [Technician Fixes & Closes Ticket] ──► SSE / Cross-Tab sync updates all 3 │
  │        │                                                                   │
  │        └────► Resolved ticket feeds BACK into Fault Memory ◄───────────────┘
  └────────────────────────────────────────────────────────────────────────────┘
```

### 3B.3 Every Term & Exact Math Formula Explained Simply

| # | Concept | File | Exact Formula in Code | Plain-English Meaning |
| --- | --- | --- | --- | --- |
| **1** | **Chunking & Dedup** | `ml-model/ragRetriever.ts` | `SHA-256(normalized text)` | Cuts big PDFs into small ~350-word bites so search finds exact steps, and drops identical repeats so scores stay fair. |
| **2** | **Tokenizing & Stemming** | `ml-model/mlEngine.ts` *(L42–65)* | Lowercase → remove `STOPWORDS` → strip `(ing\|tion\|ment\|ness\|able\|ible\|ally\|ers\|ies\|es\|ed\|s)` | Turns messy sentences into clean root keywords (words ≥ 2 chars). Example: *"measuring"* → *"measur"*. |
| **3** | **TF-IDF Weight** | `ml-model/mlEngine.ts` *(L144–148, 236–240)* | $\text{IDF}(t) = \ln\!\left(\frac{N+1}{\text{df}(t)+1}\right)+1$<br/>$w = (1 + \ln(\text{count})) \times \text{IDF}(t)$ | **Term Frequency × Inverse Document Frequency:** Words common in *this* chunk but rare across *all 340 chunks* get the biggest weight. |
| **4** | **Vector & Cosine Similarity** | `ml-model/mlEngine.ts` *(L149–153, 264–269)* | $\hat{v} = \frac{v}{\|v\|}$<br/>$\text{Cosine}(q, d) = \sum_{t} q_t \cdot d_t$ | Turns text into an arrow (unit vector) and measures how closely the question arrow points to the manual arrow (`0` = unrelated, `1` = identical). |
| **5** | **BM25 (Best Matching 25)** | `ml-model/mlEngine.ts` *(L247–261, 285)* | $k_1=1.5,\; b=0.75$<br/>$\text{IDF} = \ln\!\left(\frac{N-n+0.5}{n+0.5}+1\right)$<br/>$\sum \text{IDF}\cdot\frac{f(k_1+1)}{f + k_1\left(1-b+b\frac{\|d\|}{\text{avgdl}}\right)}$<br/>$\text{BM25}_{\text{norm}} = \min\!\left(\frac{\text{BM25}}{12},\,1\right)$ | Smart keyword scorer with 3 rules: **(1)** rare technical words score higher, **(2)** `k1=1.5` stops keyword spam (diminishing returns), **(3)** `b=0.75` keeps short and long pages fair. |
| **6** | **Hybrid Retrieval Fusion** | `ml-model/mlEngine.ts` *(L272–286)* | $\text{Score} = 0.55\,\text{BM25}_{\text{norm}} + 0.45\,\text{Cosine} + \text{Boost}$ | Combines **55% exact keyword power (BM25)** + **45% topic similarity (Cosine)** + exact boosts: **`+1.6`** instrument class, **`+0.9`** lab filter, **`+0.55`** per matched symptom keyword. Returns **Top 4** chunks. |
| **7** | **Multinomial Naive Bayes** | `ml-model/mlEngine.ts` *(L172–202)* | $\text{lp}(c) = \ln\!\left(\frac{N_c}{N}\right) + \sum_{w} \ln\!\left(\frac{\text{count}(w,c)+1}{\text{tokens}_c + V}\right)$ | Predicts which **Lab Department** fits the question. Uses **logs** (add instead of multiply tiny numbers) + **Laplace `+1` smoothing** (so unseen words never cause zero!). |
| **8** | **Softmax** | `ml-model/mlEngine.ts` *(L190–202)* | $P(c) = \frac{e^{\text{lp}(c) - \max(\text{lp})}}{\sum_j e^{\text{lp}(j) - \max(\text{lp})}}$ | Converts raw Naive Bayes log scores into clean probabilities that sum to `100%` (subtracting `max` prevents math overflow). |
| **9** | **256-d Hash Vector Embeddings** | `ml-model/qdrantRag.ts` *(L85–120)* | Unigrams (`1.0`) + Bigrams (`1.35`) → `SHA-256` → `bucket % 256`, `sign ∈ {+1, -1}` → L2 normalize | Zero-cost, zero-GPU semantic vectorization capturing word pairs (*"probe_comp"*). Syncs to **Upstash Vector** → **Qdrant Cloud** → local `vector_store.json`. |
| **10** | **PRE_AI / POST_AI Safety Gate** | `backend/safetyGate.ts` | Whole-word regex `\bkeyword\b` over 10 hazard terms | Deterministic lockout *before* and *after* AI runs. Never trusts an LLM with fire/shock hazards. |
| **11** | **Technician Routing** | `backend/technicianMatcher.ts` | $0.50\times\text{skill} + 0.30\times\text{avail} - 0.20\times\text{activeTickets}$ | Transparent, auditable dispatch formula ranking every technician with full per-factor math. |

> **🎤 One-Line Pitch Formula to Memorize:**  
> *"Clean the words → Naive Bayes picks the lab → BM25 catches exact machine words + Cosine catches topic angle → 55/45 Fusion picks the Top 4 manual pages → Safety Gates lock hazards → AI only explains what the page says."*

### 3B.4 Key Constants Snapshot (Straight from Code)
- **Corpus Size:** `340` indexed chunks (`322` unique PDF chunks + `18` curated base chunks) · **`4,105`** vocabulary tokens
- **BM25 Tuning:** `k1 = 1.5`, `b = 0.75`, normalized divisor `= 12`
- **Hybrid Weights:** `0.55` BM25 + `0.45` Cosine | Boosts: `+1.6` instrument class, `+0.9` lab filter, `+0.55` symptom keyword
- **Top-K Returned to AI:** `limit = 4` chunks (citations shown when score `≥ 0.12`, up to 3 citations; strong RAG match threshold `≥ 0.25`)
- **Vector Embedding Dim:** `256` default (auto-adapts for Upstash indexes `64–4096`), bigram weight `1.35`
- **Safety Gate Keywords (10):** `smoke`, `burning`, `burn`, `spark`, `sparks`, `shock`, `exposed wire`, `melted`, `fire`, `short circuit`
- **Fault Memory Threshold:** `≥ 2` prior resolved incidents on same Asset ID
- **Visual Poster Quota:** `5 / day` per student (strictly enforced server-side)
- **AI Timeouts:** Gemini `7.5s` → Mistral `6s` → OpenRouter `6s` → Offline Scientific Reference

### 3B.5 Exact Step-by-Step Math Walkthrough (Trace One Real Question)

Suppose a student asks: **`"Oscilloscope flatline check"`** across **$N = 340$ chunks** (**$V = 4{,}105$ vocab tokens**).

#### Step 1 — Clean, Tokenize & Stem (`mlEngine.ts` L42–65)
1. Lowercase & strip symbols: `"oscilloscope flatline check"`
2. Drop stopwords (`the, is, a, how, lab...`) & words `< 2` chars
3. Strip suffix `(ing|tion|ment|ness|able|ible|ally|ers|ies|es|ed|s)` (if length `> 3`):
   $$\text{tokens}(q) = [\text{"oscilloscop"},\; \text{"flatlin"},\; \text{"check"}]$$

#### Step 2 — Chunking & SHA-256 Deduplication (`ragRetriever.ts` L41–44)
$$\text{fingerprint}(c) = \text{SHA-256}\!\left(\text{lowercase}(\text{collapseSpaces}(c.\text{content}))\right)$$
If the fingerprint already exists in `seen`, the chunk is skipped so duplicate uploads never inflate word frequency or DF.

#### Step 3 — Corpus Statistics During `train()` (`mlEngine.ts` L82–136)
For each chunk $d_i$ with length $|d_i|$ tokens:
- **Term Frequency:** $\text{tf}(t, d_i) = \text{count of token } t \text{ in } d_i$
- **Document Frequency:** $\text{df}(t) = \text{number of chunks containing token } t$
- **Average Chunk Length:**
  $$\text{avgDocLen} = \frac{1}{N} \sum_{i=1}^{N} |d_i|$$

#### Step 4 — Multinomial Naive Bayes Lab Classifier (`mlEngine.ts` L172–202)
For each lab department $c$ (e.g., *Instrumentation & ECE Lab*, *Chemistry Lab*, *Physics Lab*, *Bio Lab*):

1. **Log Prior** (how common the lab is in the corpus):
   $$\text{prior}(c) = \ln\!\left(\frac{N_c}{N}\right)$$
2. **Log Likelihood with Laplace `+1` Smoothing** (prevents `log(0)` for unseen words):
   $$\text{logP}(c) = \ln\!\left(\frac{N_c}{N}\right) + \sum_{w \in q} \ln\!\left(\frac{\text{count}(w, c) + 1}{\text{totalTokens}_c + V}\right)$$
   *Example intuition:* `"oscilloscop"` appears many times in **ECE Lab**, rarely in **Chemistry Lab** → ECE gets a much less-negative `logP`.
3. **Numerically Stable Softmax** (turns log scores into percentages summing to `100%`):
   $$m = \max_j \text{logP}(j), \qquad P(c) = \frac{e^{\text{logP}(c) - m}}{\sum_j e^{\text{logP}(j) - m}}$$
   *Note:* `predictedInstrumentClass` is then taken from the top retrieval hit (`topHit.chunk.instrumentClass`).

#### Step 5 — TF-IDF Weighting & Unit Vector Normalization (`mlEngine.ts` L139–154, 228–245)
For both each chunk $d$ and the student query $q$:

1. **Inverse Document Frequency (rare words get higher weight):**
   $$\text{IDF}(t) = \ln\!\left(\frac{N + 1}{\text{df}(t) + 1}\right) + 1$$
2. **Sublinear TF-IDF Weight (log dampens repetition):**
   $$w(t) = \bigl(1 + \ln(\text{count}(t))\bigr) \times \text{IDF}(t)$$
3. **L2 Unit Normalization (vector length becomes `1.0`):**
   $$\|v\| = \sqrt{\sum_t w(t)^2}, \qquad \hat{w}(t) = \frac{w(t)}{\|v\|}$$

#### Step 6 — Cosine Similarity (`mlEngine.ts` L264–269)
Because both query vector $\hat{q}$ and chunk vector $\hat{d}$ are already L2-normalized ($\|\hat{q}\| = \|\hat{d}\| = 1$), the angle formula simplifies to a fast **dot product**:
$$\text{Cosine}(\hat{q}, \hat{d}) = \frac{\hat{q} \cdot \hat{d}}{\|\hat{q}\|\,\|\hat{d}\|} = \sum_{t \in q} \hat{q}_t \cdot \hat{d}_t \quad \in [0, 1]$$

#### Step 7 — BM25 (Best Matching 25) Keyword Score (`mlEngine.ts` L247–261, 285)
With $k_1 = 1.5$ (term saturation) and $b = 0.75$ (length normalization), for each query token $t$ present in chunk $d$ with count $f = \text{tf}(t, d)$ and doc frequency $n = \text{df}(t)$:

1. **BM25 IDF:**
   $$\text{IDF}_{\text{BM25}}(t) = \ln\!\left(\frac{N - n + 0.5}{n + 0.5} + 1\right)$$
2. **Length-Adjusted Saturation Score:**
   $$\text{BM25}(q, d) = \sum_{t \in q,\; f > 0} \text{IDF}_{\text{BM25}}(t) \cdot \frac{f \cdot (k_1 + 1)}{f + k_1 \left(1 - b + b \cdot \frac{|d|}{\text{avgDocLen}}\right)}$$
3. **Normalize to `[0, 1]`:**
   $$\text{BM25}_{\text{norm}} = \min\!\left(\frac{\text{BM25}(q, d)}{12},\; 1\right)$$

#### Step 8 — Hybrid Retrieval Fusion & Boosts (`mlEngine.ts` L272–286)
$$\text{Boost} = \underbrace{1.6}_{\text{if instrumentClass matches}} + \underbrace{0.9}_{\text{if labFilter matches}} + \underbrace{0.55 \times (\#\text{ matched symptomKeywords})}_{\text{exact phrase hit}}$$
$$\text{TotalScore}(q, d) = \text{round}_2\!\Bigl(0.55 \cdot \text{BM25}_{\text{norm}} + 0.45 \cdot \text{Cosine}(\hat{q}, \hat{d}) + \text{Boost}\Bigr)$$
All chunks are sorted descending and the **Top `4`** chunks go to the AI prompt.

#### Step 9 — 256-d Signed-Hash Vector Embedding (`qdrantRag.ts` L85–120)
Zero-cost deterministic semantic vector (works offline & syncs to Upstash/Qdrant):
1. Extract unigrams ($w = 1.0$) and adjacent bigrams `a_b` ($w = 1.35$).
2. For each feature $x$:
   $$h = \text{SHA-256}(x), \qquad \text{bucket} = \bigl((h_0 \ll 8) \mid h_1\bigr) \bmod 256, \qquad \text{sign} = \begin{cases}+1 & h_2 \text{ even}\\ -1 & h_2 \text{ odd}\end{cases}$$
   $$v[\text{bucket}] \mathrel{+}= \text{sign} \cdot w(x)$$
3. L2-normalize: $\hat{v} = v / \|v\|$.

#### Step 10 — Explainable Technician Routing (`technicianMatcher.ts` L52–56)
$$\text{TechScore} = \text{round}_2\!\Bigl(0.50 \cdot \text{skillMatch} + 0.30 \cdot \text{availability} - 0.20 \cdot \text{activeTickets}\Bigr)$$
- `skillMatch` $\in \{0.2,\; 0.6,\; 0.9,\; 1.0\}$ (set to `1.0` for safety/hazard skill match during hazard lockouts)
- `availability` $\in \{0, 1\}$ (`1` = free, `0` = busy)
- `activeTickets` = integer open ticket count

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
- `data/*.json` **is tracked** so all **340 chunks & vectors** deploy straight into Vercel automatically.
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

## 6. Clean, Exclusive Folder Structure

Every major area of LABLOOP sits in its own clearly named top-level folder with its own `README.md`:

```text
labloop/
├── README.md                     # Main overview, 3D architecture, tech stack & Vercel guide
├── frontend/                     # ALL React 19 UI code (pages, components, hooks, styles)
│   ├── README.md
│   ├── App.tsx · main.tsx · index.css · types.ts
│   ├── pages/                    # WelcomePage, StudentView, AdminView, TechnicianView, QrCodesPage
│   ├── components/               # LabScientistBot, ScrollProgressBar, InstrumentHelperChat, etc.
│   ├── lib/                      # Typed API client + browser voice hooks
│   └── data/                     # Sample QR tag metadata (demoSamples.ts)
├── backend/                      # ALL Express API routes, Safety Gate, routing & tests
│   ├── README.md
│   ├── routes/                   # admin.ts, assets.ts, helper.ts, tickets.ts, triage.ts
│   ├── schemas/                  # Shared Zod validation contracts (diagnosticSchema.ts)
│   ├── prompts/                  # AI system prompt templates
│   └── safetyGate.ts · technicianMatcher.ts · aiProvider.ts · visualGuide.ts · store.ts · testFlow.ts
├── ml-model/                     # ALL local ML & Vector RAG engine + compiled model artifact
│   ├── README.md
│   ├── mlEngine.ts               # Pure TS BM25 + TF-IDF Cosine + Multinomial Naive Bayes
│   ├── mlSopModel.ts             # Offline CLI trainer (~135 ms CPU)
│   ├── sop_model_trained.json    # Compiled artifact (4,105 vocab tokens, 340 chunks)
│   ├── qdrantRag.ts              # Adaptive Vector DB (Upstash HYBRID / Qdrant / Local)
│   └── ragRetriever.ts           # Static + disk loader, SHA-256 dedup, lab detector, Fault Memory
├── data/                         # ALL permanently bundled SOP manuals, vectors & seed data
│   ├── README.md
│   ├── uploaded_sops.json        # 322 unique PDF chunks (0 duplicates)
│   ├── manuals.json              # 18 curated base SOP chunks (5 honest stubs)
│   ├── vector_store.json         # 340 normalized cosine vector records
│   └── manualCache.json · seedData.ts
├── assets/                       # ALL static images & downloadable sample fault photos
│   ├── README.md
│   └── images/                   # CRO, PSU, Hazard Wire & DMM demo photos
├── information-briefs/           # ALL judge briefs, pitch deck, speech & developer maps
│   ├── README.md
│   ├── PPT.md                    # 12-slide Hack Sangram winning deck blueprint
│   ├── INFORMATION_BRIEF.md      # Scorecard mapping, impact & 16 judge Q&As
│   ├── PRESENTATION_SPEECH.md    # Timed 3-minute stage pitch script
│   ├── DEVELOPMENT_LOG.md        # Engineering milestones & scaling roadmap
│   ├── FILE_GUIDE.md             # Full file-by-file directory reference
│   └── API_KEYS_TEMPLATE.api     # Empty API key checklist
├── api/index.ts                  # Vercel serverless wrapper forwarding /api/* -> server.ts
├── .github/workflows/ci.yml      # GitHub Actions CI/CD verification pipeline
├── server.ts                     # Express API launcher
├── index.html                    # Vite HTML entry -> /frontend/main.tsx
├── vite.config.ts                # Vite 8 build config (copies assets/ -> dist/assets/)
├── vercel.json                   # Vercel config (bom1 region, 30s timeout, rewrites)
├── package.json                  # v2.0.0 scripts & dependencies
├── tsconfig.json                 # TypeScript config
└── .env.example                  # Clean empty env template (zero secrets)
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
npm run train:ml      # Rebuild ml-model/sop_model_trained.json + data/vector_store.json (~135 ms)
npm run test:flow     # Run 7/7 deterministic & ML smoke checks
npm run lint          # Strict TypeScript check (tsc --noEmit)
npm run build         # Production Vite build -> dist/
npm run verify        # Run lint + test:flow + build in one command
npm run dev           # Start Express API + Vite frontend on http://localhost:3000
```

---

## 9. Complete Documentation Suite

- [`information-briefs/PPT.md`](./information-briefs/PPT.md) — **12-slide final presentation deck** (layout, bullets, diagrams & speaker notes)
- [`information-briefs/PRESENTATION_SPEECH.md`](./information-briefs/PRESENTATION_SPEECH.md) — Timed 3-minute stage pitch script
- [`information-briefs/INFORMATION_BRIEF.md`](./information-briefs/INFORMATION_BRIEF.md) — Judging scorecard matrix, business/social impact & 16 judge Q&As
- [`information-briefs/FILE_GUIDE.md`](./information-briefs/FILE_GUIDE.md) — Complete developer directory guide
- [`.env.example`](./.env.example) — Exact empty `.env` structure ready for local & Vercel deployment
