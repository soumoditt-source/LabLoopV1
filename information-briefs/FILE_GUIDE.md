# LABLOOP v2.0.0 — Complete Folder & File Guide

Every responsibility sits in its own dedicated top-level folder so any developer or judge can inspect the project immediately:

| Top-Level Folder | Contains |
| --- | --- |
| **`frontend/`** | React 19 UI, pages, reusable 60fps components, voice hooks & Tailwind CSS v4 styles |
| **`backend/`** | Express API routes, deterministic Safety Gate, technician routing, AI failover & tests |
| **`ml-model/`** | Local pure-TypeScript ML engine, offline trainer, compiled model JSON & Vector RAG client |
| **`data/`** | Permanently bundled 340-chunk SOP PDF corpus, cosine vector store & demo seed data |
| **`assets/`** | Static laboratory fault photos & media assets |
| **`information-briefs/`** | 12-slide PPT deck, judge Q&A brief, 3-minute speech, dev log & API checklist |
| **`api/`** | Vercel serverless entry (`api/index.ts`) forwarding `/api/*` → Express |
| **`.github/`** | GitHub Actions CI/CD workflow (`.github/workflows/ci.yml`) |

Each folder includes its own `README.md` describing every file inside it. Root holds only `README.md`, `server.ts`, `index.html`, `package.json`, `vite.config.ts`, `vercel.json`, `tsconfig.json`, `.env.example`, `.gitignore`, and `.gitattributes`.
