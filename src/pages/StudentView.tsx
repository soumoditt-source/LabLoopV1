/**
 * @file src/pages/StudentView.tsx
 * @description Student workspace housing 3 focused modes: Lab Attendance,
 * Instrument Helper Bot, and Lab Fault Help. All 3 panels stay mounted via CSS
 * visibility so switching tabs never drops an active chat or image request.
 * Author: Team Fullstack Shinobi
 */

import { useState } from "react";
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
  selectedAssetId,
  onSelectAssetId,
  mode,
  onProviderUpdate,
  compact = false,
}: StudentViewProps) {
  const [studentMode, setStudentMode] = useState<StudentMode>("helper");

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
          : "mx-auto max-w-[980px] space-y-5 px-4 py-6 sm:px-6"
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
              : "Check in attendance, learn instrument SOPs, or report a fault."}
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

      <div className={studentMode === "attendance" ? "" : "hidden"}>
        <AttendancePanel
          session={session}
          attendance={attendance}
          onCheckedIn={() => {
            // Live SSE updates attendance everywhere automatically
          }}
        />
      </div>

      <div className={studentMode === "helper" ? "" : "hidden"}>
        <InstrumentHelperChat
          attendance={attendance}
          mode={mode}
          onProviderUpdate={onProviderUpdate}
          onSwitchToAttendance={() => setStudentMode("attendance")}
        />
      </div>

      <div className={studentMode === "fault" ? "" : "hidden"}>
        <FaultChatIntake
          assets={assets}
          tickets={tickets}
          selectedAssetId={selectedAssetId}
          onSelectAssetId={onSelectAssetId}
          mode={mode}
          onProviderUpdate={onProviderUpdate}
        />
      </div>
    </div>
  );
}
