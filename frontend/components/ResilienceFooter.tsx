/**
 * @file src/components/ResilienceFooter.tsx
 * @description Minimal footer showing active AI mode, letting presenters toggle
 * Offline Replay Fallback Mode for zero-Wi-Fi demos or reset seeded lab data.
 * Author: Team Fullstack Shinobi
 */

import { useState } from "react";
import type { ProviderMode } from "../types.ts";

interface ResilienceFooterProps {
  mode: ProviderMode;
  onModeChange: (mode: ProviderMode) => void;
  lastProviderLabel: string;
  geminiConfigured: boolean;
  onResetDemo: () => void;
  resetting: boolean;
}

export function ResilienceFooter({
  mode,
  onModeChange,
  lastProviderLabel,
  geminiConfigured,
  onResetDemo,
  resetting,
}: ResilienceFooterProps) {
  const [confirmingReset, setConfirmingReset] = useState(false);

  return (
    <footer className="border-t border-slate-200 bg-white px-4 py-3 sm:px-6">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
          <span className="font-semibold text-slate-900">Inference mode</span>
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
            <button
              type="button"
              onClick={() => onModeChange("live")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                mode === "live"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Live AI Mode
            </button>
            <button
              type="button"
              onClick={() => onModeChange("replay")}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                mode === "replay"
                  ? "bg-amber-100 text-amber-950 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Offline Replay Fallback Mode
            </button>
          </div>
          <span className="text-slate-500">
            {mode === "replay"
              ? "Replaying verified deterministic fixtures"
              : geminiConfigured
                ? `Primary: Gemini · Last response: ${lastProviderLabel}`
                : "Gemini key missing · Automatic fallback active"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
          <span>Team Fullstack Shinobi · Soumoditya Das &amp; Rajashri Chowdhury</span>
          {!confirmingReset ? (
            <button
              type="button"
              onClick={() => setConfirmingReset(true)}
              disabled={resetting}
              className="font-medium text-slate-700 underline-offset-2 hover:text-slate-900 hover:underline disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              {resetting ? "Resetting..." : "Reset demo data"}
            </button>
          ) : (
            <div className="inline-flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-2 py-1">
              <span className="font-medium text-red-900">Clear saved data?</span>
              <button
                type="button"
                disabled={resetting}
                onClick={() => {
                  setConfirmingReset(false);
                  onResetDemo();
                }}
                className="rounded bg-red-700 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-red-800 disabled:opacity-50 whitespace-nowrap"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmingReset(false)}
                className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </footer>
  );
}
