/**
 * @file src/components/SafetyHazardLock.tsx
 * @description Full-lock red emergency screen shown whenever the deterministic
 * Safety Gate detects electrical or fire hazards. Prevents risky self-checks
 * and confirms immediate URGENT technician escalation.
 * Author: Team Fullstack Shinobi
 */

import { ShieldAlert, RotateCcw, UserCheck } from "lucide-react";
import type { SafetyResult, Ticket } from "../types.ts";

interface SafetyHazardLockProps {
  safety: SafetyResult;
  escalatedTicket?: Ticket;
  onReset: () => void;
}

export function SafetyHazardLock({
  safety,
  escalatedTicket,
  onReset,
}: SafetyHazardLockProps) {
  return (
    <section
      role="alert"
      aria-live="assertive"
      className="rounded-lg border border-red-300 bg-red-50 p-6 text-red-950"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-700 text-white">
          <ShieldAlert className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-semibold text-red-800">
            Emergency Lockout · {safety.stage} Safety Gate
          </div>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-red-950">
            Stop all self-checks — electrical hazard detected
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-red-900">
            {safety.actionRequired}
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-4 border-t border-red-200 pt-4 sm:grid-cols-2">
        <div>
          <div className="text-xs font-medium text-red-800">Matched hazard terms</div>
          <div className="mt-1 font-mono text-sm font-semibold text-red-950">
            {safety.matchedKeywords.join(" · ")}
          </div>
          <div className="mt-1 text-xs text-red-800">
            Source: {safety.matchedSource.join(", ")} · Troubleshooting tree bypassed
          </div>
        </div>

        {escalatedTicket && (
          <div>
            <div className="flex items-center gap-1.5 text-xs font-medium text-red-800">
              <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Auto-assigned technician
            </div>
            <div className="mt-1 text-sm font-semibold text-red-950">
              {escalatedTicket.assignedTechnician.name} · Ticket{" "}
              <span className="font-mono tabular-nums">{escalatedTicket.id}</span>
            </div>
            <div className="mt-1 text-xs text-red-800">
              Priority: URGENT · Status: {escalatedTicket.status} · Score{" "}
              <span className="font-mono tabular-nums">
                {escalatedTicket.assignedTechnician.score.toFixed(2)}
              </span>
            </div>
          </div>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-red-200 pt-4">
        <span className="text-xs text-red-800">
          Do not open the instrument chassis or re-energize the bench until cleared by lab staff.
        </span>
        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3.5 py-2 text-xs font-semibold text-red-900 transition-colors hover:bg-red-100 whitespace-nowrap shrink-0"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Start new report
        </button>
      </div>
    </section>
  );
}
