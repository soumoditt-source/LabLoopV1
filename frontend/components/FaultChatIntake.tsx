/**
 * @file src/components/FaultChatIntake.tsx
 * @description Zero-form multimodal fault reporting workspace combining QR/asset
 * selection, photo upload/camera, voice input, Fault Memory banner, 2-question
 * clarification chips, interactive SVG tree, and emergency Safety Gate lockout.
 * Author: Team Fullstack Shinobi
 */

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Mic,
  MicOff,
  QrCode,
  RotateCcw,
  Send,
  Upload,
  X,
} from "lucide-react";
import { CameraCaptureModal } from "./CameraCaptureModal.tsx";
import { DecisionTreeSvg } from "./DecisionTreeSvg.tsx";
import { QrAssetSelector } from "./QrAssetSelector.tsx";
import { SafetyHazardLock } from "./SafetyHazardLock.tsx";
import {
  createOrMergeTicket,
  requestDiagnosticTree,
  submitIntake,
} from "../lib/api.ts";
import type {
  Asset,
  AttendanceEntry,
  Citation,
  ClarificationQuestion,
  DiagnosticTree,
  FaultMemoryAlert,
  InstrumentClass,
  ProviderMode,
  SafetyResult,
  StepLog,
  Ticket,
} from "../types.ts";

interface FaultChatIntakeProps {
  assets: Asset[];
  tickets: Ticket[];
  activeStudent?: AttendanceEntry | null;
  onTicketUpserted?: (ticket: Ticket) => void;
  selectedAssetId: string;
  onSelectAssetId: (assetId: string) => void;
  mode: ProviderMode;
  onProviderUpdate: (label: string) => void;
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

export function FaultChatIntake({
  assets,
  tickets,
  activeStudent = null,
  onTicketUpserted,
  selectedAssetId,
  onSelectAssetId,
  mode,
  onProviderUpdate,
}: FaultChatIntakeProps) {
  const [symptomText, setSymptomText] = useState("");
  const [submittedText, setSubmittedText] = useState("");
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoMimeType, setPhotoMimeType] = useState<string | undefined>();
  const [showQrModal, setShowQrModal] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);

  const [listening, setListening] = useState(false);
  const [speechNotice, setSpeechNotice] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [loadingIntake, setLoadingIntake] = useState(false);
  const [loadingTree, setLoadingTree] = useState(false);
  const [submittingTicket, setSubmittingTicket] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [safetyLock, setSafetyLock] = useState<{
    safety: SafetyResult;
    ticket?: Ticket;
  } | null>(null);
  const [instrumentClass, setInstrumentClass] =
    useState<InstrumentClass>("oscilloscope");
  const [detectedSummary, setDetectedSummary] = useState<string | null>(null);
  const [questions, setQuestions] = useState<ClarificationQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [faultMemory, setFaultMemory] = useState<FaultMemoryAlert | null>(null);
  const [citations, setCitations] = useState<Citation[]>([]);

  const [tree, setTree] = useState<DiagnosticTree | null>(null);
  const [currentNodeId, setCurrentNodeId] = useState<string | null>(null);
  const [stepsTried, setStepsTried] = useState<StepLog[]>([]);
  const [treeOutcome, setTreeOutcome] = useState<
    "IN_PROGRESS" | "RESOLVED" | "ESCALATE"
  >("IN_PROGRESS");

  const [activeTicketId, setActiveTicketId] = useState<string | null>(null);
  const [ticketBanner, setTicketBanner] = useState<string | null>(null);

  const activeTicket = tickets.find((t) => t.id === activeTicketId) ?? null;

  useEffect(() => {
    return () => recognitionRef.current?.stop();
  }, []);

  const resetChat = () => {
    setSubmittedText("");
    setPhotoPreview(null);
    setPhotoMimeType(undefined);
    setSafetyLock(null);
    setDetectedSummary(null);
    setQuestions([]);
    setAnswers({});
    setFaultMemory(null);
    setCitations([]);
    setTree(null);
    setCurrentNodeId(null);
    setStepsTried([]);
    setTreeOutcome("IN_PROGRESS");
    setActiveTicketId(null);
    setTicketBanner(null);
    setErrorMsg(null);
  };

  const handleFileChange = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      setPhotoPreview(result);
      setPhotoMimeType(file.type || "image/jpeg");
    };
    reader.readAsDataURL(file);
  };

  const toggleVoice = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechCtor) {
      setSpeechNotice("Voice recognition unavailable in this browser — type your fault below.");
      return;
    }
    try {
      const rec = new SpeechCtor();
      rec.continuous = false;
      rec.interimResults = true;
      rec.lang = "en-US";
      rec.onresult = (event) => {
        const transcript = Array.from(event.results)
          .map((r) => r[0].transcript)
          .join(" ");
        setSymptomText(transcript);
      };
      rec.onerror = () => {
        setSpeechNotice("Microphone unavailable — type your fault below.");
        setListening(false);
      };
      rec.onend = () => setListening(false);
      recognitionRef.current = rec;
      rec.start();
      setSpeechNotice(null);
      setListening(true);
    } catch {
      setSpeechNotice("Unable to open microphone — type your fault below.");
    }
  };

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const text = symptomText.trim();
    if (!text) {
      setErrorMsg("Describe the instrument fault (or speak into the mic) before sending.");
      return;
    }

    setErrorMsg(null);
    setSubmittedText(text);
    setLoadingIntake(true);
    setSafetyLock(null);
    setQuestions([]);
    setAnswers({});
    setTree(null);
    setStepsTried([]);
    setTreeOutcome("IN_PROGRESS");
    setTicketBanner(null);

    try {
      const resp = await submitIntake({
        assetId: selectedAssetId,
        symptomText: text,
        imageBase64: photoPreview ?? undefined,
        imageMimeType: photoMimeType,
        mode,
      });

      onProviderUpdate(resp.generatedBy);
      setInstrumentClass(resp.instrumentClass);
      setFaultMemory(resp.faultMemory);
      setCitations(resp.citations);

      if (resp.status === "HAZARD_LOCKED") {
        setSafetyLock({ safety: resp.safety, ticket: resp.escalatedTicket });
        if (resp.escalatedTicket) {
          setActiveTicketId(resp.escalatedTicket.id);
          onTicketUpserted?.(resp.escalatedTicket);
        }
        return;
      }

      setDetectedSummary(resp.detectedSummary ?? null);
      setQuestions(resp.questions ?? []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to run safety triage.");
    } finally {
      setLoadingIntake(false);
    }
  };

  const allQuestionsAnswered =
    questions.length === 2 && questions.every((q) => Boolean(answers[q.id]));

  const handleBuildTree = async () => {
    if (!allQuestionsAnswered) return;
    setLoadingTree(true);
    setErrorMsg(null);
    try {
      const resp = await requestDiagnosticTree({
        assetId: selectedAssetId,
        symptomText: submittedText || symptomText.trim(),
        instrumentClass,
        answers: questions.map((q) => ({
          questionId: q.id,
          question: q.question,
          answer: answers[q.id],
        })),
        mode,
      });

      if (resp.status === "HAZARD_LOCKED") {
        setSafetyLock({ safety: resp.safety, ticket: resp.escalatedTicket });
        if (resp.escalatedTicket) {
          setActiveTicketId(resp.escalatedTicket.id);
          onTicketUpserted?.(resp.escalatedTicket);
        }
        return;
      }

      if (resp.tree) {
        onProviderUpdate(resp.tree.generatedBy);
        setTree(resp.tree);
        setCurrentNodeId(resp.tree.startNodeId);
        setStepsTried([]);
        setTreeOutcome("IN_PROGRESS");
      }
      if (resp.faultMemory) setFaultMemory(resp.faultMemory);
      if (resp.citations) setCitations(resp.citations);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to generate flowchart.");
    } finally {
      setLoadingTree(false);
    }
  };

  const handleTreeAnswer = (nodeId: string, answer: "YES" | "NO") => {
    if (!tree) return;
    const node = tree.nodes.find((n) => n.id === nodeId);
    if (!node) return;

    setStepsTried((prev) => [
      ...prev,
      {
        nodeId: node.id,
        title: node.title,
        answer,
        citationId: node.citation.chunkId,
        timestamp: new Date().toISOString(),
      },
    ]);

    if (answer === "YES") {
      if (node.outcomeIfYes === "ESCALATE") {
        setTreeOutcome("ESCALATE");
        setCurrentNodeId(null);
      } else if (node.yesNext) {
        setCurrentNodeId(node.yesNext);
      } else {
        setTreeOutcome("RESOLVED");
        setCurrentNodeId(null);
      }
      return;
    }

    if (node.noNext) {
      setCurrentNodeId(node.noNext);
    } else if (node.outcomeIfNo === "RESOLVED") {
      setTreeOutcome("RESOLVED");
      setCurrentNodeId(null);
    } else {
      setTreeOutcome("ESCALATE");
      setCurrentNodeId(null);
    }
  };

  const handleEscalate = async () => {
    setSubmittingTicket(true);
    setErrorMsg(null);
    try {
      const result = await createOrMergeTicket({
        assetId: selectedAssetId,
        instrumentClass,
        symptomText: submittedText || symptomText.trim(),
        imageUrl: photoPreview ?? undefined,
        stepsTried,
        clarifications: questions.map((q) => ({
          question: q.question,
          answer: answers[q.id] ?? "",
        })),
        citations: tree ? tree.nodes.map((n) => n.citation) : citations,
        hazardTriggered: false,
        hazardKeywords: [],
        reportedBy: activeStudent
          ? `${activeStudent.name} (${activeStudent.rollNo})`
          : "Student Bench",
        generatedBy: tree?.generatedBy ?? "deterministic-engine",
      });
      setActiveTicketId(result.ticket.id);
      onTicketUpserted?.(result.ticket);
      setTicketBanner(
        result.merged ? `Duplicate merged: ${result.message}` : result.message
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not submit ticket.");
    } finally {
      setSubmittingTicket(false);
    }
  };

  const selectedAsset = assets.find((a) => a.id === selectedAssetId);

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
      <CameraCaptureModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={(dataUrl, mime) => {
          setPhotoPreview(dataUrl);
          setPhotoMimeType(mime);
        }}
        title="Capture Fault Photo"
      />
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Lab Fault Help
          </h2>
          <p className="text-xs text-slate-500">
            Asset: <span className="font-mono font-medium text-slate-800">{selectedAssetId}</span>
            {selectedAsset ? ` · ${selectedAsset.labRoom}` : ""}
            {activeStudent ? ` · Reporting as ${activeStudent.name}` : ""}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowQrModal((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <QrCode className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
            {showQrModal ? "Hide QR" : "Asset QR"}
          </button>
          {(submittedText || photoPreview || safetyLock) && (
            <button
              type="button"
              onClick={resetChat}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              New
            </button>
          )}
        </div>
      </div>

      {/* Expandable QR Scanner */}
      {showQrModal && (
        <div className="border-b border-slate-200 bg-slate-50 p-3">
          <QrAssetSelector
            assets={assets}
            selectedAssetId={selectedAssetId}
            onSelectAsset={(id) => {
              onSelectAssetId(id);
              setShowQrModal(false);
            }}
          />
        </div>
      )}

      {/* Chat Stream */}
      <div className="min-h-[340px] max-h-[540px] flex-1 space-y-4 overflow-y-auto bg-slate-50/60 p-4">
        {!submittedText && !safetyLock && (
          <div className="flex h-full flex-col items-center justify-center py-8 text-center">
            <div className="grid w-full max-w-md grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex h-24 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-4 transition-colors hover:border-teal-600 hover:bg-teal-50/40"
              >
                <Upload className="mb-1.5 h-5 w-5 text-teal-700" aria-hidden="true" />
                <span className="text-sm font-semibold text-slate-900">
                  Upload fault photo
                </span>
                <span className="mt-0.5 text-[11px] text-slate-500">
                  Pick from device
                </span>
              </button>
              <button
                type="button"
                onClick={() => setCameraOpen(true)}
                className="flex h-24 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-4 transition-colors hover:border-teal-600 hover:bg-teal-50/40"
              >
                <Camera className="mb-1.5 h-5 w-5 text-teal-700" aria-hidden="true" />
                <span className="text-sm font-semibold text-slate-900">
                  Capture with camera
                </span>
                <span className="mt-0.5 text-[11px] text-slate-500">
                  Live camera snap
                </span>
              </button>
            </div>
            <p className="mt-3 max-w-md text-xs text-slate-500">
              Or speak/type below — e.g. <span className="font-mono text-slate-700">&quot;no waveform on CH1&quot;</span> or{" "}
              <span className="font-mono text-slate-700">&quot;exposed wire and burning smell&quot;</span>.
            </p>
          </div>
        )}

        {/* User fault message bubble */}
        {submittedText && (
          <div className="flex justify-end">
            <div className="max-w-[85%] space-y-2 rounded-2xl rounded-br-sm bg-slate-900 px-3.5 py-2.5 text-sm text-white">
              {photoPreview && (
                <img
                  src={photoPreview}
                  alt="Uploaded equipment fault"
                  className="max-h-40 rounded-lg object-cover"
                />
              )}
              <p>{submittedText}</p>
            </div>
          </div>
        )}

        {loadingIntake && (
          <div className="text-xs text-slate-500">
            Running deterministic PRE-AI Safety Gate &amp; Fault Memory check…
          </div>
        )}

        {errorMsg && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900">
            {errorMsg}
          </div>
        )}

        {safetyLock && (
          <SafetyHazardLock
            safety={safetyLock.safety}
            escalatedTicket={activeTicket ?? safetyLock.ticket}
            onReset={resetChat}
          />
        )}

        {!safetyLock && faultMemory?.triggered && !tree && (
          <div className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <strong>Fault memory alert ({faultMemory.priorCount} prior incidents):</strong>{" "}
              {faultMemory.summary}
            </div>
          </div>
        )}

        {!safetyLock && questions.length > 0 && !tree && (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
            <div className="text-xs font-medium text-slate-500">
              2 quick checks · {instrumentClass.replace(/_/g, " ")}
            </div>
            {detectedSummary && (
              <p className="text-sm text-slate-700">{detectedSummary}</p>
            )}
            <div className="space-y-3 pt-1">
              {questions.map((q, idx) => (
                <div key={q.id} className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-900">
                    {idx + 1}. {q.question}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {q.options.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                        className={`rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                          answers[q.id] === opt
                            ? "border-teal-700 bg-teal-700 text-white"
                            : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex justify-end pt-2">
              <button
                type="button"
                disabled={!allQuestionsAnswered || loadingTree}
                onClick={handleBuildTree}
                className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
              >
                {loadingTree ? "Building tree…" : "Show diagnostic flowchart"}
              </button>
            </div>
          </div>
        )}

        {!safetyLock && tree && faultMemory && (
          <DecisionTreeSvg
            tree={tree}
            currentNodeId={currentNodeId}
            stepsTried={stepsTried}
            outcome={treeOutcome}
            faultMemory={faultMemory}
            onAnswer={handleTreeAnswer}
            onEscalate={handleEscalate}
            onRestart={resetChat}
            submittingTicket={submittingTicket}
          />
        )}

        {(activeTicket || ticketBanner) && (
          <div className="rounded-xl border border-teal-200 bg-white p-3.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                <CheckCircle2 className="h-4 w-4 text-teal-700" aria-hidden="true" />
                Live ticket status
              </span>
              {activeTicket && (
                <span className="font-mono font-semibold text-teal-800 tabular-nums">
                  {activeTicket.id} · {activeTicket.status}
                </span>
              )}
            </div>
            {ticketBanner && <p className="mt-1.5 text-slate-600">{ticketBanner}</p>}
            {activeTicket && (
              <div className="mt-2 grid gap-2 border-t border-slate-100 pt-2 sm:grid-cols-3 text-slate-600">
                <div>
                  Tech: <strong className="text-slate-900">{activeTicket.assignedTechnician.name}</strong>
                </div>
                <div>
                  Merged: <strong className="font-mono text-slate-900">{activeTicket.mergedReportsCount}</strong>
                </div>
                <div>
                  Note:{" "}
                  <strong className="text-slate-900">
                    {activeTicket.repairNotes[activeTicket.repairNotes.length - 1]?.text ?? "Pending"}
                  </strong>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Selected photo preview chip right above composer */}
      {photoPreview && !submittedText && (
        <div className="flex items-center gap-3 border-t border-slate-200 bg-slate-50 px-4 py-2">
          <img
            src={photoPreview}
            alt="Ready to upload"
            className="h-10 w-14 rounded object-cover border border-slate-200"
          />
          <span className="text-xs text-slate-600 flex-1 truncate">
            Photo attached — describe the fault and press Send
          </span>
          <button
            type="button"
            onClick={() => {
              setPhotoPreview(null);
              setPhotoMimeType(undefined);
            }}
            className="text-slate-500 hover:text-slate-900"
            aria-label="Remove attached photo"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {speechNotice && (
        <div className="border-t border-amber-200 bg-amber-50 px-4 py-1.5 text-xs text-amber-900">
          {speechNotice}
        </div>
      )}

      {/* Clean Chat Composer */}
      <form
        onSubmit={handleSend}
        className="flex items-center gap-2 border-t border-slate-200 bg-white p-3"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(e) => {
            handleFileChange(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          aria-label="Upload fault photo"
          title="Upload image"
          className="rounded-lg border border-slate-300 bg-white p-2 text-slate-700 hover:bg-slate-50 shrink-0"
        >
          <Upload className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => setCameraOpen(true)}
          aria-label="Capture fault photo with camera"
          title="Live camera capture"
          className="rounded-lg border border-slate-300 bg-white p-2 text-slate-700 hover:bg-slate-50 shrink-0"
        >
          <Camera className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={toggleVoice}
          aria-label={listening ? "Stop recording" : "Speak fault"}
          title={listening ? "Stop voice input" : "Voice command"}
          className={`rounded-lg border p-2 shrink-0 ${
            listening
              ? "border-red-600 bg-red-600 text-white"
              : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          {listening ? (
            <MicOff className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Mic className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
        <input
          type="text"
          value={symptomText}
          onChange={(e) => setSymptomText(e.target.value)}
          placeholder="Upload/capture photo, tap mic, or describe fault…"
          className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:bg-white focus:outline-none"
        />
        <button
          type="submit"
          disabled={loadingIntake || !symptomText.trim()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-40 whitespace-nowrap shrink-0"
        >
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
          Send
        </button>
      </form>
    </div>
  );
}
