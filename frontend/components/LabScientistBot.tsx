/**
 * @file src/components/LabScientistBot.tsx
 * @description Original 2D/3D-layered animated "Professor Loop" robotic-arm lab
 * scientist mascot created by Team Fullstack Shinobi. Features four smoothly
 * articulated mechanical lab arms holding a bubbling flask, oscilloscope probe,
 * magnifying glass, and wrench, surrounded by GPU-composited 3D-feel orbital
 * rings and colorful floating science shapes running cleanly at 60fps.
 * Author: Team Fullstack Shinobi
 */

import { motion } from "framer-motion";

export function LabScientistBot() {
  return (
    <div
      className="relative flex min-h-[340px] w-full items-center justify-center overflow-hidden rounded-2xl border border-teal-200/80 bg-gradient-to-br from-cyan-50/90 via-white to-indigo-50/80 p-4 shadow-sm"
      style={{ perspective: "900px" }}
    >
      {/* Soft colorful floating ambient orbs (GPU transform only) */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute -left-8 -top-8 h-36 w-36 rounded-full bg-gradient-to-br from-teal-300/40 to-cyan-200/20 blur-2xl"
        animate={{ x: [0, 18, 0], y: [0, 12, 0] }}
        transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-10 -right-8 h-40 w-40 rounded-full bg-gradient-to-tr from-indigo-300/35 to-amber-200/30 blur-2xl"
        animate={{ x: [0, -16, 0], y: [0, -14, 0] }}
        transition={{ duration: 8.5, repeat: Infinity, ease: "easeInOut" }}
      />

      {/* Floating 3D-feel badge chips */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute left-4 top-4 flex items-center gap-1.5 rounded-lg border border-teal-200 bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-teal-800 shadow-xs backdrop-blur-xs"
        animate={{ y: [0, -6, 0], rotate: [-1.5, 1.5, -1.5] }}
        transition={{ duration: 4.4, repeat: Infinity, ease: "easeInOut" }}
      >
        <span className="h-2 w-2 rounded-full bg-emerald-500" />
        Safety Gate Live
      </motion.div>

      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute right-4 top-5 flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-indigo-800 shadow-xs backdrop-blur-xs"
        animate={{ y: [0, 7, 0], rotate: [1.5, -1.5, 1.5] }}
        transition={{ duration: 5.1, repeat: Infinity, ease: "easeInOut" }}
      >
        <span className="h-2 w-2 rounded-full bg-indigo-500" />
        6–9 Step SOPs
      </motion.div>

      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-4 left-5 flex items-center gap-1.5 rounded-lg border border-amber-200 bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-amber-800 shadow-xs backdrop-blur-xs"
        animate={{ y: [0, -5, 0], rotate: [1, -1, 1] }}
        transition={{ duration: 4.8, repeat: Infinity, ease: "easeInOut" }}
      >
        <span className="h-2 w-2 rounded-full bg-amber-500" />
        Vector RAG Ready
      </motion.div>

      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-4 right-5 flex items-center gap-1.5 rounded-lg border border-cyan-200 bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-cyan-900 shadow-xs backdrop-blur-xs"
        animate={{ y: [0, 6, 0], rotate: [-1, 1.5, -1] }}
        transition={{ duration: 5.6, repeat: Infinity, ease: "easeInOut" }}
      >
        <span className="h-2 w-2 rounded-full bg-cyan-500" />
        60fps Live Sync
      </motion.div>

      {/* Tilted 3D orbital rings behind mascot */}
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute h-64 w-64 rounded-full border-2 border-dashed border-cyan-400/50"
        style={{ rotateX: 68, rotateZ: -18, willChange: "transform" }}
        animate={{ rotateZ: [-18, 342] }}
        transition={{ duration: 22, repeat: Infinity, ease: "linear" }}
      />
      <motion.div
        aria-hidden="true"
        className="pointer-events-none absolute h-56 w-56 rounded-full border border-indigo-400/45"
        style={{ rotateX: 64, rotateY: 22, rotateZ: 12, willChange: "transform" }}
        animate={{ rotateZ: [12, -348] }}
        transition={{ duration: 17, repeat: Infinity, ease: "linear" }}
      />

      {/* Original 4-Armed Animated Lab Scientist Character (2D/3D layered SVG) */}
      <motion.div
        className="relative z-10 w-full max-w-[350px]"
        animate={{ y: [0, -7, 0] }}
        transition={{ duration: 3.8, repeat: Infinity, ease: "easeInOut" }}
        style={{ willChange: "transform" }}
      >
        <svg
          viewBox="0 0 360 300"
          className="h-auto w-full drop-shadow-md"
          role="img"
          aria-label="Animated four-armed lab scientist mascot holding a flask, oscilloscope probe, magnifying lens, and wrench"
        >
          <defs>
            <linearGradient id="coatGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#ffffff" />
              <stop offset="100%" stopColor="#e2e8f0" />
            </linearGradient>
            <linearGradient id="armGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#334155" />
              <stop offset="50%" stopColor="#0f766e" />
              <stop offset="100%" stopColor="#0ea5e9" />
            </linearGradient>
            <linearGradient id="visorGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#06b6d4" />
              <stop offset="50%" stopColor="#14b8a6" />
              <stop offset="100%" stopColor="#6366f1" />
            </linearGradient>
            <linearGradient id="flaskLiquid" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#2dd4bf" />
              <stop offset="100%" stopColor="#0284c7" />
            </linearGradient>
          </defs>

          {/* Soft floor shadow */}
          <ellipse cx="180" cy="276" rx="74" ry="11" fill="#cbd5e1" opacity="0.55" />

          {/* TOP-LEFT ROBOTIC ARM (Bubbling Erlenmeyer Flask) */}
          <motion.g
            style={{ transformOrigin: "136px 175px" }}
            animate={{ rotate: [-5, 5, -5] }}
            transition={{ duration: 3.6, repeat: Infinity, ease: "easeInOut" }}
          >
            <path
              d="M 136 175 C 95 162, 72 135, 62 96"
              fill="none"
              stroke="url(#armGrad)"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <path
              d="M 136 175 C 95 162, 72 135, 62 96"
              fill="none"
              stroke="#99f6e4"
              strokeWidth="2.5"
              strokeDasharray="6 7"
              strokeLinecap="round"
            />
            <circle cx="96" cy="148" r="6" fill="#0f172a" stroke="#22d3ee" strokeWidth="2" />
            {/* Claw + Flask */}
            <circle cx="62" cy="96" r="8" fill="#0f172a" stroke="#14b8a6" strokeWidth="2.5" />
            <g transform="translate(36, 40)">
              <path
                d="M 21 8 L 31 8 L 31 21 L 46 50 Q 48 56 41 56 L 11 56 Q 4 56 6 50 L 21 21 Z"
                fill="#ecfeff"
                stroke="#0f766e"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              <path
                d="M 13 38 L 39 38 L 45 50 Q 46 54 41 54 L 11 54 Q 6 54 7 50 Z"
                fill="url(#flaskLiquid)"
              />
              <motion.circle
                cx="22"
                cy="42"
                r="2.6"
                fill="#ffffff"
                animate={{ cy: [46, 26], opacity: [0.9, 0] }}
                transition={{ duration: 1.8, repeat: Infinity, ease: "easeOut" }}
              />
              <motion.circle
                cx="30"
                cy="45"
                r="2"
                fill="#ffffff"
                animate={{ cy: [48, 22], opacity: [0.85, 0] }}
                transition={{ duration: 2.2, repeat: Infinity, delay: 0.6, ease: "easeOut" }}
              />
            </g>
          </motion.g>

          {/* TOP-RIGHT ROBOTIC ARM (Oscilloscope Probe + Pulse) */}
          <motion.g
            style={{ transformOrigin: "224px 175px" }}
            animate={{ rotate: [5, -6, 5] }}
            transition={{ duration: 4.1, repeat: Infinity, ease: "easeInOut" }}
          >
            <path
              d="M 224 175 C 266 160, 290 132, 300 94"
              fill="none"
              stroke="url(#armGrad)"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <path
              d="M 224 175 C 266 160, 290 132, 300 94"
              fill="none"
              stroke="#fde68a"
              strokeWidth="2.5"
              strokeDasharray="6 7"
              strokeLinecap="round"
            />
            <circle cx="264" cy="147" r="6" fill="#0f172a" stroke="#f59e0b" strokeWidth="2" />
            <circle cx="300" cy="94" r="8" fill="#0f172a" stroke="#f59e0b" strokeWidth="2.5" />
            {/* Stylized Probe + Signal Wave */}
            <rect x="295" y="48" width="10" height="44" rx="4" fill="#1e293b" stroke="#f59e0b" strokeWidth="2" />
            <line x1="300" y1="36" x2="300" y2="48" stroke="#f59e0b" strokeWidth="3" strokeLinecap="round" />
            <motion.circle
              cx="300"
              cy="34"
              r="7"
              fill="none"
              stroke="#06b6d4"
              strokeWidth="2"
              animate={{ scale: [0.6, 2.1], opacity: [0.95, 0] }}
              transition={{ duration: 1.5, repeat: Infinity, ease: "easeOut" }}
              style={{ transformOrigin: "300px 34px" }}
            />
          </motion.g>

          {/* BOTTOM-LEFT ROBOTIC ARM (Magnifying Lens) */}
          <motion.g
            style={{ transformOrigin: "140px 205px" }}
            animate={{ rotate: [4, -4, 4] }}
            transition={{ duration: 3.9, repeat: Infinity, ease: "easeInOut" }}
          >
            <path
              d="M 140 205 C 102 222, 74 226, 56 196"
              fill="none"
              stroke="url(#armGrad)"
              strokeWidth="11"
              strokeLinecap="round"
            />
            <circle cx="96" cy="220" r="5.5" fill="#0f172a" stroke="#a78bfa" strokeWidth="2" />
            <circle cx="56" cy="196" r="7.5" fill="#0f172a" stroke="#8b5cf6" strokeWidth="2.5" />
            <circle cx="42" cy="176" r="15" fill="#e0e7ff" fillOpacity="0.65" stroke="#6366f1" strokeWidth="3.5" />
            <path d="M 34 170 A 10 10 0 0 1 44 166" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" />
          </motion.g>

          {/* BOTTOM-RIGHT ROBOTIC ARM (Precision Wrench) */}
          <motion.g
            style={{ transformOrigin: "220px 205px" }}
            animate={{ rotate: [-4, 6, -4] }}
            transition={{ duration: 3.3, repeat: Infinity, ease: "easeInOut" }}
          >
            <path
              d="M 220 205 C 258 222, 286 226, 304 196"
              fill="none"
              stroke="url(#armGrad)"
              strokeWidth="11"
              strokeLinecap="round"
            />
            <circle cx="264" cy="220" r="5.5" fill="#0f172a" stroke="#38bdf8" strokeWidth="2" />
            <circle cx="304" cy="196" r="7.5" fill="#0f172a" stroke="#0284c7" strokeWidth="2.5" />
            <g transform="translate(298, 166) rotate(-32)">
              <rect x="0" y="6" width="32" height="8" rx="4" fill="#64748b" />
              <circle cx="32" cy="10" r="8" fill="#0284c7" />
              <rect x="30" y="6" width="11" height="8" fill="#f8fafc" />
            </g>
          </motion.g>

          {/* CENTRAL BACKPACK / HARNESS CORE */}
          <rect x="132" y="156" width="96" height="58" rx="22" fill="#0f172a" />
          <circle cx="180" cy="185" r="14" fill="#14b8a6" opacity="0.28" />
          <motion.circle
            cx="180"
            cy="185"
            r="8"
            fill="#2dd4bf"
            animate={{ scale: [0.85, 1.15, 0.85] }}
            transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
            style={{ transformOrigin: "180px 185px" }}
          />

          {/* LAB COAT BODY */}
          <path
            d="M 136 164 L 224 164 L 236 254 Q 236 264 224 264 L 136 264 Q 124 264 124 254 Z"
            fill="url(#coatGrad)"
            stroke="#334155"
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          {/* Teal Tie / Collar Core */}
          <path d="M 164 164 L 180 202 L 196 164 Z" fill="#0f766e" />
          <path d="M 176 176 L 184 176 L 187 218 L 180 226 L 173 218 Z" fill="#0ea5e9" />
          {/* Pocket badge + pens */}
          <rect x="192" y="210" width="26" height="18" rx="3" fill="#ffffff" stroke="#94a3b8" strokeWidth="1.5" />
          <line x1="198" y1="204" x2="198" y2="213" stroke="#f59e0b" strokeWidth="3" strokeLinecap="round" />
          <line x1="204" y1="202" x2="204" y2="213" stroke="#6366f1" strokeWidth="3" strokeLinecap="round" />

          {/* HEAD + GLOWING VISOR GLASSES */}
          <rect x="142" y="84" width="76" height="72" rx="30" fill="#fde6c4" stroke="#334155" strokeWidth="2.5" />
          {/* Hair tuft (fun stylized scientist) */}
          <path
            d="M 140 112 C 138 78, 165 62, 184 68 C 204 58, 224 76, 220 112 C 210 92, 152 92, 140 112 Z"
            fill="#1e293b"
          />
          {/* Glowing Goggles */}
          <rect x="148" y="108" width="64" height="24" rx="11" fill="#0f172a" />
          <circle cx="166" cy="120" r="9" fill="url(#visorGrad)" />
          <circle cx="194" cy="120" r="9" fill="url(#visorGrad)" />
          <circle cx="163" cy="117" r="2.6" fill="#ffffff" opacity="0.9" />
          <circle cx="191" cy="117" r="2.6" fill="#ffffff" opacity="0.9" />
          {/* Friendly smile */}
          <path d="M 168 140 Q 180 148 192 140" fill="none" stroke="#334155" strokeWidth="2.4" strokeLinecap="round" />
          {/* Ear comms */}
          <circle cx="139" cy="120" r="6" fill="#0ea5e9" stroke="#0f172a" strokeWidth="2" />
          <circle cx="221" cy="120" r="6" fill="#14b8a6" stroke="#0f172a" strokeWidth="2" />
        </svg>
      </motion.div>
    </div>
  );
}
