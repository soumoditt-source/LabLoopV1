/**
 * @file src/components/DecisionTreeSvg.tsx
 * @description Interactive, grounded SVG troubleshooting flowchart that traces
 * YES/NO selections visually, cites exact manual pages on every step, and logs
 * each check attempted so technicians never repeat diagnostics.
 * Author: Team Fullstack Shinobi
 */

import { AlertTriangle, BookOpen, CheckCircle2, ArrowRightCircle } from "lucide-react";
import type { DiagnosticTree, FaultMemoryAlert, StepLog } from "../types.ts";

interface DecisionTreeSvgProps {
  tree: DiagnosticTree;
  currentNodeId: string | null;
  stepsTried: StepLog[];
  outcome: "IN_PROGRESS" | "RESOLVED" | "ESCALATE";
  faultMemory: FaultMemoryAlert;
  onAnswer: (nodeId: string, answer: "YES" | "NO") => void;
  onEscalate: () => void;
  onRestart: () => void;
  submittingTicket: boolean;
}

export function DecisionTreeSvg({
  tree,
  currentNodeId,
  stepsTried,
  outcome,
  faultMemory,
  onAnswer,
  onEscalate,
  onRestart,
  submittingTicket,
}: DecisionTreeSvgProps) {
  const stepMap = new Map(stepsTried.map((s) => [s.nodeId, s]));
  const activeNode =
    tree.nodes.find((n) => n.id === currentNodeId) ?? null;

  const nodeCount = tree.nodes.length;
  const nodeWidth = 176;
  const nodeHeight = 74;
  const gapX = 48;
  const startX = 24;
  const mainY = 44;
  const viewWidth = Math.max(660, startX * 2 + nodeCount * nodeWidth + (nodeCount - 1) * gapX);
  const viewHeight = 196;

  return (
    <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-xs font-medium text-slate-500">
            Step 03 · Grounded decision tree ·{" "}
            {tree.isFallback ? `Replay fallback (${tree.generatedBy})` : `Live AI (${tree.generatedBy})`}
          </div>
          <h3 className="mt-0.5 text-base font-semibold text-slate-900">
            {tree.faultSummary}
          </h3>
        </div>
        <button
          type="button"
          onClick={onRestart}
          className="text-xs font-medium text-slate-600 underline-offset-2 hover:text-slate-900 hover:underline whitespace-nowrap shrink-0"
        >
          Start over
        </button>
      </div>

      {faultMemory.triggered && (
        <div className="flex items-start gap-2.5 rounded-md border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <div>
            <span className="font-semibold">Repeat fault alert:</span>{" "}
            {faultMemory.summary}
          </div>
        </div>
      )}

      {/* Interactive SVG Flowchart */}
      <div className="overflow-x-auto rounded-md border border-slate-200 bg-slate-50 p-2">
        <svg
          viewBox={`0 0 ${viewWidth} ${viewHeight}`}
          className="h-auto w-full min-w-[560px]"
          role="img"
          aria-label="Interactive troubleshooting decision flowchart"
        >
          <defs>
            <marker
              id="arrow-muted"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#94a3b8" />
            </marker>
            <marker
              id="arrow-teal"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#0f766e" />
            </marker>
          </defs>

          {tree.nodes.map((node, idx) => {
            const x = startX + idx * (nodeWidth + gapX);
            const y = mainY;
            const visited = stepMap.get(node.id);
            const isCurrent = outcome === "IN_PROGRESS" && currentNodeId === node.id;
            const nextNode = tree.nodes[idx + 1];
            const noEdgeTraversed = visited?.answer === "NO";

            const strokeColor = isCurrent
              ? "#0f766e"
              : visited
                ? "#0d9488"
                : "#cbd5e1";
            const fillColor = isCurrent
              ? "#f0fdfa"
              : visited
                ? "#ccfbf1"
                : "#ffffff";

            return (
              <g key={node.id}>
                {/* Horizontal NO -> next node connector */}
                {nextNode && (
                  <g>
                    <line
                      x1={x + nodeWidth}
                      y1={y + nodeHeight / 2}
                      x2={x + nodeWidth + gapX - 2}
                      y2={y + nodeHeight / 2}
                      stroke={noEdgeTraversed ? "#0f766e" : "#94a3b8"}
                      strokeWidth={noEdgeTraversed ? 2.5 : 1.5}
                      markerEnd={
                        noEdgeTraversed ? "url(#arrow-teal)" : "url(#arrow-muted)"
                      }
                    />
                    <text
                      x={x + nodeWidth + gapX / 2}
                      y={y + nodeHeight / 2 - 7}
                      textAnchor="middle"
                      fill={noEdgeTraversed ? "#0f766e" : "#64748b"}
                      fontSize="10"
                      fontFamily="IBM Plex Mono, monospace"
                      fontWeight="600"
                    >
                      NO
                    </text>
                  </g>
                )}

                {/* Vertical YES -> outcome marker */}
                <line
                  x1={x + nodeWidth / 2}
                  y1={y + nodeHeight}
                  x2={x + nodeWidth / 2}
                  y2={y + nodeHeight + 34}
                  stroke={visited?.answer === "YES" ? "#0f766e" : "#cbd5e1"}
                  strokeWidth={visited?.answer === "YES" ? 2.5 : 1.5}
                  strokeDasharray={visited?.answer === "YES" ? undefined : "4 3"}
                  markerEnd={
                    visited?.answer === "YES"
                      ? "url(#arrow-teal)"
                      : "url(#arrow-muted)"
                  }
                />
                <rect
                  x={x + nodeWidth / 2 - 42}
                  y={y + nodeHeight + 36}
                  width="84"
                  height="22"
                  rx="4"
                  fill={
                    visited?.answer === "YES"
                      ? node.outcomeIfYes === "ESCALATE"
                        ? "#fef2f2"
                        : "#f0fdf4"
                      : "#ffffff"
                  }
                  stroke={
                    visited?.answer === "YES"
                      ? node.outcomeIfYes === "ESCALATE"
                        ? "#b91c1c"
                        : "#15803d"
                      : "#cbd5e1"
                  }
                />
                <text
                  x={x + nodeWidth / 2}
                  y={y + nodeHeight + 51}
                  textAnchor="middle"
                  fill={
                    visited?.answer === "YES"
                      ? node.outcomeIfYes === "ESCALATE"
                        ? "#991b1b"
                        : "#166534"
                      : "#475569"
                  }
                  fontSize="10"
                  fontFamily="IBM Plex Mono, monospace"
                  fontWeight="500"
                >
                  {node.outcomeIfYes === "ESCALATE" ? "YES → TICKET" : "YES → FIXED"}
                </text>

                {/* Node box */}
                <rect
                  x={x}
                  y={y}
                  width={nodeWidth}
                  height={nodeHeight}
                  rx="8"
                  fill={fillColor}
                  stroke={strokeColor}
                  strokeWidth={isCurrent ? 2.5 : 1.5}
                />
                <text
                  x={x + 12}
                  y={y + 20}
                  fill="#0f766e"
                  fontSize="10"
                  fontFamily="IBM Plex Mono, monospace"
                  fontWeight="600"
                >
                  {`STEP ${idx + 1} · ${node.citation.chunkId}`}
                </text>
                <text
                  x={x + 12}
                  y={y + 40}
                  fill="#0f172a"
                  fontSize="11.5"
                  fontFamily="Plus Jakarta Sans, sans-serif"
                  fontWeight="600"
                >
                  {node.title.length > 23 ? `${node.title.slice(0, 22)}…` : node.title}
                </text>
                <text
                  x={x + 12}
                  y={y + 58}
                  fill="#475569"
                  fontSize="10"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {visited
                    ? `Checked: ${visited.answer}`
                    : isCurrent
                      ? "Active step"
                      : "Pending"}
                </text>
              </g>
            );
          })}

          {/* Final Escalate box after last node */}
          <g>
            <line
              x1={startX + nodeCount * nodeWidth + (nodeCount - 1) * gapX - 0}
              y1={mainY + nodeHeight / 2}
              x2={startX + nodeCount * nodeWidth + (nodeCount - 1) * gapX + 12}
              y2={mainY + nodeHeight / 2}
              stroke="transparent"
            />
          </g>
        </svg>
      </div>

      {/* Active Node Controls */}
      {outcome === "IN_PROGRESS" && activeNode && (
        <div className="rounded-lg border border-teal-200 bg-teal-50/40 p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h4 className="text-sm font-semibold text-slate-900">
              {activeNode.title}
            </h4>
            <span className="font-mono text-xs text-teal-800">
              {activeNode.citation.chunkId}
            </span>
          </div>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
            {activeNode.instruction}
          </p>
          <p className="mt-2.5 text-sm font-medium text-slate-900">
            {activeNode.checkPrompt}
          </p>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onAnswer(activeNode.id, "YES")}
              className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
            >
              {activeNode.yesLabel}
            </button>
            <button
              type="button"
              onClick={() => onAnswer(activeNode.id, "NO")}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
            >
              {activeNode.noLabel}
            </button>
          </div>

          <div className="mt-3 flex items-start gap-2 border-t border-teal-200/70 pt-2.5 text-xs text-slate-600">
            <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700" aria-hidden="true" />
            <div>
              <span className="font-semibold text-slate-800">Grounded in:</span>{" "}
              {activeNode.citation.sourceDoc} — {activeNode.citation.section} (
              <span className="font-mono">{activeNode.citation.pageRef}</span>)
              {activeNode.citation.pendingManualUpload && (
                <span className="block text-amber-800">
                  Source notice: {activeNode.citation.disclaimer}
                </span>
              )}
            </div>
          </div>
        </div>
      )}

      {outcome === "RESOLVED" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
            <div>
              <h4 className="text-sm font-semibold text-emerald-950">
                Issue resolved at the bench — no technician ticket needed
              </h4>
              <p className="mt-0.5 text-xs text-emerald-800">
                Your attempted steps remain logged for this session. If the fault returns, submit a report to escalate it with history.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onEscalate}
            disabled={submittingTicket}
            className="rounded-lg border border-emerald-300 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 whitespace-nowrap shrink-0"
          >
            Still flaky? Create ticket
          </button>
        </div>
      )}

      {outcome === "ESCALATE" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-300 bg-slate-50 p-4">
          <div className="flex items-start gap-2.5">
            <ArrowRightCircle className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" aria-hidden="true" />
            <div>
              <h4 className="text-sm font-semibold text-slate-900">
                Self-checks exhausted — ready to assign a technician
              </h4>
              <p className="mt-0.5 text-xs text-slate-600">
                All {stepsTried.length} completed checks and manual citations will attach directly to the technician ticket so nothing is repeated.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onEscalate}
            disabled={submittingTicket}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {submittingTicket ? "Assigning..." : "Create technician ticket"}
          </button>
        </div>
      )}

      {stepsTried.length > 0 && (
        <div className="border-t border-slate-100 pt-3">
          <div className="mb-1.5 text-xs font-semibold text-slate-700">
            Attempted steps log ({stepsTried.length})
          </div>
          <div className="space-y-1">
            {stepsTried.map((step, i) => (
              <div
                key={`${step.nodeId}-${i}`}
                className="flex items-center justify-between gap-2 text-xs text-slate-600"
              >
                <span className="truncate">
                  {i + 1}. {step.title}
                </span>
                <span className="font-mono tabular-nums text-slate-800 shrink-0">
                  {step.answer} · {step.citationId}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
