/**
 * @file src/pages/AdminView.tsx
 * @description Lab In-Charge console for opening/closing lab sessions, watching
 * live SSE attendance, exporting real Microsoft Excel (.xlsx) sheets, and
 * dragging/dropping up to 25 PDF manuals (all 13+ at once) into live Vector RAG.
 * Author: Team Fullstack Shinobi
 */

import { useEffect, useRef, useState } from "react";
import { Download, Plus, CheckCircle2, FileUp, Database } from "lucide-react";
import {
  addCustomSop,
  fetchVectorStatus,
  updateLabSession,
  uploadSopPdf,
  type VectorStatusInfo,
} from "../lib/api.ts";
import {
  LAB_DEPARTMENTS,
  type AttendanceEntry,
  type LabDepartment,
  type LabSession,
  type MlMetrics,
} from "../types.ts";

interface AdminViewProps {
  session: LabSession;
  attendance: AttendanceEntry[];
  mlMetrics: MlMetrics | null;
  onSessionUpdated?: (session: LabSession) => void;
  compact?: boolean;
}

export function AdminView({
  session,
  attendance,
  mlMetrics,
  onSessionUpdated,
  compact = false,
}: AdminViewProps) {
  const [labName, setLabName] = useState<LabDepartment>(session.labName);
  const [date, setDate] = useState(session.date);
  const [timeSlot, setTimeSlot] = useState(session.timeSlot);
  const [inChargeName, setInChargeName] = useState(session.inChargeName);
  const [experimentTitle, setExperimentTitle] = useState(session.experimentTitle);
  const lastSyncedRef = useRef<string>(session.updatedAt);
  const formDirtyRef = useRef<boolean>(false);

  useEffect(() => {
    if (
      !formDirtyRef.current &&
      session.updatedAt &&
      session.updatedAt !== lastSyncedRef.current
    ) {
      lastSyncedRef.current = session.updatedAt;
      setLabName(session.labName);
      setDate(session.date);
      setTimeSlot(session.timeSlot);
      setInChargeName(session.inChargeName);
      setExperimentTitle(session.experimentTitle);
    }
  }, [session]);
  const [savingSession, setSavingSession] = useState(false);
  const [sessionSaved, setSessionSaved] = useState<string | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);

  // Dynamic SOP uploader state
  const [showSopForm, setShowSopForm] = useState(false);
  const [sopLab, setSopLab] = useState<LabDepartment>("Physics Lab");
  const [sopInstrument, setSopInstrument] = useState("");
  const [sopTopic, setSopTopic] = useState("");
  const [sopSource, setSopSource] = useState("");
  const [sopContent, setSopContent] = useState("");
  const [sopMsg, setSopMsg] = useState<string | null>(null);

  // Direct PDF -> Vector DB (Qdrant / Local Fallback) state
  const pdfInputRef = useRef<HTMLInputElement | null>(null);
  const [vectorStatus, setVectorStatus] = useState<VectorStatusInfo | null>(null);
  const [pdfLab, setPdfLab] = useState<LabDepartment>("Instrumentation & ECE Lab");
  const [pdfInstrument, setPdfInstrument] = useState("");
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [pdfMsg, setPdfMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [pdfResults, setPdfResults] = useState<
    Array<{ fileName: string; pagesProcessed: number; chunksIndexed: number; skippedReason?: string }>
  >([]);

  useEffect(() => {
    let active = true;
    fetchVectorStatus()
      .then((res) => {
        if (active) setVectorStatus(res.vector);
      })
      .catch(() => {
        // Non-blocking status check
      });
    return () => {
      active = false;
    };
  }, []);

  const handlePdfUpload = async (fileList: FileList | null) => {
    const files = fileList ? Array.from(fileList) : [];
    if (files.length === 0) return;
    setUploadingPdf(true);
    setPdfMsg(null);
    setPdfResults([]);
    try {
      const res = await uploadSopPdf({
        files,
        lab: pdfLab,
        instrument: pdfInstrument,
      });
      setVectorStatus(res.vectorStatus);
      setPdfResults(res.fileResults ?? []);
      const backendLabel =
        res.vectorSync.backend === "upstash-vector"
          ? "Upstash Vector Cloud"
          : res.vectorSync.backend === "qdrant-cloud"
            ? "Qdrant Cloud"
            : "Local Vector Store (autosaved)";
      setPdfMsg({
        kind: "ok",
        text: `Autosaved ${res.chunksIndexed} chunks from ${res.uploadedFile} (${res.pagesProcessed} pages) into ${backendLabel}.`,
      });
      setPdfInstrument("");
      if (pdfInputRef.current) pdfInputRef.current.value = "";
    } catch (err) {
      setPdfMsg({
        kind: "err",
        text: err instanceof Error ? err.message : "PDF upload failed.",
      });
    } finally {
      setUploadingPdf(false);
    }
  };

  const handleSaveSession = async (isOpen: boolean) => {
    setSessionError(null);
    setSessionSaved(null);
    const cleanDate = date.trim() || new Date().toISOString().slice(0, 10);
    const cleanTimeSlot = timeSlot.trim() || "10:00 AM – 12:30 PM";
    setSavingSession(true);
    try {
      const res = await updateLabSession({
        labName,
        date: cleanDate,
        timeSlot: cleanTimeSlot,
        inChargeName: inChargeName.trim(),
        experimentTitle: experimentTitle.trim(),
        isOpen,
      });
      formDirtyRef.current = false;
      if (res.session) {
        lastSyncedRef.current = res.session.updatedAt;
        onSessionUpdated?.(res.session);
      }
      setDate(cleanDate);
      setTimeSlot(cleanTimeSlot);
      setSessionSaved(
        isOpen
          ? `Session opened live for ${labName} (${cleanDate}, ${cleanTimeSlot}).`
          : "Session closed."
      );
    } catch (err) {
      setSessionError(
        err instanceof Error ? err.message : "Could not save session — please retry."
      );
    } finally {
      setSavingSession(false);
    }
  };

  const handleAddSop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sopInstrument.trim() || !sopTopic.trim() || sopContent.trim().length < 10) {
      setSopMsg("Provide instrument name, topic, and procedure text (10+ chars).");
      return;
    }
    try {
      const res = await addCustomSop({
        lab: sopLab,
        instrument: sopInstrument.trim(),
        topic: sopTopic.trim(),
        sourceDoc: sopSource.trim() || `${sopLab} Department Manual`,
        section: sopTopic.trim(),
        content: sopContent.trim(),
        symptomKeywords: sopTopic.toLowerCase().split(/\s+/),
      });
      setSopMsg(`Indexed ${res.chunkId} — ML retriever retrained (${res.mlMetrics.indexedChunks} chunks).`);
      setSopInstrument("");
      setSopTopic("");
      setSopSource("");
      setSopContent("");
    } catch (err) {
      setSopMsg(err instanceof Error ? err.message : "Failed to index SOP.");
    }
  };

  return (
    <div
      className={
        compact
          ? "space-y-4"
          : "mx-auto max-w-[1040px] space-y-5 px-4 py-6 sm:px-6"
      }
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1
            className={`${compact ? "text-lg" : "text-2xl"} font-bold tracking-tight text-slate-900`}
          >
            Lab In-Charge Panel
          </h1>
          <p className="mt-0.5 text-xs text-slate-600">
            Configure date, time slot, and lab name. Attendance updates live and exports as a real Excel (.xlsx) sheet.
          </p>
        </div>

        <a
          href="/api/attendance/export"
          download
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Download Excel (.xlsx)
        </a>
      </div>

      {/* Real Session Setup Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
          <h2 className="text-sm font-semibold text-slate-900">
            Active Lab Session Setup
          </h2>
          <span
            className={`text-xs font-semibold ${
              session.isOpen ? "text-emerald-700" : "text-slate-500"
            }`}
          >
            {session.isOpen ? "Session Open" : "Not Started"}
          </span>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Lab Department
            </label>
            <select
              value={labName}
              onChange={(e) => {
                formDirtyRef.current = true;
                setLabName(e.target.value as LabDepartment);
              }}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-2 text-xs text-slate-900"
            >
              {LAB_DEPARTMENTS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Lab In-Charge Name
            </label>
            <input
              type="text"
              value={inChargeName}
              onChange={(e) => {
                formDirtyRef.current = true;
                setInChargeName(e.target.value);
              }}
              placeholder="e.g. Prof. S. Mukherjee"
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-2 text-xs text-slate-900"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => {
                formDirtyRef.current = true;
                setDate(e.target.value);
              }}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-2 font-mono text-xs text-slate-900"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Time Slot
            </label>
            <input
              type="text"
              value={timeSlot}
              onChange={(e) => {
                formDirtyRef.current = true;
                setTimeSlot(e.target.value);
              }}
              placeholder="10:00 AM – 12:30 PM"
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-2 text-xs text-slate-900"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Experiment / Session Title (optional)
            </label>
            <input
              type="text"
              value={experimentTitle}
              onChange={(e) => {
                formDirtyRef.current = true;
                setExperimentTitle(e.target.value);
              }}
              placeholder="e.g. CRO Lissajous Figures & Probe Compensation"
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-2 text-xs text-slate-900"
            />
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-2">
            <button
              type="button"
              disabled={savingSession}
              onClick={() => handleSaveSession(true)}
              className="rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap"
            >
              Start / Update Session
            </button>
            {session.isOpen && (
              <button
                type="button"
                disabled={savingSession}
                onClick={() => handleSaveSession(false)}
                className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                Close Session
              </button>
            )}
          </div>
          {sessionError && (
            <span className="text-xs font-medium text-red-700">
              {sessionError}
            </span>
          )}
          {sessionSaved && (
            <span className="inline-flex items-center gap-1 text-xs text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {sessionSaved}
            </span>
          )}
        </div>
      </section>

      {/* Live Updating Attendance Sheet */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h2 className="text-sm font-semibold text-slate-900">
            Live Attendance Logbook
          </h2>
          <span className="font-mono text-xs text-slate-500 tabular-nums">
            {attendance.length} student{attendance.length === 1 ? "" : "s"}
          </span>
        </div>

        {attendance.length === 0 ? (
          <div className="px-4 py-8 text-center text-xs text-slate-500">
            Waiting for students to submit attendance from the Student workspace. Rows appear live here.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-semibold">Name</th>
                  <th className="px-3 py-2 font-semibold">Roll No</th>
                  <th className="px-3 py-2 font-semibold">Branch</th>
                  <th className="px-3 py-2 font-semibold">Lab</th>
                  <th className="px-3 py-2 font-semibold">Visuals</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {attendance.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/70">
                    <td className="px-3 py-2 font-medium text-slate-900 whitespace-nowrap">
                      {entry.name}
                    </td>
                    <td className="px-3 py-2 font-mono text-slate-700 whitespace-nowrap">
                      {entry.rollNo}
                    </td>
                    <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                      {entry.branch}
                    </td>
                    <td className="px-3 py-2 text-slate-600 whitespace-nowrap">
                      {entry.labName}
                    </td>
                    <td className="px-3 py-2 font-mono text-teal-800 tabular-nums whitespace-nowrap">
                      {entry.visualQuotaUsed}/{entry.visualQuotaLimit}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* RAG Knowledge Base & Local ML Status */}
      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              SOP RAG &amp; ML Retriever
            </h2>
            <p className="text-xs text-slate-500">
              {mlMetrics
                ? `${mlMetrics.indexedChunks} SOP chunks · ${mlMetrics.vocabularySize} vocab tokens · ${mlMetrics.algorithm}`
                : "BM25 + TF-IDF Cosine + Naive Bayes active"}
            </p>
            {vectorStatus && (
              <p className="mt-1 inline-flex items-center gap-1.5 text-[11px] font-medium text-teal-800">
                <Database className="h-3 w-3" aria-hidden="true" />
                {vectorStatus.mode === "upstash-vector"
                  ? "Upstash Vector Cloud connected"
                  : vectorStatus.mode === "qdrant-cloud"
                    ? `Qdrant Cloud connected (${vectorStatus.collection})`
                    : "Local Vector Store active (autosaved)"}{" "}
                · {vectorStatus.vectorCount} vectors · {vectorStatus.dimension}d free embeddings
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowSopForm((p) => !p)}
            className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {showSopForm ? "Hide form" : "Add SOP chunk"}
          </button>
        </div>

        {/* Direct Multi-PDF Upload to Vector DB (all 13+ manuals at once) */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            void handlePdfUpload(e.dataTransfer.files);
          }}
          className={`mt-3 rounded-lg border border-dashed p-3 transition-colors ${
            dragActive
              ? "border-teal-600 bg-teal-100/70"
              : "border-teal-300 bg-teal-50/40"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-800">
                Drag &amp; drop or select ALL 13+ lab PDF manuals at once
              </p>
              <p className="text-[11px] text-slate-600">
                Accepts up to 25 PDFs per batch (20 MB each). Extracts every page, chunks automatically, retrains the ML retriever once, and autosaves to Upstash Vector / Qdrant / local store.
              </p>
            </div>
          </div>
          <div className="mt-2.5 grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <select
              value={pdfLab}
              onChange={(e) => setPdfLab(e.target.value as LabDepartment)}
              aria-label="Select lab for PDF manual"
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            >
              {LAB_DEPARTMENTS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={pdfInstrument}
              onChange={(e) => setPdfInstrument(e.target.value)}
              placeholder="Instrument label (optional)"
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            />
            <input
              ref={pdfInputRef}
              type="file"
              multiple
              accept=".pdf,application/pdf"
              className="hidden"
              onChange={(e) => {
                void handlePdfUpload(e.target.files);
              }}
            />
            <button
              type="button"
              disabled={uploadingPdf}
              onClick={() => pdfInputRef.current?.click()}
              className="inline-flex items-center justify-center gap-1.5 rounded-md bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap"
            >
              <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
              {uploadingPdf ? "Indexing PDFs…" : "Upload All PDFs"}
            </button>
          </div>
          {pdfMsg && (
            <p
              className={`mt-2 text-xs font-medium ${
                pdfMsg.kind === "ok" ? "text-emerald-700" : "text-rose-700"
              }`}
            >
              {pdfMsg.text}
            </p>
          )}
          {pdfResults.length > 0 && (
            <ul className="mt-2 max-h-36 space-y-1 overflow-y-auto rounded-md border border-slate-200 bg-white p-2 text-[11px]">
              {pdfResults.map((item) => (
                <li
                  key={`${item.fileName}-${item.chunksIndexed}`}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="truncate font-medium text-slate-800">{item.fileName}</span>
                  {item.skippedReason ? (
                    <span className="shrink-0 text-rose-700">{item.skippedReason}</span>
                  ) : (
                    <span className="shrink-0 font-mono text-teal-800 tabular-nums">
                      {item.pagesProcessed}p · {item.chunksIndexed} chunks
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>

        {showSopForm && (
          <form onSubmit={handleAddSop} className="mt-3 space-y-2 border-t border-slate-100 pt-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <select
                value={sopLab}
                onChange={(e) => setSopLab(e.target.value as LabDepartment)}
                className="rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs"
              >
                {LAB_DEPARTMENTS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={sopInstrument}
                onChange={(e) => setSopInstrument(e.target.value)}
                placeholder="Instrument name"
                className="rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={sopTopic}
                onChange={(e) => setSopTopic(e.target.value)}
                placeholder="SOP Topic"
                className="rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs"
              />
              <input
                type="text"
                value={sopSource}
                onChange={(e) => setSopSource(e.target.value)}
                placeholder="Manual / PDF reference"
                className="rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs"
              />
            </div>
            <textarea
              rows={2}
              value={sopContent}
              onChange={(e) => setSopContent(e.target.value)}
              placeholder="Paste exact SOP procedure text to index into RAG & retrain ML classifier…"
              className="w-full rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              {sopMsg && <span className="text-xs text-teal-800">{sopMsg}</span>}
              <button
                type="submit"
                className="ml-auto rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
              >
                Index &amp; retrain
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
