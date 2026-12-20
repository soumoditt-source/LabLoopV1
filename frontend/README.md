# `frontend/` — React 19 User Interface

Everything visible in the browser lives in this folder.

## What's Inside
- **`App.tsx`** — Persistent workspace shell (zero reload/reset across tab switches), sticky nav, active profile badge & 60fps scroll progress bar.
- **`main.tsx`** — React root mount entry point loaded by `index.html`.
- **`index.css`** — Tailwind CSS v4 import, smooth scrolling & slim scrollbar styling.
- **`types.ts`** — Shared TypeScript interfaces matching the backend REST API.
- **`pages/`** — Five main views:
  - `WelcomePage.tsx` (Quick role login, Guest Demo, floating orbs, 4-Arm Lab Bot switcher & offline voice brief)
  - `StudentView.tsx` (Attendance, Universal Equipment Helper Bot, Lab Fault Help)
  - `AdminView.tsx` (Session control, `.xlsx` export & batch 13+ PDF RAG uploader)
  - `TechnicianView.tsx` (`URGENT`-pinned queue, score breakdown, voice notes)
  - `QrCodesPage.tsx` (Printable bench QR stickers & test fault photos)
- **`components/`** — Reusable UI building blocks (`LabScientistBot`, `LabGlassScene`, `LabLoopLogo`, `ScrollProgressBar`, `InstrumentHelperChat`, `FaultChatIntake`, `DecisionTreeSvg`, `SafetyHazardLock`, `AttendancePanel`, `CameraCaptureModal`, `QrAssetSelector`, `ResilienceFooter`).
- **`lib/`** — Typed API client (`api.ts`) and browser voice hooks (`useVoiceInput.ts`, `useWelcomeVoice.ts`).
- **`data/`** — Sample QR asset metadata & test photo references (`demoSamples.ts`).
