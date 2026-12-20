/**
 * @file LabGlassScene.tsx
 * @description Framer Motion animated scientific apparatus composition for the
 * LABLOOP Welcome Page. Renders precision inline vector instruments (zero external
 * image dependencies):
 *  - Graduated burette dripping animated titration droplets
 *  - Erlenmeyer flask with fluid sloshing wave & rising bubbles
 *  - Graduated cylinder with smoothly shifting meniscus indicator
 *  - Oscilloscope calibration trace display with live sweeping sine wave
 *  - Vernier caliper scale gliding across millimeter tick marks
 *
 * Uses compositor-safe transforms, opacity, and SVG pathLength transitions only,
 * respecting `prefers-reduced-motion` via global CSS and calm easing curves.
 */

import { motion } from "framer-motion";

export function LabGlassScene() {
  return (
    <div
      className="relative flex h-full min-h-[380px] w-full items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
      aria-label="Animated laboratory glassware, oscilloscope waveform, and precision measurement instruments"
    >
      {/* Subtle laboratory graph-paper measurement grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.45]"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(15, 23, 42, 0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(15, 23, 42, 0.045) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
        }}
      />

      <svg
        viewBox="0 0 540 390"
        className="relative z-10 h-auto w-full max-w-[540px]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <clipPath id="flask-cavity">
            <path d="M236 154L180 288C174 301 183 315 198 315H298C313 315 322 301 316 288L260 154V112H236V154Z" />
          </clipPath>
          <clipPath id="cylinder-cavity">
            <rect x="370" y="132" width="44" height="178" rx="4" />
          </clipPath>
          <linearGradient id="teal-fluid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#14b8a6" stopOpacity="0.82" />
            <stop offset="100%" stopColor="#0f766e" stopOpacity="0.96" />
          </linearGradient>
          <linearGradient id="sky-fluid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.58" />
            <stop offset="100%" stopColor="#0284c7" stopOpacity="0.85" />
          </linearGradient>
        </defs>

        {/* Benchtop hairline surface */}
        <line x1="28" y1="322" x2="512" y2="322" stroke="#cbd5e1" strokeWidth="2" />

        {/* === 01. Live Oscilloscope Calibration Card (Top-Left) === */}
        <motion.g
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
        >
          <rect
            x="28"
            y="28"
            width="172"
            height="108"
            rx="10"
            fill="#0f172a"
            stroke="#1e293b"
            strokeWidth="1.5"
          />
          {/* Reticle grid */}
          {[52, 76, 100, 124, 148, 172].map((gx) => (
            <line key={gx} x1={gx} y1="42" x2={gx} y2="112" stroke="#334155" strokeWidth="0.7" />
          ))}
          {[56, 77, 98].map((gy) => (
            <line key={gy} x1="40" y1={gy} x2="188" y2={gy} stroke="#334155" strokeWidth="0.7" />
          ))}
          {/* Animated sine calibration trace */}
          <motion.path
            d="M40 77 C52 49, 64 49, 76 77 C88 105, 100 105, 112 77 C124 49, 136 49, 148 77 C160 105, 172 105, 188 77"
            stroke="#2dd4bf"
            strokeWidth="2.4"
            strokeLinecap="round"
            initial={{ pathLength: 0.15, opacity: 0.7 }}
            animate={{ pathLength: [0.15, 1, 1], opacity: [0.7, 1, 0.9] }}
            transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
          />
          {/* Secondary square-wave PROBE COMP reference */}
          <motion.path
            d="M40 94H56V84H72V94H88V84H104V94H120V84H136V94H152V84H168V94H188"
            stroke="#38bdf8"
            strokeWidth="1.2"
            strokeOpacity="0.65"
            animate={{ opacity: [0.35, 0.85, 0.35] }}
            transition={{ duration: 3.1, repeat: Infinity, ease: "easeInOut" }}
          />
          <text
            x="40"
            y="126"
            fill="#94a3b8"
            fontSize="9"
            fontFamily="IBM Plex Mono, monospace"
          >
            CH1 1kHz · PROBE COMP
          </text>
        </motion.g>

        {/* === 02. Precision Lab Stand & Graduated Burette === */}
        <line x1="158" y1="316" x2="158" y2="146" stroke="#334155" strokeWidth="3.5" strokeLinecap="round" />
        <rect x="130" y="315" width="56" height="6" rx="2" fill="#334155" />
        <line x1="158" y1="156" x2="236" y2="156" stroke="#64748b" strokeWidth="3" strokeLinecap="round" />

        {/* Burette body */}
        <rect x="242" y="18" width="12" height="72" rx="2" fill="#e0f2fe" stroke="#334155" strokeWidth="1.5" />
        {/* Animated draining meniscus inside burette */}
        <motion.rect
          x="243.5"
          y="30"
          width="9"
          height="58"
          rx="1"
          fill="#0d9488"
          fillOpacity="0.65"
          style={{ transformOrigin: "248px 88px" }}
          animate={{ scaleY: [1, 0.55, 1] }}
          transition={{ duration: 6.5, repeat: Infinity, ease: "easeInOut" }}
        />
        {/* Burette stopcock */}
        <rect x="234" y="88" width="28" height="4.5" rx="2" fill="#0f172a" />
        <polygon points="246,92 250,92 248,106" fill="#334155" />

        {/* Burette droplet animation */}
        <motion.circle
          cx="248"
          cy="112"
          r="3.2"
          fill="#0d9488"
          initial={{ y: 0, opacity: 0, scale: 0.7 }}
          animate={{ y: [0, 124], opacity: [0, 1, 1, 0], scale: [0.7, 1, 1.05, 0.4] }}
          transition={{ duration: 2.1, repeat: Infinity, ease: "easeIn", repeatDelay: 0.7 }}
        />
        <motion.circle
          cx="248"
          cy="112"
          r="2.4"
          fill="#14b8a6"
          initial={{ y: 0, opacity: 0 }}
          animate={{ y: [0, 124], opacity: [0, 0.9, 0.9, 0] }}
          transition={{ duration: 2.1, repeat: Infinity, ease: "easeIn", delay: 1.4, repeatDelay: 0.7 }}
        />

        {/* === 03. Animated Erlenmeyer Flask with Fluid Slosh & Bubbles === */}
        <g clipPath="url(#flask-cavity)">
          {/* Sloshing main fluid wave */}
          <motion.g
            animate={{ x: [-18, 0, -18], y: [0, -3, 0] }}
            transition={{ duration: 4.8, repeat: Infinity, ease: "easeInOut" }}
          >
            <path
              d="M150 240 Q190 229, 230 240 T310 240 T390 240 V326 H150 Z"
              fill="url(#teal-fluid)"
            />
          </motion.g>
          {/* Secondary translucent fluid crest for depth */}
          <motion.g
            animate={{ x: [0, -16, 0], y: [2, 0, 2] }}
            transition={{ duration: 3.7, repeat: Infinity, ease: "easeInOut" }}
          >
            <path
              d="M150 245 Q188 237, 226 245 T302 245 T380 245 V326 H150 Z"
              fill="#5eead4"
              fillOpacity="0.32"
            />
          </motion.g>
          {/* Surface ripple ring on droplet hit */}
          <motion.ellipse
            cx="248"
            cy="242"
            rx="16"
            ry="3"
            stroke="#ccfbf1"
            strokeWidth="1.5"
            animate={{ scaleX: [0.3, 1.5], opacity: [0.9, 0] }}
            transition={{ duration: 1.3, repeat: Infinity, ease: "easeOut", repeatDelay: 1.5, delay: 1.9 }}
          />
          {/* Rising effervescent bubbles */}
          {[
            { cx: 222, r: 3.2, d: 0, dur: 2.8 },
            { cx: 254, r: 4.2, d: 0.9, dur: 3.2 },
            { cx: 274, r: 2.6, d: 1.6, dur: 2.5 },
            { cx: 238, r: 2.2, d: 2.0, dur: 2.3 },
          ].map((b, idx) => (
            <motion.circle
              key={idx}
              cx={b.cx}
              cy={306}
              r={b.r}
              fill="#ccfbf1"
              fillOpacity="0.72"
              animate={{ y: [0, -68], opacity: [0, 0.9, 0] }}
              transition={{ duration: b.dur, repeat: Infinity, ease: "easeOut", delay: b.d }}
            />
          ))}
        </g>

        {/* Flask outer glass rim & body */}
        <path
          d="M236 112V154L180 288C174 301 183 315 198 315H298C313 315 322 301 316 288L260 154V112"
          stroke="#0f172a"
          strokeWidth="2.4"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <rect x="230" y="106" width="36" height="6" rx="3" fill="#e2e8f0" stroke="#0f172a" strokeWidth="1.8" />
        {/* Flask glass specular highlight */}
        <path d="M201 286L239 180" stroke="#ffffff" strokeWidth="3.5" strokeLinecap="round" opacity="0.65" />
        {/* Graduation ticks */}
        {[200, 224, 248, 272, 296].map((gy, i) => (
          <g key={gy}>
            <line x1={276 - i * 4} y1={gy} x2={290 - i * 4} y2={gy} stroke="#0f172a" strokeWidth="1.2" opacity="0.55" />
            <text
              x={294 - i * 4}
              y={gy + 3}
              fill="#475569"
              fontSize="8.5"
              fontFamily="IBM Plex Mono, monospace"
            >
              {250 - i * 50}
            </text>
          </g>
        ))}

        {/* === 04. Graduated Measuring Cylinder (Right) === */}
        <g clipPath="url(#cylinder-cavity)">
          <motion.g
            style={{ transformOrigin: "392px 310px" }}
            animate={{ scaleY: [0.64, 0.78, 0.64] }}
            transition={{ duration: 5.5, repeat: Infinity, ease: "easeInOut" }}
          >
            <rect x="368" y="160" width="48" height="154" fill="url(#sky-fluid)" />
          </motion.g>
          <motion.rect
            x="368"
            y="214"
            width="48"
            height="3"
            fill="#e0f2fe"
            animate={{ y: [0, -20, 0] }}
            transition={{ duration: 5.5, repeat: Infinity, ease: "easeInOut" }}
          />
        </g>
        <rect
          x="370"
          y="132"
          width="44"
          height="178"
          rx="4"
          stroke="#0f172a"
          strokeWidth="2.2"
        />
        <rect x="356" y="310" width="72" height="10" rx="3" fill="#cbd5e1" stroke="#0f172a" strokeWidth="1.6" />
        {/* Cylinder mL ticks */}
        {Array.from({ length: 9 }).map((_, idx) => {
          const y = 152 + idx * 18;
          const major = idx % 2 === 0;
          return (
            <g key={y}>
              <line
                x1="370"
                y1={y}
                x2={major ? 388 : 381}
                y2={y}
                stroke="#0f172a"
                strokeWidth={major ? "1.3" : "0.9"}
                opacity="0.6"
              />
              {major && (
                <text
                  x="421"
                  y={y + 3}
                  fill="#475569"
                  fontSize="8.5"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {100 - idx * 10}mL
                </text>
              )}
            </g>
          );
        })}

        {/* === 05. Compact Analog/Vernier Measurement Scale (Top-Right) === */}
        <motion.g
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, delay: 0.12, ease: [0.16, 1, 0.3, 1] }}
        >
          <rect
            x="336"
            y="28"
            width="176"
            height="72"
            rx="10"
            fill="#f8fafc"
            stroke="#cbd5e1"
            strokeWidth="1.5"
          />
          <text
            x="350"
            y="48"
            fill="#475569"
            fontSize="9"
            fontWeight="600"
            fontFamily="IBM Plex Mono, monospace"
          >
            VERNIER SCALE (mm)
          </text>
          <line x1="350" y1="68" x2="498" y2="68" stroke="#0f172a" strokeWidth="1.4" />
          {Array.from({ length: 15 }).map((_, i) => (
            <line
              key={i}
              x1={352 + i * 10}
              y1={i % 5 === 0 ? 58 : 62}
              x2={352 + i * 10}
              y2={68}
              stroke="#0f172a"
              strokeWidth={i % 5 === 0 ? "1.4" : "0.9"}
            />
          ))}
          {/* Smoothly gliding vernier jaw indicator */}
          <motion.g
            animate={{ x: [0, 56, 22, 74, 0] }}
            transition={{ duration: 6.8, repeat: Infinity, ease: "easeInOut" }}
          >
            <rect x="364" y="68" width="38" height="20" rx="2" fill="#0f766e" fillOpacity="0.16" stroke="#0f766e" strokeWidth="1.3" />
            <line x1="364" y1="56" x2="364" y2="88" stroke="#0f766e" strokeWidth="2" />
            {[0, 6, 12, 18, 24, 30].map((dx) => (
              <line key={dx} x1={368 + dx} y1="68" x2={368 + dx} y2="75" stroke="#0f766e" strokeWidth="1" />
            ))}
          </motion.g>
        </motion.g>

        {/* === 06. Precision Measurement Ruler (Bottom Strip) === */}
        <line x1="36" y1="350" x2="504" y2="350" stroke="#94a3b8" strokeWidth="1.4" />
        {Array.from({ length: 25 }).map((_, i) => (
          <line
            key={i}
            x1={36 + i * 19.5}
            y1={i % 4 === 0 ? 341 : 345}
            x2={36 + i * 19.5}
            y2={350}
            stroke="#64748b"
            strokeWidth={i % 4 === 0 ? "1.3" : "0.8"}
          />
        ))}
        <text x="36" y="368" fill="#64748b" fontSize="9.5" fontFamily="IBM Plex Mono, monospace">
          PHYSICS · CHEMISTRY · ECE · BIO LAB INSTRUMENTATION
        </text>
        <text x="504" y="368" textAnchor="end" fill="#0f766e" fontSize="9.5" fontWeight="600" fontFamily="IBM Plex Mono, monospace">
          SOP GROUNDED
        </text>
      </svg>
    </div>
  );
}
