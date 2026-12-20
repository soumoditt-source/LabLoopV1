/**
 * @file src/components/InstrumentHelperChat.tsx
 * @description Multimodal SOP tutor supporting text, voice, and auto-compressed
 * instrument photos, plus the 6/9-panel illustrated SOP poster builder with
 * free-first image generation and PNG/SVG download.
 * Author: Team Fullstack Shinobi
 */

import { useEffect, useRef, useState } from "react";
import {
  BookOpen,
  Camera,
  Download,
  Image as ImageIcon,
  Mic,
  MicOff,
  Send,
  ShieldAlert,
  Upload,
  X,
} from "lucide-react";
import { CameraCaptureModal } from "./CameraCaptureModal.tsx";
import { askInstrumentHelper, generateVisualGuide } from "../lib/api.ts";
import { useVoiceInput } from "../lib/useVoiceInput.ts";
import {
  LAB_DEPARTMENTS,
  type AttendanceEntry,
  type HelperAnswerResponse,
  type ImageProvider,
  type LabDepartment,
  type ProviderMode,
  type VisualGuide,
} from "../types.ts";

interface InstrumentHelperChatProps {
  attendance: AttendanceEntry[];
  activeStudentId: string;
  onSelectActiveStudentId: (id: string) => void;
  onAttendanceUpdated: (entry: AttendanceEntry) => void;
  mode: ProviderMode;
  onProviderUpdate: (label: string) => void;
  onSwitchToAttendance: () => void;
}

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  imagePreview?: string;
  response?: HelperAnswerResponse;
  visualGuide?: VisualGuide;
  error?: string;
}

const QUICK_PROMPTS = [
  "How to use Tektronix CRO and check PROBE COMP?",
  "How to align prism minimum deviation on spectrometer?",
  "Acid-base titration burette rinsing and endpoint steps",
  "How to balance tubes in a Bio Lab centrifuge?",
];

const INSTRUMENT_PRESETS = [
  "Tektronix TBS1052B CRO",
  "DC Power Supply",
  "Digital Multimeter",
  "Vernier Spectrometer",
  "Titration Burette",
  "Bio Lab Centrifuge",
];

export function InstrumentHelperChat({
  attendance,
  activeStudentId,
  onSelectActiveStudentId,
  onAttendanceUpdated,
  mode,
  onProviderUpdate,
  onSwitchToAttendance,
}: InstrumentHelperChatProps) {
  const [labFilter, setLabFilter] = useState<LabDepartment | "ALL">("ALL");
  const [input, setInput] = useState("");
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoMimeType, setPhotoMimeType] = useState<string | undefined>();
  const [cameraOpen, setCameraOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  // Illustrated storyboard generator state
  const [showVisualPicker, setShowVisualPicker] = useState(false);
  const [visualInstrumentName, setVisualInstrumentName] = useState("");
  const [visualTaskPrompt, setVisualTaskPrompt] = useState("");
  const [aspectRatio, setAspectRatio] = useState<"9:16" | "16:9">("9:16");
  const [panelCount, setPanelCount] = useState<6 | 9>(9);
  const [imageProvider, setImageProvider] = useState<ImageProvider>("auto");
  const [generatingVisual, setGeneratingVisual] = useState(false);
  const [visualError, setVisualError] = useState<string | null>(null);

  const selectedStudent =
    attendance.find((s) => s.id === activeStudentId) ?? attendance[0] ?? null;

  const chatVoice = useVoiceInput((t) => setInput(t));
  const visualVoice = useVoiceInput((t) => setVisualTaskPrompt(t));

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, sending, generatingVisual]);

  const handleFileChange = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const rawUrl = typeof reader.result === "string" ? reader.result : "";
      if (!rawUrl) return;
      const img = new Image();
      img.onload = () => {
        const MAX_DIM = 960;
        let { width, height } = img;
        if (width > MAX_DIM || height > MAX_DIM) {
          const scale = Math.min(MAX_DIM / width, MAX_DIM / height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          setPhotoPreview(canvas.toDataURL("image/jpeg", 0.78));
          setPhotoMimeType("image/jpeg");
        } else {
          setPhotoPreview(rawUrl);
          setPhotoMimeType(file.type || "image/jpeg");
        }
      };
      img.onerror = () => {
        setPhotoPreview(rawUrl);
        setPhotoMimeType(file.type || "image/jpeg");
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  };

  const sendQuestion = async (rawQuestion?: string) => {
    const question = (
      rawQuestion ?? (input.trim() || (photoPreview ? "How do I use this lab instrument step by step?" : ""))
    ).trim();
    if (!question || sending) return;

    const attachedPhoto = photoPreview ?? undefined;
    const attachedMime = photoMimeType;

    setMessages((prev) => [
      ...prev,
      {
        id: `u-${Date.now()}`,
        role: "user",
        text: question,
        imagePreview: attachedPhoto,
      },
    ]);
    setInput("");
    setPhotoPreview(null);
    setPhotoMimeType(undefined);
    setSending(true);

    try {
      const resp = await askInstrumentHelper({
        question,
        labFilter: labFilter === "ALL" ? undefined : labFilter,
        imageBase64: attachedPhoto,
        imageMimeType: attachedMime,
        mode,
      });
      onProviderUpdate(resp.generatedBy);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: "assistant",
          text: resp.answer,
          response: resp,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "assistant",
          text: "",
          error: err instanceof Error ? err.message : "Could not reach SOP helper.",
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const openVisualModal = (prefillInstrument?: string) => {
    setVisualError(null);
    const cleaned = prefillInstrument?.trim() || "";
    if (cleaned) {
      setVisualInstrumentName(cleaned);
    } else if (!visualInstrumentName.trim()) {
      setVisualInstrumentName("Tektronix TBS1052B CRO");
    }
    if (!activeStudentId && attendance.length > 0) {
      onSelectActiveStudentId(attendance[0].id);
    }
    setShowVisualPicker(true);
  };

  const handleGenerateVisual = async () => {
    setVisualError(null);
    if (!selectedStudent) {
      setVisualError("Select your name from today's attendance list first.");
      return;
    }
    const instrument = visualInstrumentName.trim();
    if (instrument.length < 2) {
      setVisualError("Enter the exact name of the instrument you want to illustrate.");
      return;
    }
    const goal =
      visualTaskPrompt.trim().length >= 3
        ? visualTaskPrompt.trim()
        : `End-to-end setup, safe operation, calibration & verification test for ${instrument}`;

    setGeneratingVisual(true);
    try {
      const res = await generateVisualGuide({
        studentId: selectedStudent.id,
        studentProfile: selectedStudent,
        instrumentName: instrument,
        taskPrompt: goal,
        labFilter: labFilter === "ALL" ? undefined : labFilter,
        aspectRatio,
        panelCount,
        imageProvider,
        mode,
      });
      onAttendanceUpdated(res.student);
      onProviderUpdate(res.guide.generatedBy);
      setMessages((prev) => [
        ...prev,
        {
          id: `vg-${Date.now()}`,
          role: "assistant",
          text: `${res.guide.aspectRatio} · ${res.guide.panelCount}-panel animated SOP for ${instrument} (${res.remaining} left today)`,
          visualGuide: res.guide,
        },
      ]);
      setShowVisualPicker(false);
    } catch (err) {
      setVisualError(err instanceof Error ? err.message : "Failed to generate visual guide.");
    } finally {
      setGeneratingVisual(false);
    }
  };

  const downloadVisual = (guide: VisualGuide, format: "png" | "svg") => {
    if (guide.imageDataUrl && format === "png") {
      const a = document.createElement("a");
      a.href = guide.imageDataUrl;
      a.download = `${guide.title.replace(/[^a-z0-9]+/gi, "_")}_${guide.aspectRatio.replace(":", "x")}.png`;
      a.click();
      return;
    }
    if (format === "svg") {
      const blob = new Blob([guide.svgMarkup], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${guide.title.replace(/[^a-z0-9]+/gi, "_")}_${guide.aspectRatio.replace(":", "x")}.svg`;
      a.click();
      URL.revokeObjectURL(url);
      return;
    }
    const img = new Image();
    const svgBlob = new Blob([guide.svgMarkup], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(svgBlob);
    const w = guide.aspectRatio === "9:16" ? 720 : 1280;
    const h = guide.aspectRatio === "9:16" ? 1280 : 720;
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.drawImage(img, 0, 0, w, h);
        const a = document.createElement("a");
        a.href = canvas.toDataURL("image/png");
        a.download = `${guide.title.replace(/[^a-z0-9]+/gi, "_")}_${guide.aspectRatio.replace(":", "x")}.png`;
        a.click();
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
      <CameraCaptureModal
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={(dataUrl, mime) => {
          setPhotoPreview(dataUrl);
          setPhotoMimeType(mime);
        }}
        title="Capture Instrument to Identify & Learn"
      />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Instrument Helper Bot
          </h2>
          <p className="text-xs text-slate-500">
            Upload/capture instrument photo, speak, or ask SOP steps · Generate 9:16 / 16:9 illustrated guides
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={labFilter}
            onChange={(e) => setLabFilter(e.target.value as LabDepartment | "ALL")}
            className="rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-teal-700 focus:outline-none"
          >
            <option value="ALL">All 4 Labs</option>
            {LAB_DEPARTMENTS.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => openVisualModal()}
            className="inline-flex items-center gap-1.5 rounded-md border border-teal-700 bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-100 whitespace-nowrap shrink-0"
          >
            <ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
            Draw Step Image (6–9)
          </button>
        </div>
      </div>

      {/* Chat Stream */}
      <div className="min-h-[340px] max-h-[540px] flex-1 space-y-4 overflow-y-auto bg-slate-50/60 p-4">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center py-8 text-center">
            <BookOpen className="mb-2 h-6 w-6 text-teal-700" aria-hidden="true" />
            <p className="text-sm font-semibold text-slate-900">
              Ask, speak, or snap any lab instrument
            </p>
            <p className="mt-1 max-w-md text-xs text-slate-600">
              Covers Physics, Chemistry, Instrumentation/ECE, and Bio Labs with grounded SOP steps and free fast 6-to-9 panel step-by-step illustrated poster sheets.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => sendQuestion(q)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-teal-600 hover:text-teal-800"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              {msg.role === "user" ? (
                <div className="max-w-[85%] space-y-2 rounded-2xl rounded-br-sm bg-slate-900 px-3.5 py-2.5 text-sm text-white">
                  {msg.imagePreview && (
                    <img
                      src={msg.imagePreview}
                      alt="Uploaded instrument"
                      className="max-h-40 rounded-lg object-cover"
                    />
                  )}
                  <p>{msg.text}</p>
                </div>
              ) : (
                <div className="w-full max-w-[95%] space-y-3 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-800">
                  {msg.error && <p className="text-xs text-red-700">{msg.error}</p>}

                  {msg.response && (
                    <>
                      {msg.response.hazardLocked ? (
                        <div className="flex items-start gap-2 text-red-900">
                          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
                          <p className="text-xs font-medium">{msg.response.answer}</p>
                        </div>
                      ) : (
                        <>
                          {/* Top metadata + honest grounding badge */}
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-500">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-slate-700">
                                {msg.response.classification.predictedLab} ({Math.round(msg.response.classification.confidence * 100)}%)
                              </span>
                              {msg.response.groundingSource && (
                                <span
                                  className={`rounded px-1.5 py-0.5 font-semibold ${
                                    msg.response.groundingSource === "rag_pdf"
                                      ? "bg-teal-100 text-teal-800"
                                      : msg.response.groundingSource === "hybrid_rag_plus_knowledge"
                                        ? "bg-indigo-100 text-indigo-800"
                                        : "bg-amber-100 text-amber-800"
                                  }`}
                                >
                                  {msg.response.groundingSource === "rag_pdf"
                                    ? "Grounded in Lab PDF"
                                    : msg.response.groundingSource === "hybrid_rag_plus_knowledge"
                                      ? "PDF + Lab Knowledge"
                                      : "General Lab Knowledge"}
                                </span>
                              )}
                            </div>
                            <span>{msg.response.generatedBy}</span>
                          </div>

                          {/* Identified Equipment Header */}
                          {msg.response.equipmentName && (
                            <div className="border-b border-slate-100 pb-2">
                              <div className="text-[11px] font-semibold uppercase tracking-wide text-teal-700">
                                Identified Instrument
                              </div>
                              <h4 className="text-base font-bold text-slate-900">
                                {msg.response.equipmentName}
                              </h4>
                            </div>
                          )}

                          {/* What It Is & Primary Use Grid */}
                          {(msg.response.whatIsIt || msg.response.primaryUse) && (
                            <div className="grid gap-2 sm:grid-cols-2">
                              {msg.response.whatIsIt && (
                                <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-2.5 text-xs">
                                  <div className="font-semibold text-slate-900">What is it?</div>
                                  <p className="mt-1 leading-relaxed text-slate-700">
                                    {msg.response.whatIsIt}
                                  </p>
                                </div>
                              )}
                              {msg.response.primaryUse && (
                                <div className="rounded-lg border border-cyan-200 bg-cyan-50/60 p-2.5 text-xs">
                                  <div className="font-semibold text-cyan-950">Primary use</div>
                                  <p className="mt-1 leading-relaxed text-cyan-900">
                                    {msg.response.primaryUse}
                                  </p>
                                </div>
                              )}
                            </div>
                          )}

                          {/* Concise overview when no What/Use block is shown */}
                          {!msg.response.whatIsIt && (
                            <p className="leading-relaxed text-slate-800">{msg.response.answer}</p>
                          )}

                          {/* Use Cases */}
                          {msg.response.useCases && msg.response.useCases.length > 0 && (
                            <div className="space-y-1 text-xs">
                              <div className="font-semibold text-slate-900">Key lab use cases</div>
                              <ul className="list-disc space-y-0.5 pl-4 text-slate-700">
                                {msg.response.useCases.map((uc, idx) => (
                                  <li key={idx}>{uc}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {/* Formulas & Governing Equations */}
                          {msg.response.formulas && msg.response.formulas.length > 0 && (
                            <div className="rounded-lg border border-indigo-200 bg-indigo-50/70 p-2.5 text-xs">
                              <div className="font-semibold text-indigo-950">
                                Key formulas &amp; equations
                              </div>
                              <div className="mt-1.5 space-y-1 font-mono text-[11px] text-indigo-900">
                                {msg.response.formulas.map((fm, idx) => (
                                  <div key={idx} className="rounded bg-white/80 px-2 py-1">
                                    {fm}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* End-to-End Operating SOP */}
                          <div className="space-y-1.5 border-t border-slate-100 pt-2.5">
                            <div className="text-xs font-semibold text-slate-900">
                              End-to-end operating SOP
                            </div>
                            <ol className="space-y-1.5 text-xs text-slate-700">
                              {msg.response.steps.map((step, i) => (
                                <li key={i} className="flex gap-2">
                                  <span className="font-mono font-semibold text-teal-700 tabular-nums shrink-0">
                                    {String(i + 1).padStart(2, "0")}.
                                  </span>
                                  <span>{step}</span>
                                </li>
                              ))}
                            </ol>
                          </div>

                          {/* Safety Tips */}
                          {msg.response.safetyTips && msg.response.safetyTips.length > 0 && (
                            <div className="rounded-lg border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs text-amber-950">
                              <div className="font-semibold">Safety precautions</div>
                              <ul className="mt-1 list-disc space-y-0.5 pl-4 text-amber-900">
                                {msg.response.safetyTips.map((tip, idx) => (
                                  <li key={idx}>{tip}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {msg.response.quickCheck && (
                            <div className="rounded-md bg-teal-50 px-3 py-2 text-xs text-teal-900">
                              <strong>Self-check:</strong> {msg.response.quickCheck}
                            </div>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
                            <div className="space-y-0.5">
                              {msg.response.citations.length > 0 ? (
                                msg.response.citations.slice(0, 2).map((c) => (
                                  <div key={c.chunkId}>
                                    <span className="font-mono font-semibold text-slate-700">{c.chunkId}</span>{" "}
                                    · {c.sourceDoc} ({c.pageRef})
                                  </div>
                                ))
                              ) : (
                                <span>No matching uploaded PDF page — answered from general lab textbook knowledge.</span>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                openVisualModal(
                                  msg.response?.equipmentName ||
                                    msg.response?.citations[0]?.instrument ||
                                    ""
                                )
                              }
                              className="text-xs font-semibold text-teal-700 underline-offset-2 hover:underline whitespace-nowrap shrink-0"
                            >
                              Draw 9:16 step image
                            </button>
                          </div>
                        </>
                      )}
                    </>
                  )}

                  {msg.visualGuide && (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold text-slate-900">
                            {msg.visualGuide.title}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {msg.text} · {msg.visualGuide.generatedBy}
                          </div>
                        </div>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => downloadVisual(msg.visualGuide!, "png")}
                            className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
                          >
                            <Download className="h-3 w-3" aria-hidden="true" />
                            Download PNG
                          </button>
                          {!msg.visualGuide.imageDataUrl && (
                            <button
                              type="button"
                              onClick={() => downloadVisual(msg.visualGuide!, "svg")}
                              className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                            >
                              SVG
                            </button>
                          )}
                        </div>
                      </div>

                      {msg.visualGuide.generationNote && (
                        <p className="text-[11px] text-amber-800">
                          {msg.visualGuide.generationNote}
                        </p>
                      )}

                      {msg.visualGuide.imageDataUrl ? (
                        <img
                          src={msg.visualGuide.imageDataUrl}
                          alt={msg.visualGuide.title}
                          className={`mx-auto rounded-lg border border-slate-200 ${
                            msg.visualGuide.aspectRatio === "9:16"
                              ? "max-h-[540px] w-auto"
                              : "w-full"
                          }`}
                        />
                      ) : (
                        <div
                          className={`mx-auto overflow-hidden rounded-lg border border-slate-200 bg-slate-50 ${
                            msg.visualGuide.aspectRatio === "9:16" ? "max-w-[360px]" : "w-full"
                          }`}
                          dangerouslySetInnerHTML={{ __html: msg.visualGuide.svgMarkup }}
                        />
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))
        )}

        {sending && (
          <div className="text-xs text-slate-500 animate-pulse">
            Reading instrument &amp; retrieving grounded SOP steps…
          </div>
        )}
        {generatingVisual && (
          <div className="rounded-lg border border-teal-200 bg-teal-50/70 px-3 py-2 text-xs font-medium text-teal-900">
            Drawing {panelCount}-panel animated setup &amp; test guide for{" "}
            <span className="font-semibold">{visualInstrumentName || "instrument"}</span>… You can switch tabs freely; your image keeps running in the background.
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Inline Illustrated Storyboard Builder */}
      {showVisualPicker && (
        <div className="border-t border-teal-200 bg-teal-50/60 p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold text-slate-900">
                Illustrated Step-by-Step Guide (Single Image, 6–9 Panels)
              </h3>
              <p className="text-[11px] text-slate-600">
                Free smaller models run first (no key needed for Pollinations Turbo/Flux). Attendance limit: 5/day.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowVisualPicker(false)}
              className="text-xs text-slate-500 hover:text-slate-900"
            >
              Close
            </button>
          </div>

          {attendance.length === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <span>Check in Attendance first to unlock your 5 daily illustrated SOP sheets.</span>
              <button
                type="button"
                onClick={onSwitchToAttendance}
                className="font-semibold text-amber-950 underline underline-offset-2 whitespace-nowrap"
              >
                Open Attendance
              </button>
            </div>
          ) : (
            <div className="grid gap-2 sm:grid-cols-2">
              <select
                value={selectedStudent?.id ?? ""}
                onChange={(e) => onSelectActiveStudentId(e.target.value)}
                aria-label="Student for illustrated SOP poster"
                className="rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-900"
              >
                {attendance.map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.name} ({student.rollNo}) · {Math.max(0, student.visualQuotaLimit - student.visualQuotaUsed)}/{student.visualQuotaLimit} left
                  </option>
                ))}
              </select>

              <div className="flex gap-2">
                <select
                  value={aspectRatio}
                  onChange={(e) => setAspectRatio(e.target.value as "9:16" | "16:9")}
                  className="flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900"
                >
                  <option value="9:16">9:16 Vertical (Mobile)</option>
                  <option value="16:9">16:9 Landscape</option>
                </select>
                <select
                  value={panelCount}
                  onChange={(e) => setPanelCount(Number(e.target.value) as 6 | 9)}
                  className="flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900"
                >
                  <option value={9}>9 Panels (3×3)</option>
                  <option value={6}>6 Panels (2×3)</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-medium text-slate-700">
                  Image model
                </label>
                <select
                  value={imageProvider}
                  onChange={(e) => setImageProvider(e.target.value as ImageProvider)}
                  className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900"
                >
                  <option value="auto">Auto (Free chain: Pollinations Turbo → HF/CF → Gemini → Instant SVG)</option>
                  <option value="pollinations-turbo">Pollinations Turbo — Free (1 img / 45s per IP, faster w/ key)</option>
                  <option value="pollinations-flux">Pollinations Flux — Free Detailed (1 img / 45s per IP)</option>
                  <option value="huggingface-schnell">Hugging Face FLUX.1-schnell — Free w/ HF_TOKEN</option>
                  <option value="cloudflare-flux">Cloudflare Workers AI FLUX — Free w/ CF Env Vars</option>
                  <option value="gemini-image">Gemini 3.1 Flash Lite Image — Paid Key Only</option>
                  <option value="svg-only">Instant SVG Sheet — Offline / Zero Latency</option>
                </select>
                <p className="mt-1 text-[10px] text-slate-500">
                  Custom prompts are passed to every provider. If Pollinations hits its 45s free rate limit, LABLOOP switches immediately to the next configured model or your tailored SVG sheet.
                </p>
              </div>

              <div className="sm:col-span-2 space-y-1.5">
                <label className="block text-[11px] font-semibold text-slate-800">
                  Which instrument do you want to set up, operate &amp; test?
                </label>
                <div className="relative flex items-center">
                  <input
                    type="text"
                    value={visualInstrumentName}
                    onChange={(e) => setVisualInstrumentName(e.target.value)}
                    placeholder="Type exact instrument name (e.g. Tektronix TBS1052B CRO, Spectrometer, Fluke DMM)"
                    className="w-full rounded-md border border-teal-300 bg-white py-2 pl-2.5 pr-8 text-xs font-medium text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                  {visualInstrumentName && (
                    <button
                      type="button"
                      onClick={() => setVisualInstrumentName("")}
                      aria-label="Clear instrument name"
                      className="absolute right-2 text-slate-400 hover:text-slate-700"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {INSTRUMENT_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setVisualInstrumentName(preset)}
                      className={`rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                        visualInstrumentName === preset
                          ? "border-teal-700 bg-teal-700 text-white"
                          : "border-slate-200 bg-white text-slate-700 hover:border-teal-600 hover:text-teal-800"
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="sm:col-span-2 space-y-1">
                <label className="block text-[11px] font-semibold text-slate-800">
                  Custom prompt / exact steps to draw
                </label>
                <div className="flex gap-1.5">
                  <div className="relative flex min-w-0 flex-1 items-center">
                    <input
                      type="text"
                      value={visualTaskPrompt}
                      onChange={(e) => setVisualTaskPrompt(e.target.value)}
                      placeholder="e.g. Show 1 kHz probe compensation, phase shift check, and safe shutdown"
                      className="w-full rounded-md border border-slate-300 bg-white py-2 pl-2.5 pr-8 text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
                    />
                    {visualTaskPrompt && (
                      <button
                        type="button"
                        onClick={() => setVisualTaskPrompt("")}
                        aria-label="Clear custom prompt"
                        className="absolute right-2 text-slate-400 hover:text-slate-700"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={visualVoice.toggle}
                    aria-label="Speak visual prompt"
                    className={`rounded-md border px-2.5 py-2 shrink-0 ${
                      visualVoice.listening
                        ? "border-red-600 bg-red-600 text-white"
                        : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {visualVoice.listening ? (
                      <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <Mic className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {visualVoice.notice && <p className="text-[11px] text-amber-800">{visualVoice.notice}</p>}
          {visualError && <p className="text-xs text-red-700">{visualError}</p>}

          <div className="flex justify-end">
            <button
              type="button"
              disabled={generatingVisual || attendance.length === 0}
              onClick={handleGenerateVisual}
              className="rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-40 whitespace-nowrap"
            >
              {generatingVisual
                ? "Drawing illustrated guide…"
                : `Draw ${aspectRatio} (${panelCount} panels)`}
            </button>
          </div>
        </div>
      )}

      {/* Attached Photo Preview Strip */}
      {photoPreview && (
        <div className="flex items-center gap-3 border-t border-slate-200 bg-slate-50 px-4 py-2">
          <img
            src={photoPreview}
            alt="Attached instrument"
            className="h-10 w-14 rounded border border-slate-200 object-cover"
          />
          <span className="flex-1 truncate text-xs text-slate-600">
            Instrument photo ready — ask a question or press Send
          </span>
          <button
            type="button"
            onClick={() => {
              setPhotoPreview(null);
              setPhotoMimeType(undefined);
            }}
            aria-label="Remove photo"
            className="text-slate-500 hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {chatVoice.notice && (
        <div className="border-t border-amber-200 bg-amber-50 px-4 py-1.5 text-xs text-amber-900">
          {chatVoice.notice}
        </div>
      )}

      {/* Composer with Upload + Live Camera Capture + Voice Command + Send */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendQuestion();
        }}
        className="flex items-center gap-1.5 border-t border-slate-200 bg-white p-3"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(e) => handleFileChange(e.target.files?.[0])}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          title="Upload image"
          aria-label="Upload instrument image"
          className="rounded-lg border border-slate-300 bg-white p-2 text-slate-700 hover:bg-slate-50 shrink-0"
        >
          <Upload className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => setCameraOpen(true)}
          title="Capture with camera"
          aria-label="Capture instrument photo with camera"
          className="rounded-lg border border-slate-300 bg-white p-2 text-slate-700 hover:bg-slate-50 shrink-0"
        >
          <Camera className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={chatVoice.toggle}
          title="Voice command"
          aria-label={chatVoice.listening ? "Stop voice command" : "Start voice command"}
          className={`rounded-lg border p-2 shrink-0 ${
            chatVoice.listening
              ? "border-red-600 bg-red-600 text-white"
              : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
          }`}
        >
          {chatVoice.listening ? (
            <MicOff className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Mic className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask by voice, text, or snap any instrument…"
          className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:bg-white focus:outline-none"
        />
        <button
          type="submit"
          disabled={sending || (!input.trim() && !photoPreview)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-40 whitespace-nowrap shrink-0"
        >
          <Send className="h-3.5 w-3.5" aria-hidden="true" />
          Ask
        </button>
      </form>
    </div>
  );
}
