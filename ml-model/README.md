# `ml-model/` — Local ML Engine, Vector RAG Adapter & Trained Model

All machine learning training, classification, hybrid retrieval, and vector database integration code lives here (zero GPU cost, zero Python required).

## What's Inside
- **`mlEngine.ts`** — Pure TypeScript **BM25 + TF-IDF Cosine + Multinomial Naive Bayes** retrieval & lab-department classifier.
- **`mlSopModel.ts`** — Offline CLI trainer (`npm run train:ml`). Compiles `sop_model_trained.json` and rebuilds `data/vector_store.json` in ~135 ms on CPU.
- **`sop_model_trained.json`** — Compiled zero-token ML artifact (`340` unique chunks, `4,105` stemmed vocabulary tokens, `4/4` lab sanity checks).
- **`qdrantRag.ts`** — Adaptive Vector DB client supporting **Upstash Vector REST** (auto-matches `256d` / `1536d HYBRID` indexes), **Qdrant Cloud Free Tier**, and a local cosine mirror.
- **`ragRetriever.ts`** — Loads bundled + disk SOP chunks, performs **SHA-256 deduplication**, auto-classifies lab departments & instruments, and runs **Fault Memory** (`≥ 2` prior incidents).
