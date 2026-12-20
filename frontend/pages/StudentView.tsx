/**
 * @file src/pages/StudentView.tsx
 * @description Student workspace housing 3 focused modes: Lab Attendance,
 * Instrument Helper Bot, and Lab Fault Help. All 3 panels stay mounted via CSS
 * visibility so switching tabs never drops an active chat or image request.
 * Author: Team Fullstack Shinobi
 */

import { useState } from "react";
import { UserCheck, UserPlus } from "lucide-react";
import { AttendancePanel } from "../components/AttendancePanel.tsx";
import { FaultChatIntake } from "../components/FaultChatIntake.tsx";
import { InstrumentHelperChat } from "../components/InstrumentHelperChat.tsx";
import type {
  Asset,
  AttendanceEntry,
  LabSession,
  ProviderMode,
  Ticket,
} from "../types.ts";

export type StudentMode = "attendance" | "helper" | "fault";

interface StudentViewProps {
  assets: Asset[];
  tickets: Ticket[];
  session: LabSession;
  attendance: AttendanceEntry[];
  activeStudentId: string;
  onSelectActiveStudentId: (id: string) => void;
  onUpsertAttendance: (entry: AttendanceEntry, selectAsActive?: boolean) => void;
  onTicketUpserted?: (ticket: Ticket) => void;
  selectedAssetId: string;
  onSelectAssetId: (assetId: string) => void;
  mode: ProviderMode;
  onProviderUpdate: (label: string) => void;
  compact?: boolean;
}

export function StudentView({
  assets,
  tickets,
  session,
  attendance,
  activeStudentId,
  onSelectActiveStudentId,
  onUpsertAttendance,
  onTicketUpserted,
  selectedAssetId,
  onSelectAssetId,
  mode,
  onProviderUpdate,
  compact = false,
}: StudentViewProps) {
  const [studentMode, setStudentMode] = useState<StudentMode>("helper");
  const activeStudent =
    attendance.find((a) => a.id === activeStudentId) ?? attendance[0] ?? null;

  const tabs: Array<{ id: StudentMode; label: string }> = [
    { id: "attendance", label: "Lab Attendance" },
    { id: "helper", label: "Instrument Helper Bot" },
    { id: "fault", label: "Lab Fault Help" },
  ];

  return (
    <div
      className={
        compact
          ? "space-y-3"
          : "mx-auto max-w-[980px] space-y-4 px-4 py-6 sm:px-6"
      }
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1
            className={`${compact ? "text-lg" : "text-2xl"} font-bold tracking-tight text-slate-900`}
          >
            Student Workspace
          </h1>
          <p className="mt-0.5 text-xs text-slate-600">
            {session.isOpen
              ? `${session.labName} · ${session.date} · ${session.timeSlot}`
              : "Check in once, pick your name below, and use all bots & poster tools."}
          </p>
        </div>

        {/* Clean 3-mode segmented switcher */}
        <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStudentMode(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                studentMode === tab.id
                  ? "bg-white text-teal-800 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Unified Active Student Selector Bar (shared across Attendance, Helper Bot, Fault Help & Visual Posters) */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5">
        {attendance.length === 0 ? (
          <>
            <div className="flex items-center gap-2 text-xs text-slate-700">
              <UserPlus className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
              <span>
                No student checked in yet. Check in once to unlock your name across Helper Bot, Fault Help, and 5 daily SOP posters.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setStudentMode("attendance")}
              className="rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap shrink-0"
            >
              Check In Once
            </button>
          </>
        ) : (
          <>
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 whitespace-nowrap">
                <UserCheck className="h-4 w-4 text-teal-700" aria-hidden="true" />
                Active student:
              </span>
              <select
                value={activeStudent?.id ?? ""}
                onChange={(e) => onSelectActiveStudentId(e.target.value)}
                aria-label="Select active checked-in student"
                className="min-w-[210px] max-w-full flex-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-900 focus:border-teal-700 focus:bg-white focus:outline-none sm:max-w-[380px]"
              >
                {attendance.map((s) => {
                  const left = Math.max(0, s.visualQuotaLimit - s.visualQuotaUsed);
                  return (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.rollNo}) · {left}/{s.visualQuotaLimit} posters left
                    </option>
                  );
                })}
              </select>
            </div>
            <button
              type="button"
              onClick={() => setStudentMode("attendance")}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <UserPlus className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
              Add / Switch Student
            </button>
          </>
        )}
      </div>

      <div className={studentMode === "attendance" ? "" : "hidden"}>
        <AttendancePanel
          session={session}
          attendance={attendance}
          activeStudentId={activeStudent?.id ?? ""}
          onSelectStudent={onSelectActiveStudentId}
          onCheckedIn={(entry) => {
            onUpsertAttendance(entry, true);
          }}
        />
      </div>

      <div className={studentMode === "helper" ? "" : "hidden"}>
        <InstrumentHelperChat
          attendance={attendance}
          activeStudentId={activeStudent?.id ?? ""}
          onSelectActiveStudentId={onSelectActiveStudentId}
          onAttendanceUpdated={(entry) => onUpsertAttendance(entry, true)}
          mode={mode}
          onProviderUpdate={onProviderUpdate}
          onSwitchToAttendance={() => setStudentMode("attendance")}
        />
      </div>

      <div className={studentMode === "fault" ? "" : "hidden"}>
        <FaultChatIntake
          assets={assets}
          tickets={tickets}
          activeStudent={activeStudent}
          onTicketUpserted={onTicketUpserted}
          selectedAssetId={selectedAssetId}
          onSelectAssetId={onSelectAssetId}
          mode={mode}
          onProviderUpdate={onProviderUpdate}
        />
      </div>
    </div>
  );
}
