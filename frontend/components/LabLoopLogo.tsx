/**
 * @file LabLoopLogo.tsx
 * @description Bespoke geometric brand mark for LABLOOP.
 * Combines a laboratory Erlenmeyer flask silhouette with a continuous closed-loop
 * calibration waveform representing the "show -> diagnose -> dispatch -> resolve" loop.
 * Reusable in compact header mode and larger animated hero displays.
 */

import { motion } from "framer-motion";

interface LabLoopLogoProps {
  /** Pixel width & height of the square SVG mark (defaults to 28 for headers). */
  size?: number;
  /** Enables subtle loop waveform animation on the Welcome Page hero. */
  animated?: boolean;
  /** Additional Tailwind classes for the outer SVG element. */
  className?: string;
}

export function LabLoopLogo({
  size = 28,
  animated = false,
  className = "",
}: LabLoopLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="LABLOOP logo"
      className={`shrink-0 ${className}`}
    >
      {/* Rounded precision slate frame */}
      <rect x="2" y="2" width="44" height="44" rx="11" fill="#0f172a" />
      <rect
        x="2.75"
        y="2.75"
        width="42.5"
        height="42.5"
        rx="10.25"
        stroke="#0f766e"
        strokeWidth="1.5"
        strokeOpacity="0.65"
      />

      {/* Flask neck lip */}
      <line
        x1="18.5"
        y1="10.5"
        x2="29.5"
        y2="10.5"
        stroke="#e2e8f0"
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {/* Erlenmeyer flask outline */}
      <path
        d="M20.5 11V19.2L11.6 34.4C10.5 36.2 11.8 38.5 13.9 38.5H34.1C36.2 38.5 37.5 36.2 36.4 34.4L27.5 19.2V11"
        stroke="#f8fafc"
        strokeWidth="2.1"
        strokeLinejoin="round"
        strokeLinecap="round"
      />

      {/* Fluid level fill inside the flask base */}
      <path
        d="M15.4 28.4C18.2 26.8 21.4 29.6 24.4 28.4C27.2 27.2 30.1 27.6 32.6 28.4L35.3 33.9C35.9 35.1 35 36.6 33.6 36.6H14.4C13 36.6 12.1 35.1 12.7 33.9L15.4 28.4Z"
        fill="#0f766e"
        fillOpacity="0.9"
      />

      {/* Continuous closed-loop oscilloscope trace crossing the flask */}
      {animated ? (
        <motion.path
          d="M13.5 31.8H18L20.4 26.4L23.5 34.8L26.5 29.2L28.6 31.8H34.5"
          stroke="#5eead4"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={{ pathLength: 0.25, opacity: 0.7 }}
          animate={{ pathLength: [0.25, 1, 1], opacity: [0.75, 1, 0.85] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
        />
      ) : (
        <path
          d="M13.5 31.8H18L20.4 26.4L23.5 34.8L26.5 29.2L28.6 31.8H34.5"
          stroke="#5eead4"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {/* Rising meniscus bubble accent */}
      {animated ? (
        <motion.circle
          cx="24"
          cy="22"
          r="1.7"
          fill="#5eead4"
          animate={{ y: [3, -6, 3], opacity: [0.3, 1, 0.3] }}
          transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
        />
      ) : (
        <circle cx="24" cy="22.5" r="1.6" fill="#5eead4" />
      )}
    </svg>
  );
}
