# LABLOOP v2 — Winning 3-Minute Stage Presentation Speech

> **Event:** Hack Sangram (Kernel 1.0, 2026) · Jadavpur University · **Problem Statement 4: Death to Dashboards**  
> **Team Fullstack Shinobi:** **Soumoditya Das** (Team Leader — Backend, Safety, ML/RAG, Routing) · **Rajashri Chowdhury** (Ideator, Helper, Speaker, Presentation Lead & Helping Developer)  
> **Target Time:** **3:00 minutes** (+ Judge Q&A)

---

## 30-Second Pre-Stage Checklist
- Open LABLOOP and click **Demo Reset** once so `LAB3-CRO-04` starts cleanly with 2 prior incidents.
- Keep one test photo ready (e.g., `cro_no_waveform` or any real lab instrument image on desktop/phone).
- Keep laptop volume ready briefly if demonstrating the offline welcome voice, then mute while speaking.

---

## [0:00 – 0:30] The Hook & Vision — **Rajashri Chowdhury**
> *"Good afternoon, judges! Picture a practical exam right here at Jadavpur University. Your oscilloscope flatlines, or you're handed a spectrometer you've never touched. Today, you fight a 5-dropdown maintenance portal—or flip through a 120-page PDF while the clock ticks down.*
>
> *We're **Team Fullstack Shinobi**, and we built **LABLOOP** for **Death to Dashboards**: zero forms, zero clutter, one real-time closed loop from learning any instrument to getting broken hardware fixed."*

**[Demo Action]:** Show **`/`** — highlight the password-free role login card, smooth 60fps scroll bar, original **4-Arm Lab Bot**, and real live backend counters (**340 indexed chunks**).

---

## [0:30 – 1:15] Universal Equipment Tutor & Live 3-Panel Sync — **Rajashri Chowdhury**
> *"First, let's help a student instantly. Inside **Instrument Helper Bot**, you can type, speak, or snap a photo of **any** lab instrument—even one not inside our manuals.*
>
> *Watch what comes back: not a wall of text, but a structured bench card—**What It Is**, **Primary Use**, **Key Lab Use Cases**, **Formulas**, **End-to-End Operating SOP**, **Safety Precautions**, and an **honest grounding badge** citing the exact uploaded PDF page—or honestly marking General Lab Knowledge so page numbers are never hallucinated. With one click, students can even draw a **6-to-9 panel visual guide** on a strict 5-per-day quota, and switching tabs mid-generation never reloads or cancels the image."*

**[Demo Action]:** Ask a spectrometer or CRO question (or upload a photo) → point to the structured **Formulas + SOP + PDF citation** card → briefly show **3-Panel Live View**.

---

## [1:15 – 2:00] Real Engineering, Bundled 340-Chunk RAG & Non-LLM Math — **Soumoditya Das**
> *"Judges rightly reject thin AI wrappers—so every critical decision in LABLOOP runs in **deterministic backend code**, not an LLM prompt.*
>
> *We already ingested, deduplicated with SHA-256, auto-classified by lab, and **permanently bundled 322 chunks from 8 real university PDFs** plus 18 curated base entries—**340 unique chunks, 4,105 stemmed tokens, 340 vectors**, trained on CPU in just **135 milliseconds** with zero GPU cost, and ready to sync with **Upstash Vector** or **Qdrant Cloud** when new PDFs are dropped in `/admin`.*
>
> *Look at fault triage too: our **Fault Memory** flags `LAB3-CRO-04` for repeat CH1 BNC failures, **Duplicate Merge** collapses 10 students' reports into **one** canonical ticket, and our **Technician Matcher** scores **Priya Nair** transparently: `0.50 × skill + 0.30 × availability − 0.20 × workload`."*

**[Demo Action]:** Show `/admin` live corpus metrics & `.xlsx` export → trigger `LAB3-CRO-04` duplicate merge → show exact score breakdown on Technician card.

---

## [2:00 – 2:40] Safety Lockout, Impact & Closed Loop — **Both**
- **Soumoditya:** *"Now, safety—our #1 promise. When a student types or snaps an **exposed wire**, spark, smoke, or burning smell, our hardcoded **PRE-AI and POST-AI Safety Gate** locks the UI emergency red **before** any AI call runs, skips self-checks, and pins `URGENT / ESCALATED_HAZARD` straight to queue index `0`."*
  - **[Demo Action]:** Trigger `LAB3-CRO-07` (`exposed wire`) → point to red lockout & index-0 pin.
- **Rajashri:** *"On the business and campus side, LABLOOP cuts downtime, stops duplicate dispatch, prevents costly burnt equipment, gives Excel audit sheets in one click, and helps shy or first-year students learn safely by voice and visuals—all on a **zero-GPU, free-tier deployable stack**."*
  - **[Demo Action]:** Click **In Progress → Resolved** on Technician panel; watch Student view update instantaneously!

---

## [2:40 – 3:00] Resilience & Winning Close — **Soumoditya Das**
> *"Even if venue Wi-Fi drops right now, LABLOOP degrades cleanly from Gemini to Mistral, OpenRouter, our built-in offline scientific reference, and local ML RAG—zero crashes, zero blank screens.*
>
> *Snap it. Speak it. Learn it. Fix it. We're Team Fullstack Shinobi—thank you, judges!"*

---

*Tip for Q&A: Keep `INFORMATION_BRIEF.md` open beside you for all 16 crisp, exact technical answers.*
