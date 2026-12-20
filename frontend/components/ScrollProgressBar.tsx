/**
 * @file src/components/ScrollProgressBar.tsx
 * @description Silky 60fps scroll-linked animated progress bar pinned beneath
 * the sticky top navigation bar. Uses GPU-composited `scaleX` driven by Framer
 * Motion `useScroll` + `useSpring`, with a subtle vibrant teal-cyan-indigo-amber
 * gradient and an initial-load sweep indicator.
 * Author: Team Fullstack Shinobi
 */

import { motion, useScroll, useSpring } from "framer-motion";

interface ScrollProgressBarProps {
  loading?: boolean;
}

export function ScrollProgressBar({ loading = false }: ScrollProgressBarProps) {
  const { scrollYProgress } = useScroll();
  const smoothScaleX = useSpring(scrollYProgress, {
    stiffness: 240,
    damping: 32,
    restDelta: 0.001,
  });

  return (
    <div
      className="relative h-[3px] w-full overflow-hidden bg-slate-100/80"
      aria-hidden="true"
    >
      {loading && (
        <motion.div
          className="absolute inset-y-0 left-0 w-1/3 rounded-full bg-gradient-to-r from-teal-500 via-cyan-400 to-indigo-500"
          animate={{ x: ["-100%", "350%"] }}
          transition={{ duration: 1.15, repeat: Infinity, ease: "easeInOut" }}
        />
      )}
      <motion.div
        className="h-full w-full bg-[linear-gradient(90deg,#0d9488_0%,#06b6d4_34%,#6366f1_68%,#f59e0b_100%)]"
        style={{
          scaleX: smoothScaleX,
          transformOrigin: "left center",
          willChange: "transform",
        }}
      />
    </div>
  );
}
