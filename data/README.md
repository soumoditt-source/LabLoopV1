# `data/` — Bundled SOP Corpus, Vector Store & Seed Data

All permanently saved real university lab manual chunks, pre-computed cosine vectors, and demo seed records live here. Because these JSON files are statically imported, **Vercel serverless deployments have all 340 chunks ready on cold start with zero re-uploading**.

## What's Inside
- **`uploaded_sops.json`** — **322 deduplicated chunks** extracted from **8 unique uploaded university PDFs** (`0` duplicates).
- **`manuals.json`** — **18 curated base SOP chunks** (including 5 honest `pending_manual_upload` stubs with zero fabricated page numbers).
- **`vector_store.json`** — **340 normalized cosine vector records** matching `uploaded_sops.json` + `manuals.json`.
- **`manualCache.json`** — Cached manual integrity audit metadata.
- **`seedData.ts`** — Demo lab instruments, technician roster & historical repair logs.
