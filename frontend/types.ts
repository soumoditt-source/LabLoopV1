/**
 * @file src/types.ts
 * @description Frontend TypeScript interfaces mirroring the Express REST API
 * contracts for lab assets, technicians, tickets, attendance sessions, ML metrics,
 * visual SOP posters, and AI provider modes.
 * Author: Team Fullstack Shinobi
 */

export type LabDepartment =
  | "Physics Lab"
  | "Chemistry Lab"
  | "Instrumentation & ECE Lab"
  | "Bio Lab";

export const LAB_DEPARTMENTS: LabDepartment[] = [
  "Physics Lab",
  "Chemistry Lab",
  "Instrumentation & ECE Lab",
  "Bio Lab",
];

export type InstrumentClass =
  | "oscilloscope"
  | "dc_power_supply"
  | "function_generator"
  | "multimeter"
  | "spectrometer"
  | "vernier_screw"
  | "titration_burette"
  | "ph_meter"
  | "analytical_balance"
  | "compound_microscope"
  | "centrifuge"
  | "micropipette"
  | "unknown";

export type TicketStatus =
  | "OPEN"
  | "ESCALATED_HAZARD"
  | "ASSIGNED"
  | "IN_PROGRESS"
  | "RESOLVED";

export type Priority = "URGENT" | "HIGH" | "NORMAL" | "LOW";
export type ProviderMode = "live" | "replay";

export interface Citation {
  chunkId: string;
  lab?: string;
  instrument?: string;
  sourceDoc: string;
  section: string;
  pageRef: string;
  pendingManualUpload: boolean;
  disclaimer?: string;
  score?: number;
}

export interface SafetyResult {
  triggered: boolean;
  stage: "PRE_AI" | "POST_AI";
  matchedKeywords: string[];
  matchedSource: string[];
  reason: string;
  actionRequired: string;
}

export interface ClarificationQuestion {
  id: string;
  question: string;
  options: string[];
}

export interface TreeNode {
  id: string;
  title: string;
  instruction: string;
  checkPrompt: string;
  yesLabel: string;
  noLabel: string;
  yesNext: string | null;
  noNext: string | null;
  outcomeIfYes?: "RESOLVED" | "CONTINUE" | "ESCALATE";
  outcomeIfNo?: "RESOLVED" | "CONTINUE" | "ESCALATE";
  citation: Citation;
}

export interface DiagnosticTree {
  treeId: string;
  instrumentClass: InstrumentClass;
  faultSummary: string;
  startNodeId: string;
  nodes: TreeNode[];
  generatedBy: "gemini-helium" | "mistral" | "openrouter" | "offline-replay";
  isFallback: boolean;
  providerNote?: string;
}

export interface FaultMemoryAlert {
  triggered: boolean;
  priorCount: number;
  threshold: number;
  summary: string;
  pattern?: string;
  priorIncidents: Array<{
    id: string;
    date: string;
    symptom: string;
    resolution: string;
  }>;
}

export interface TechnicianMatch {
  technicianId: string;
  name: string;
  role: string;
  skills: string[];
  available: boolean;
  activeTickets: number;
  score: number;
  breakdown: {
    skillMatch: number;
    skillWeighted: number;
    availability: number;
    availabilityWeighted: number;
    workloadPenalty: number;
    activeTickets: number;
  };
  rationale: string;
}

export interface StepLog {
  nodeId: string;
  title: string;
  answer: "YES" | "NO";
  citationId: string;
  timestamp: string;
}

export interface LabSession {
  id: string;
  isOpen: boolean;
  labName: LabDepartment;
  date: string;
  timeSlot: string;
  inChargeName: string;
  courseCode: string;
  experimentTitle: string;
  updatedAt: string;
}

export interface AttendanceEntry {
  id: string;
  name: string;
  rollNo: string;
  branch: string;
  labName: LabDepartment;
  date: string;
  timeSlot: string;
  sessionId: string;
  timestamp: string;
  visualQuotaUsed: number;
  visualQuotaLimit: number;
}

export interface MlMetrics {
  algorithm: string;
  indexedChunks: number;
  vocabularySize: number;
  labsCovered: string[];
  trainedAt: string;
}

export interface LabClassification {
  predictedLab: string;
  predictedInstrumentClass: InstrumentClass;
  confidence: number;
  labScores: Array<{ lab: string; probability: number }>;
}

export type ImageProvider =
  | "auto"
  | "pollinations-turbo"
  | "pollinations-flux"
  | "huggingface-schnell"
  | "cloudflare-flux"
  | "gemini-image"
  | "svg-only";

export interface VisualGuide {
  title: string;
  lab: string;
  instrument: string;
  studentName: string;
  taskPrompt: string;
  aspectRatio: "9:16" | "16:9";
  panelCount: 6 | 9;
  imageProvider?: ImageProvider;
  frames: Array<{
    frameNumber: number;
    title: string;
    action: string;
    safetyNote: string;
  }>;
  svgMarkup: string;
  imageDataUrl?: string;
  sourceChunks: Array<{ chunkId: string; sourceDoc: string; pageRef: string }>;
  guardrailsApplied: string[];
  generatedBy: string;
  generationNote?: string;
}

export interface HelperAnswerResponse {
  hazardLocked: boolean;
  safety: SafetyResult;
  equipmentName?: string;
  whatIsIt?: string;
  primaryUse?: string;
  useCases?: string[];
  formulas?: string[];
  safetyTips?: string[];
  groundingSource?: "rag_pdf" | "hybrid_rag_plus_knowledge" | "general_lab_knowledge";
  answer: string;
  steps: string[];
  quickCheck?: string;
  citations: Citation[];
  classification: LabClassification;
  mlMetrics?: MlMetrics;
  generatedBy: string;
  isFallback?: boolean;
}

export interface Asset {
  id: string;
  name: string;
  model: string;
  labRoom: string;
  instrumentClass: InstrumentClass;
  status: "Operational" | "Reported Fault" | "Hazard Lockout";
  manualAvailable: boolean;
  manualRef: string;
  serialNumber: string;
  history: Array<{
    id: string;
    date: string;
    symptom: string;
    resolution: string;
    technicianName: string;
  }>;
}

export interface Technician {
  id: string;
  name: string;
  role: string;
  skills: string[];
  available: boolean;
  activeTickets: number;
  location: string;
}

export interface Ticket {
  id: string;
  assetId: string;
  assetName: string;
  labRoom: string;
  instrumentClass: InstrumentClass;
  symptomText: string;
  imageUrl?: string;
  status: TicketStatus;
  priority: Priority;
  hazardTriggered: boolean;
  hazardKeywords: string[];
  repeatFaultAlert: FaultMemoryAlert;
  stepsTried: StepLog[];
  clarifications: Array<{ question: string; answer: string }>;
  citations: Citation[];
  assignedTechnician: TechnicianMatch;
  mergedReportsCount: number;
  mergedNotes: Array<{
    text: string;
    reportedBy: string;
    timestamp: string;
  }>;
  repairNotes: Array<{
    text: string;
    author: string;
    timestamp: string;
  }>;
  generatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface IntakeResponse {
  status: "HAZARD_LOCKED" | "NEEDS_CLARIFICATION";
  asset: Asset | null;
  instrumentClass: InstrumentClass;
  detectedSummary?: string;
  visionTags?: string[];
  questions?: ClarificationQuestion[];
  safety: SafetyResult;
  faultMemory: FaultMemoryAlert;
  citations: Citation[];
  escalatedTicket?: Ticket;
  generatedBy: string;
  isFallback: boolean;
  providerNote?: string;
}

export interface TreeResponse {
  status: "HAZARD_LOCKED" | "TREE_READY";
  tree?: DiagnosticTree;
  safety: SafetyResult;
  faultMemory?: FaultMemoryAlert;
  citations?: Citation[];
  escalatedTicket?: Ticket;
}
