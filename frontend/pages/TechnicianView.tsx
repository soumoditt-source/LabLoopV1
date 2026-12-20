/**
 * @file src/pages/TechnicianView.tsx
 * @description Technician dispatch queue pinning URGENT safety hazards at the
 * top, showing uploaded evidence, steps already tried, manual citations, repeat
 * fault warnings, explainable match math, 1-tap status updates, and voice notes.
 * Author: Team Fullstack Shinobi
 */

import { useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Mic,
  MicOff,
  RefreshCw,
  ShieldAlert,
  UserCheck,
} from "lucide-react";
import { updateTicket } from "../lib/api.ts";
import type { Technician, Ticket, TicketStatus } from "../types.ts";

type QueueFilter = "ALL" | "HAZARD" | "ACTIVE" | "IN_PROGRESS" | "RESOLVED";

interface TechnicianViewProps {
  tickets: Ticket[];
  technicians: Technician[];
  onTicketUpdated?: (ticket: Ticket) => void;
  onRefreshQueue?: () => void;
  onNavigateRole?: (role: "student" | "admin") => void;
  compact?: boolean;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

const STATUS_ACTIONS: Array<{ status: TicketStatus; label: string }> = [
  { status: "ASSIGNED", label: "Assigned" },
  { status: "IN_PROGRESS", label: "In Progress" },
  { status: "RESOLVED", label: "Resolved" },
];

export function TechnicianView({
  tickets,
  technicians,
  onTicketUpdated,
  onRefreshQueue,
  onNavigateRole,
  compact = false,
}: TechnicianViewProps) {
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [recordingId, setRecordingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [queueFilter, setQueueFilter] = useState<QueueFilter>("ALL");
  const [selectedTechId, setSelectedTechId] = useState<string>("ALL");
  const [refreshing, setRefreshing] = useState(false);
  const recRef = useRef<SpeechRecognitionInstance | null>(null);

  const handleStatusChange = async (ticketId: string, status: TicketStatus) => {
    setUpdatingId(ticketId);
    setFeedback(null);
    const snapshot = tickets.find((t) => t.id === ticketId);
    try {
      const note = noteDrafts[ticketId]?.trim();
      const res = await updateTicket(ticketId, {
        status,
        repairNote: note || undefined,
        ticketSnapshot: snapshot,
      });
      if (res.ticket) onTicketUpdated?.(res.ticket);
      if (note) {
        setNoteDrafts((prev) => ({ ...prev, [ticketId]: "" }));
      }
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Could not update ticket");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleSaveNote = async (ticketId: string) => {
    const note = noteDrafts[ticketId]?.trim();
    if (!note) return;
    setUpdatingId(ticketId);
    setFeedback(null);
    const snapshot = tickets.find((t) => t.id === ticketId);
    try {
      const res = await updateTicket(ticketId, {
        repairNote: note,
        ticketSnapshot: snapshot,
      });
      if (res.ticket) onTicketUpdated?.(res.ticket);
      setNoteDrafts((prev) => ({ ...prev, [ticketId]: "" }));
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Could not save note");
    } finally {
      setUpdatingId(null);
    }
  };

  const toggleVoiceNote = (ticketId: string) => {
    if (recordingId === ticketId) {
      recRef.current?.stop();
      setRecordingId(null);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechCtor) {
      setFeedback("Speech input unavailable in this browser — type the repair note directly.");
      return;
    }

    const rec = new SpeechCtor();
    rec.continuous = false;
    rec.interimResults = true;
    rec.lang = "en-US";
    rec.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((r) => r[0].transcript)
        .join(" ");
      setNoteDrafts((prev) => ({ ...prev, [ticketId]: transcript }));
    };
    rec.onerror = () => setRecordingId(null);
    rec.onend = () => setRecordingId(null);
    recRef.current = rec;
    rec.start();
    setRecordingId(ticketId);
  };

  const urgentCount = tickets.filter((t) => t.hazardTriggered && t.status !== "RESOLVED").length;
  const openCount = tickets.filter((t) => t.status !== "RESOLVED").length;
  const inProgressCount = tickets.filter((t) => t.status === "IN_PROGRESS").length;
  const resolvedCount = tickets.filter((t) => t.status === "RESOLVED").length;

  const visibleTickets = tickets.filter((t) => {
    if (selectedTechId !== "ALL" && t.assignedTechnician.technicianId !== selectedTechId) {
      return false;
    }
    if (queueFilter === "HAZARD") return t.hazardTriggered && t.status !== "RESOLVED";
    if (queueFilter === "ACTIVE") return t.status === "OPEN" || t.status === "ASSIGNED" || t.status === "ESCALATED_HAZARD";
    if (queueFilter === "IN_PROGRESS") return t.status === "IN_PROGRESS";
    if (queueFilter === "RESOLVED") return t.status === "RESOLVED";
    return true;
  });

  const navTabs: Array<{ id: QueueFilter; label: string; count: number; danger?: boolean }> = [
    { id: "ALL", label: "All", count: tickets.length },
    { id: "HAZARD", label: "Hazards", count: urgentCount, danger: urgentCount > 0 },
    { id: "ACTIVE", label: "Assigned", count: tickets.filter((t) => t.status === "OPEN" || t.status === "ASSIGNED" || t.status === "ESCALATED_HAZARD").length },
    { id: "IN_PROGRESS", label: "In Progress", count: inProgressCount },
    { id: "RESOLVED", label: "Resolved", count: resolvedCount },
  ];

  const handleManualRefresh = () => {
    if (!onRefreshQueue) return;
    setRefreshing(true);
    onRefreshQueue();
    setTimeout(() => setRefreshing(false), 600);
  };

  return (
    <div className={compact ? "space-y-4" : "mx-auto max-w-[1040px] space-y-5 px-4 py-6 sm:px-6"}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className={`${compact ? "text-xl" : "text-2xl"} font-bold tracking-tight text-slate-900`}>
            Technician Action Queue
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Urgent hazards pin to the top. Issues raised in Student View sync instantaneously across tabs and stay saved.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-mono text-slate-600 tabular-nums">
            Open: {openCount} ·{" "}
            <span className={urgentCount > 0 ? "font-semibold text-red-700" : ""}>
              Hazards: {urgentCount}
            </span>
          </span>
          {onRefreshQueue && (
            <button
              type="button"
              onClick={handleManualRefresh}
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} aria-hidden="true" />
              Refresh
            </button>
          )}
        </div>
      </div>

      {/* Technician Navigation Bar: Filter Tabs + Technician Filter + Quick Role Links */}
      <nav
        aria-label="Technician queue navigation"
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-2"
      >
        <div className="flex flex-wrap items-center gap-1">
          {navTabs.map((tab) => {
            const active = queueFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setQueueFilter(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? tab.danger
                      ? "bg-red-700 text-white"
                      : "bg-teal-700 text-white"
                    : tab.danger
                      ? "bg-red-50 text-red-800 hover:bg-red-100"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`font-mono text-[11px] tabular-nums ${
                    active ? "text-white/90" : "text-slate-500"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedTechId}
            onChange={(e) => setSelectedTechId(e.target.value)}
            aria-label="Filter tickets by assigned technician"
            className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-teal-700 focus:outline-none"
          >
            <option value="ALL">All Technicians</option>
            {technicians.map((tech) => (
              <option key={tech.id} value={tech.id}>
                {tech.name} ({tickets.filter((t) => t.assignedTechnician.technicianId === tech.id && t.status !== "RESOLVED").length} open)
              </option>
            ))}
          </select>

          {!compact && onNavigateRole && (
            <div className="flex items-center gap-1.5 border-l border-slate-200 pl-2">
              <button
                type="button"
                onClick={() => onNavigateRole("student")}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap"
              >
                <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                Student
              </button>
              <button
                type="button"
                onClick={() => onNavigateRole("admin")}
                className="rounded-md px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap"
              >
                Lab In-Charge
              </button>
            </div>
          )}
        </div>
      </nav>

      {feedback && (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs text-amber-900">
          {feedback}
        </div>
      )}

      {/* Compact roster availability line */}
      <div className="flex flex-wrap gap-x-5 gap-y-2 border-y border-slate-200 py-2.5 text-xs text-slate-600">
        {technicians.map((tech) => {
          const liveOpen = tickets.filter(
            (t) => t.assignedTechnician.technicianId === tech.id && t.status !== "RESOLVED"
          ).length;
          return (
            <button
              key={tech.id}
              type="button"
              onClick={() =>
                setSelectedTechId((prev) => (prev === tech.id ? "ALL" : tech.id))
              }
              className={`flex items-center gap-1.5 rounded px-1.5 py-0.5 transition-colors ${
                selectedTechId === tech.id
                  ? "bg-teal-50 text-teal-900 ring-1 ring-teal-300"
                  : "hover:text-slate-900"
              }`}
            >
              <span className="font-semibold text-slate-900">{tech.name}</span>
              <span aria-hidden="true">·</span>
              <span>{tech.available ? "Available" : "Busy"}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {liveOpen} active
              </span>
            </button>
          );
        })}
      </div>

      {visibleTickets.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
          <p className="text-sm font-medium text-slate-700">
            {tickets.length === 0
              ? "Queue is clear — no open maintenance tasks."
              : "No tickets match this filter."}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {tickets.length === 0
              ? "Raise a fault or trigger the Exposed Wire Hazard in Student View — it appears here immediately."
              : "Switch back to All or All Technicians to view the full queue."}
          </p>
          {tickets.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setQueueFilter("ALL");
                setSelectedTechId("ALL");
              }}
              className="mt-3 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              Show All Tickets
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {visibleTickets.map((ticket) => {
            const isHazard = ticket.hazardTriggered;
            const isResolved = ticket.status === "RESOLVED";
            const m = ticket.assignedTechnician;

            return (
              <article
                key={ticket.id}
                className={`rounded-lg border p-4 transition-colors ${
                  isHazard && !isResolved
                    ? "border-red-300 bg-red-50/60"
                    : isResolved
                      ? "border-slate-200 bg-slate-50 opacity-85"
                      : "border-slate-200 bg-white"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {ticket.id}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono font-medium text-slate-700">
                        {ticket.assetId}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className={isHazard ? "font-semibold text-red-700" : "font-medium text-slate-700"}>
                        {ticket.priority}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-slate-700">
                        {ticket.status}
                      </span>
                      {ticket.mergedReportsCount > 1 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-teal-800 tabular-nums">
                            {ticket.mergedReportsCount} merged reports
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="mt-1 text-base font-semibold text-slate-900">
                      {ticket.assetName} — {ticket.labRoom}
                    </h3>
                  </div>

                  {isHazard && (
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-800">
                      <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                      Electrical hazard lockout
                    </div>
                  )}
                </div>

                <div className="mt-3 flex flex-col gap-4 sm:flex-row">
                  {ticket.imageUrl && (
                    <img
                      src={ticket.imageUrl}
                      alt={`Submitted fault photo for ${ticket.assetId}`}
                      referrerPolicy="no-referrer"
                      className="h-28 w-full rounded-md border border-slate-200 object-cover sm:w-40 shrink-0"
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-2 text-xs">
                    <p className="text-sm text-slate-800">{ticket.symptomText}</p>

                    {ticket.hazardKeywords.length > 0 && (
                      <div className="font-medium text-red-800">
                        Safety keywords: {ticket.hazardKeywords.join(", ")}
                      </div>
                    )}

                    {ticket.repeatFaultAlert.triggered && (
                      <div className="flex items-start gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-2 text-amber-950">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
                        <span>{ticket.repeatFaultAlert.summary}</span>
                      </div>
                    )}

                    {ticket.mergedNotes.length > 1 && (
                      <div className="text-slate-600">
                        <span className="font-semibold text-slate-800">
                          Corroborating reports:
                        </span>{" "}
                        {ticket.mergedNotes.map((n) => n.text).join(" | ")}
                      </div>
                    )}
                  </div>
                </div>

                {/* Steps Already Tried + Grounded Citations */}
                <div className="mt-4 grid gap-4 border-t border-slate-200/80 pt-3 sm:grid-cols-2 text-xs">
                  <div>
                    <div className="font-semibold text-slate-800">
                      Student steps already tried
                    </div>
                    {ticket.stepsTried.length === 0 ? (
                      <p className="mt-1 text-slate-500">
                        {isHazard
                          ? "Bypassed by deterministic Safety Gate."
                          : "No self-checks logged."}
                      </p>
                    ) : (
                      <ul className="mt-1 space-y-1 text-slate-700">
                        {ticket.stepsTried.map((s, idx) => (
                          <li key={`${s.nodeId}-${idx}`} className="flex justify-between gap-2">
                            <span className="truncate">
                              {idx + 1}. {s.title}
                            </span>
                            <span className="font-mono shrink-0">{s.answer}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center gap-1.5 font-semibold text-slate-800">
                      <BookOpen className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                      Manual citations
                    </div>
                    <ul className="mt-1 space-y-1 text-slate-700">
                      {ticket.citations.map((c) => (
                        <li key={c.chunkId}>
                          <span className="font-mono font-semibold">{c.chunkId}</span>{" "}
                          {c.sourceDoc} ({c.pageRef})
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Explainable Technician Match Breakdown */}
                <div className="mt-3 rounded-md border border-slate-200 bg-white/80 p-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-semibold text-slate-900">
                      <UserCheck className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                      Assigned to {m.name}
                    </div>
                    <span className="font-mono font-semibold text-teal-800 tabular-nums">
                      Score {m.score.toFixed(2)} = ({m.breakdown.skillMatch.toFixed(1)}×0.50) + ({m.breakdown.availability}×0.30) − ({m.breakdown.activeTickets}×0.20)
                    </span>
                  </div>
                  <p className="mt-1 text-slate-600">{m.rationale}</p>
                </div>

                {/* Repair Notes History */}
                {ticket.repairNotes.length > 0 && (
                  <div className="mt-3 space-y-1 text-xs text-slate-700">
                    <div className="font-semibold text-slate-800">Repair notes</div>
                    {ticket.repairNotes.map((n, i) => (
                      <div key={i} className="flex items-baseline justify-between gap-3">
                        <span>{n.text}</span>
                        <span className="font-mono text-[11px] text-slate-500 shrink-0">
                          {n.author}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* 1-tap Status Buttons + Voice/Text Repair Note */}
                <div className="mt-4 flex flex-col gap-3 border-t border-slate-200/80 pt-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap gap-1.5">
                    {STATUS_ACTIONS.map((action) => {
                      const active = ticket.status === action.status;
                      return (
                        <button
                          key={action.status}
                          type="button"
                          disabled={updatingId === ticket.id}
                          onClick={() => handleStatusChange(ticket.id, action.status)}
                          className={`rounded-md border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            active
                              ? action.status === "RESOLVED"
                                ? "border-emerald-700 bg-emerald-700 text-white"
                                : "border-teal-700 bg-teal-700 text-white"
                              : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                          }`}
                        >
                          {action.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-1 items-center gap-1.5 sm:max-w-sm">
                    <input
                      type="text"
                      value={noteDrafts[ticket.id] ?? ""}
                      onChange={(e) =>
                        setNoteDrafts((prev) => ({
                          ...prev,
                          [ticket.id]: e.target.value,
                        }))
                      }
                      placeholder="Add repair note (e.g. Replaced 2A fuse)"
                      className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => toggleVoiceNote(ticket.id)}
                      aria-label={recordingId === ticket.id ? "Stop voice note" : "Dictate repair note"}
                      className={`rounded-md border p-1.5 transition-colors shrink-0 ${
                        recordingId === ticket.id
                          ? "border-red-600 bg-red-600 text-white"
                          : "border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      {recordingId === ticket.id ? (
                        <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={updatingId === ticket.id || !(noteDrafts[ticket.id] ?? "").trim()}
                      onClick={() => handleSaveNote(ticket.id)}
                      className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0"
                    >
                      Send
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
