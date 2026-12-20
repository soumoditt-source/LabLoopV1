/**
 * @file src/components/AttendancePanel.tsx
 * @description One-tap student lab attendance check-in synced live to the Lab
 * In-Charge logbook via SSE. Checking in unlocks the 5/day illustrated SOP quota.
 * Author: Team Fullstack Shinobi
 */

import { useState } from "react";
import { CheckCircle2, ClipboardCheck } from "lucide-react";
import { submitAttendance } from "../lib/api.ts";
import {
  LAB_DEPARTMENTS,
  type AttendanceEntry,
  type LabDepartment,
  type LabSession,
} from "../types.ts";

interface AttendancePanelProps {
  session: LabSession;
  attendance: AttendanceEntry[];
  activeStudentId: string;
  onSelectStudent: (id: string) => void;
  onCheckedIn: (entry: AttendanceEntry) => void;
}

export function AttendancePanel({
  session,
  attendance,
  activeStudentId,
  onSelectStudent,
  onCheckedIn,
}: AttendancePanelProps) {
  const [name, setName] = useState("");
  const [rollNo, setRollNo] = useState("");
  const [branch, setBranch] = useState("");
  const [labName, setLabName] = useState<LabDepartment>(session.labName);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastEntry, setLastEntry] = useState<AttendanceEntry | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim() || !rollNo.trim() || !branch.trim()) {
      setError("Enter your name, roll number, and branch.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitAttendance({
        name: name.trim(),
        rollNo: rollNo.trim(),
        branch: branch.trim(),
        labName,
      });
      setLastEntry(res.entry);
      onCheckedIn(res.entry);
      setName("");
      setRollNo("");
      setBranch("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not record attendance.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Lab Attendance Logbook
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              {session.isOpen
                ? `Active session: ${session.labName} · ${session.date} · ${session.timeSlot}${session.inChargeName ? ` · ${session.inChargeName}` : ""}`
                : "Session details not locked yet — you can still check in now and it syncs live to the Lab In-Charge Excel sheet."}
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {attendance.length} logged today
          </span>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Student Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Ananya Bose"
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Roll Number
            </label>
            <input
              type="text"
              value={rollNo}
              onChange={(e) => setRollNo(e.target.value)}
              placeholder="e.g. 002410701042"
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 font-mono text-sm text-slate-900 focus:border-teal-700 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Branch / Department
            </label>
            <input
              type="text"
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              placeholder="e.g. ECE / Physics / Biotech"
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Current Lab
            </label>
            <select
              value={labName}
              onChange={(e) => setLabName(e.target.value as LabDepartment)}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 focus:border-teal-700 focus:bg-white focus:outline-none"
            >
              {LAB_DEPARTMENTS.map((lab) => (
                <option key={lab} value={lab}>
                  {lab}
                </option>
              ))}
            </select>
          </div>

          {error && (
            <div className="sm:col-span-2 text-xs text-red-700">{error}</div>
          )}

          <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-xs text-slate-500">
              Checking in also unlocks 5 visual SOP procedure sheets for today.
            </span>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {submitting ? "Saving…" : "Mark Attendance"}
            </button>
          </div>
        </form>

        {lastEntry && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            <span>
              Recorded and selected <strong>{lastEntry.name}</strong> ({lastEntry.rollNo}) in{" "}
              {lastEntry.labName}. Ready across Helper Bot, Fault Help &amp; SOP Posters.
            </span>
          </div>
        )}
      </div>

      {/* Choose who you are from today's checked-in students */}
      {attendance.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">
                Today&apos;s Checked-In Students
              </h3>
              <p className="text-xs text-slate-500">
                Already marked attendance? Tap your name once to use it across all lab bots and poster generation.
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
            {attendance.map((student) => {
              const isSelected = student.id === activeStudentId;
              const left = Math.max(0, student.visualQuotaLimit - student.visualQuotaUsed);
              return (
                <div
                  key={student.id}
                  className={`flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs ${
                    isSelected ? "bg-teal-50/70" : "bg-white hover:bg-slate-50"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-slate-900">
                      {student.name}{" "}
                      <span className="font-mono font-normal text-slate-500">
                        ({student.rollNo})
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600">
                      {student.branch} · {student.labName} ·{" "}
                      <span className="font-mono tabular-nums text-teal-800">
                        {left}/{student.visualQuotaLimit} posters left
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectStudent(student.id)}
                    className={`rounded-md px-2.5 py-1.5 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      isSelected
                        ? "bg-teal-700 text-white"
                        : "border border-slate-300 bg-white text-slate-800 hover:border-teal-600 hover:text-teal-800"
                    }`}
                  >
                    {isSelected ? "Selected" : "Use This Student"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
