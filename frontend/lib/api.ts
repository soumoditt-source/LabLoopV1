/**
 * @file src/lib/api.ts
 * @description Typed fetch client wrapping all `/api/*` backend endpoints
 * (health, state hydration, attendance, SOP chunk & multi-PDF upload, vector
 * status, helper chat, visual posters, triage intake/tree, and ticket updates).
 * Author: Team Fullstack Shinobi
 */

import type {
  Asset,
  AttendanceEntry,
  Citation,
  HelperAnswerResponse,
  ImageProvider,
  InstrumentClass,
  IntakeResponse,
  LabDepartment,
  LabSession,
  MlMetrics,
  ProviderMode,
  StepLog,
  Technician,
  Ticket,
  TicketStatus,
  TreeResponse,
  VisualGuide,
} from "../types.ts";

export interface StreamPayload {
  eventType: string;
  tickets?: Ticket[];
  technicians?: Technician[];
  assets?: Asset[];
  session?: LabSession;
  attendance?: AttendanceEntry[];
  mlMetrics?: MlMetrics;
  timestamp: string;
}

export async function fetchHealth(): Promise<{
  ok: boolean;
  runtime?: string;
  storageMode: string;
  ml: MlMetrics;
  providers: {
    geminiConfigured: boolean;
    mistralConfigured: boolean;
    openRouterConfigured: boolean;
  };
}> {
  const res = await fetch("/api/health");
  if (!res.ok) throw new Error("Unable to reach LABLOOP server");
  return res.json();
}

export async function fetchInitialState(): Promise<{
  assets: Asset[];
  technicians: Technician[];
  tickets: Ticket[];
  session: LabSession;
  attendance: AttendanceEntry[];
  mlMetrics: MlMetrics;
}> {
  const [assetsRes, ticketsRes, attendanceRes, mlRes] = await Promise.all([
    fetch("/api/assets"),
    fetch("/api/tickets"),
    fetch("/api/attendance"),
    fetch("/api/ml/metrics"),
  ]);
  if (!assetsRes.ok || !ticketsRes.ok || !attendanceRes.ok) {
    throw new Error("Failed to load initial lab records");
  }
  const assetsData = await assetsRes.json();
  const ticketsData = await ticketsRes.json();
  const attendanceData = await attendanceRes.json();
  const mlData = mlRes.ok ? await mlRes.json() : { metrics: null };
  return {
    assets: assetsData.assets ?? [],
    technicians: ticketsData.technicians ?? [],
    tickets: ticketsData.tickets ?? [],
    session: attendanceData.session,
    attendance: attendanceData.attendance ?? [],
    mlMetrics: mlData.metrics,
  };
}

export async function updateLabSession(
  patch: Partial<Omit<LabSession, "id" | "updatedAt">>
): Promise<{ session: LabSession }> {
  const res = await fetch("/api/session", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Failed to save session" }));
    throw new Error(err.error || "Failed to save session");
  }
  return res.json();
}

export async function submitAttendance(payload: {
  name: string;
  rollNo: string;
  branch: string;
  labName: LabDepartment;
}): Promise<{ entry: AttendanceEntry; attendance: AttendanceEntry[] }> {
  const res = await fetch("/api/attendance", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Failed to submit attendance" }));
    throw new Error(err.error || "Failed to submit attendance");
  }
  return res.json();
}

export async function addCustomSop(payload: {
  lab: LabDepartment;
  instrument: string;
  topic: string;
  sourceDoc: string;
  section: string;
  content: string;
  procedureSteps?: string[];
  symptomKeywords?: string[];
}): Promise<{ chunkId: string; mlMetrics: MlMetrics }> {
  const res = await fetch("/api/sop", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Failed to add SOP" }));
    throw new Error(err.error || "Failed to add SOP");
  }
  return res.json();
}

export interface VectorStatusInfo {
  mode: "upstash-vector" | "qdrant-cloud" | "local-vector";
  collection: string;
  vectorCount: number;
  dimension: number;
  embeddingModel: string;
  qdrantConfigured: boolean;
  upstashConfigured: boolean;
  qdrantEndpointHost: string | null;
  upstashEndpointHost: string | null;
  lastSyncedAt: string | null;
  lastError: string | null;
}

export async function fetchVectorStatus(): Promise<{
  vector: VectorStatusInfo;
  mlMetrics: MlMetrics;
}> {
  const res = await fetch("/api/vector/status");
  if (!res.ok) throw new Error("Unable to read vector database status");
  return res.json();
}

export async function uploadSopPdf(payload: {
  files: File[];
  lab: LabDepartment;
  instrument?: string;
}): Promise<{
  uploadedFile: string;
  filesIndexed: number;
  pagesProcessed: number;
  chunksIndexed: number;
  fileResults: Array<{
    fileName: string;
    pagesProcessed: number;
    chunksIndexed: number;
    skippedReason?: string;
  }>;
  vectorSync: {
    backend: "upstash-vector" | "qdrant-cloud" | "local-vector";
    upserted: number;
    error?: string;
  };
  vectorStatus: VectorStatusInfo;
  mlMetrics: MlMetrics;
}> {
  const form = new FormData();
  for (const f of payload.files) {
    form.append("files", f);
  }
  form.append("lab", payload.lab);
  if (payload.instrument?.trim()) {
    form.append("instrument", payload.instrument.trim());
  }
  const res = await fetch("/api/sop/upload-pdf", {
    method: "POST",
    body: form,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "PDF upload failed" }));
    throw new Error(err.error || "PDF upload failed");
  }
  return res.json();
}

export async function askInstrumentHelper(payload: {
  question: string;
  labFilter?: LabDepartment;
  imageBase64?: string;
  imageMimeType?: string;
  mode: ProviderMode;
}): Promise<HelperAnswerResponse> {
  const res = await fetch("/api/helper/ask", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Helper request failed" }));
    throw new Error(err.error || "Helper request failed");
  }
  return res.json();
}

export async function generateVisualGuide(payload: {
  studentId: string;
  studentProfile?: AttendanceEntry;
  instrumentName?: string;
  taskPrompt: string;
  labFilter?: LabDepartment;
  aspectRatio: "9:16" | "16:9";
  panelCount: 6 | 9;
  imageProvider?: ImageProvider;
  mode: ProviderMode;
}): Promise<{
  guide: VisualGuide;
  student: AttendanceEntry;
  remaining: number;
  attendance: AttendanceEntry[];
}> {
  const res = await fetch("/api/helper/visual-guide", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Visual guide failed" }));
    throw new Error(err.error || "Visual guide failed");
  }
  return res.json();
}

export async function submitIntake(payload: {
  assetId: string;
  symptomText: string;
  imageBase64?: string;
  imageMimeType?: string;
  sampleId?: string;
  visionTags?: string[];
  mode: ProviderMode;
}): Promise<IntakeResponse> {
  const res = await fetch("/api/triage/intake", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Intake request failed" }));
    throw new Error(err.error || "Intake request failed");
  }
  return res.json();
}

export async function requestDiagnosticTree(payload: {
  assetId: string;
  symptomText: string;
  instrumentClass: InstrumentClass;
  answers: Array<{ questionId: string; question: string; answer: string }>;
  visionTags?: string[];
  mode: ProviderMode;
  sampleId?: string;
}): Promise<TreeResponse> {
  const res = await fetch("/api/triage/tree", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Diagnostic tree request failed" }));
    throw new Error(err.error || "Diagnostic tree request failed");
  }
  return res.json();
}

export async function createOrMergeTicket(payload: {
  assetId: string;
  instrumentClass: InstrumentClass;
  symptomText: string;
  imageUrl?: string;
  stepsTried: StepLog[];
  clarifications: Array<{ question: string; answer: string }>;
  citations: Citation[];
  hazardTriggered?: boolean;
  hazardKeywords?: string[];
  reportedBy?: string;
  generatedBy?: string;
}): Promise<{ ticket: Ticket; merged: boolean; message: string }> {
  const res = await fetch("/api/tickets", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Ticket creation failed" }));
    throw new Error(err.error || "Ticket creation failed");
  }
  return res.json();
}

export async function updateTicket(
  ticketId: string,
  patch: {
    status?: TicketStatus;
    repairNote?: string;
    updatedBy?: string;
    ticketSnapshot?: Ticket;
  }
): Promise<{ ticket: Ticket }> {
  const res = await fetch(`/api/tickets/${encodeURIComponent(ticketId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: "Ticket update failed" }));
    throw new Error(err.error || "Ticket update failed");
  }
  return res.json();
}

export async function resetDemoData(): Promise<void> {
  const res = await fetch("/api/demo/reset", { method: "POST" });
  if (!res.ok) throw new Error("Failed to reset demo records");
}
