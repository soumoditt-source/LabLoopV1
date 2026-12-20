/**
 * @file server/schemas/diagnosticSchema.ts
 * @description Shared Zod schemas and TypeScript types enforcing strict data
 * contracts across intake requests, diagnostic trees, safety verdicts, tickets,
 * attendance records, and custom SOP entries. Prevents malformed AI output from
 * ever reaching the frontend.
 * Author: Team Fullstack Shinobi
 */

import { z } from "zod";

export const LabDepartmentEnum = z.enum([
  "Physics Lab",
  "Chemistry Lab",
  "Instrumentation & ECE Lab",
  "Bio Lab",
]);
export type LabDepartment = z.infer<typeof LabDepartmentEnum>;

export const InstrumentClassEnum = z.enum([
  "oscilloscope",
  "dc_power_supply",
  "function_generator",
  "multimeter",
  "spectrometer",
  "vernier_screw",
  "titration_burette",
  "ph_meter",
  "analytical_balance",
  "compound_microscope",
  "centrifuge",
  "micropipette",
  "unknown",
]);
export type InstrumentClass = z.infer<typeof InstrumentClassEnum>;

export const TicketStatusEnum = z.enum([
  "OPEN",
  "ESCALATED_HAZARD",
  "ASSIGNED",
  "IN_PROGRESS",
  "RESOLVED",
]);
export type TicketStatus = z.infer<typeof TicketStatusEnum>;

export const PriorityEnum = z.enum(["URGENT", "HIGH", "NORMAL", "LOW"]);
export type Priority = z.infer<typeof PriorityEnum>;

export const ProviderModeEnum = z.enum(["live", "replay"]);
export type ProviderMode = z.infer<typeof ProviderModeEnum>;

export const CitationSchema = z.object({
  chunkId: z.string(),
  lab: z.string().optional(),
  instrument: z.string().optional(),
  sourceDoc: z.string(),
  section: z.string(),
  pageRef: z.string(),
  pendingManualUpload: z.boolean().default(false),
  disclaimer: z.string().optional(),
  score: z.number().optional(),
});
export type Citation = z.infer<typeof CitationSchema>;

export const SafetyResultSchema = z.object({
  triggered: z.boolean(),
  stage: z.enum(["PRE_AI", "POST_AI"]),
  matchedKeywords: z.array(z.string()),
  matchedSource: z.array(z.enum(["text", "visionFlags", "aiOutput", "samplePreset"])),
  reason: z.string(),
  actionRequired: z.string(),
});
export type SafetyResult = z.infer<typeof SafetyResultSchema>;

export const ClarificationQuestionSchema = z.object({
  id: z.string(),
  question: z.string(),
  options: z.array(z.string()).min(2).max(4),
});
export type ClarificationQuestion = z.infer<typeof ClarificationQuestionSchema>;

export const TreeNodeSchema = z.object({
  id: z.string(),
  title: z.string(),
  instruction: z.string(),
  checkPrompt: z.string(),
  yesLabel: z.string().default("Yes"),
  noLabel: z.string().default("No"),
  yesNext: z.string().nullable(),
  noNext: z.string().nullable(),
  outcomeIfYes: z.enum(["RESOLVED", "CONTINUE", "ESCALATE"]).optional(),
  outcomeIfNo: z.enum(["RESOLVED", "CONTINUE", "ESCALATE"]).optional(),
  citation: CitationSchema,
});
export type TreeNode = z.infer<typeof TreeNodeSchema>;

export const DiagnosticTreeSchema = z.object({
  treeId: z.string(),
  instrumentClass: InstrumentClassEnum,
  faultSummary: z.string(),
  startNodeId: z.string(),
  nodes: z.array(TreeNodeSchema).min(2).max(6),
  generatedBy: z.enum(["gemini-helium", "mistral", "openrouter", "offline-replay"]),
  isFallback: z.boolean().default(false),
  providerNote: z.string().optional(),
});
export type DiagnosticTree = z.infer<typeof DiagnosticTreeSchema>;

export const FaultMemoryAlertSchema = z.object({
  triggered: z.boolean(),
  priorCount: z.number().int().min(0),
  threshold: z.number().int().min(1),
  summary: z.string(),
  pattern: z.string().optional(),
  priorIncidents: z.array(
    z.object({
      id: z.string(),
      date: z.string(),
      symptom: z.string(),
      resolution: z.string(),
    })
  ),
});
export type FaultMemoryAlert = z.infer<typeof FaultMemoryAlertSchema>;

export const TechnicianMatchSchema = z.object({
  technicianId: z.string(),
  name: z.string(),
  role: z.string(),
  skills: z.array(z.string()),
  available: z.boolean(),
  activeTickets: z.number().int().min(0),
  score: z.number(),
  breakdown: z.object({
    skillMatch: z.number(),
    skillWeighted: z.number(),
    availability: z.number(),
    availabilityWeighted: z.number(),
    workloadPenalty: z.number(),
    activeTickets: z.number().int().min(0),
  }),
  rationale: z.string(),
});
export type TechnicianMatch = z.infer<typeof TechnicianMatchSchema>;

export const LabSessionSchema = z.object({
  id: z.string(),
  isOpen: z.boolean(),
  labName: LabDepartmentEnum,
  date: z.string(),
  timeSlot: z.string(),
  inChargeName: z.string(),
  courseCode: z.string().default(""),
  experimentTitle: z.string().default(""),
  updatedAt: z.string(),
});
export type LabSession = z.infer<typeof LabSessionSchema>;

export const AttendanceEntrySchema = z.object({
  id: z.string(),
  name: z.string().trim().min(2).max(120),
  rollNo: z.string().trim().min(2).max(40),
  branch: z.string().trim().min(2).max(60),
  labName: LabDepartmentEnum,
  date: z.string(),
  timeSlot: z.string(),
  sessionId: z.string(),
  timestamp: z.string(),
  visualQuotaUsed: z.number().int().min(0).max(5),
  visualQuotaLimit: z.number().int().default(5),
});
export type AttendanceEntry = z.infer<typeof AttendanceEntrySchema>;

export const AttendanceCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  rollNo: z.string().trim().min(2).max(40),
  branch: z.string().trim().min(2).max(60),
  labName: LabDepartmentEnum,
});

export const IntakeRequestSchema = z.object({
  assetId: z.string().trim().min(2).max(64),
  symptomText: z.string().trim().min(2).max(1200),
  imageBase64: z.string().optional(),
  imageMimeType: z.string().optional(),
  sampleId: z.string().optional(),
  visionTags: z.array(z.string()).default([]),
  mode: ProviderModeEnum.default("live"),
});
export type IntakeRequest = z.infer<typeof IntakeRequestSchema>;

export const DiagnosticRequestSchema = z.object({
  assetId: z.string().trim().min(2).max(64),
  symptomText: z.string().trim().min(2).max(1200),
  instrumentClass: InstrumentClassEnum,
  answers: z
    .array(
      z.object({
        questionId: z.string(),
        question: z.string(),
        answer: z.string(),
      })
    )
    .length(2),
  visionTags: z.array(z.string()).default([]),
  mode: ProviderModeEnum.default("live"),
  sampleId: z.string().optional(),
});
export type DiagnosticRequest = z.infer<typeof DiagnosticRequestSchema>;

export const StepLogSchema = z.object({
  nodeId: z.string(),
  title: z.string(),
  answer: z.enum(["YES", "NO"]),
  citationId: z.string(),
  timestamp: z.string(),
});
export type StepLog = z.infer<typeof StepLogSchema>;

export const TicketCreateRequestSchema = z.object({
  assetId: z.string().trim().min(2).max(64),
  instrumentClass: InstrumentClassEnum,
  symptomText: z.string().trim().min(2).max(1200),
  imageUrl: z.string().optional(),
  stepsTried: z.array(StepLogSchema).default([]),
  clarifications: z
    .array(
      z.object({
        question: z.string(),
        answer: z.string(),
      })
    )
    .default([]),
  citations: z.array(CitationSchema).default([]),
  hazardTriggered: z.boolean().default(false),
  hazardKeywords: z.array(z.string()).default([]),
  reportedBy: z.string().default("Student Bench"),
  generatedBy: z.string().default("deterministic-engine"),
});
export type TicketCreateRequest = z.infer<typeof TicketCreateRequestSchema>;

export const TicketUpdateSchema = z.object({
  status: TicketStatusEnum.optional(),
  repairNote: z.string().trim().max(800).optional(),
  updatedBy: z.string().trim().max(100).optional(),
});
export type TicketUpdate = z.infer<typeof TicketUpdateSchema>;

export const SopChunkInputSchema = z.object({
  lab: LabDepartmentEnum,
  instrument: z.string().trim().min(2).max(80),
  instrumentClass: InstrumentClassEnum.default("unknown"),
  topic: z.string().trim().min(2).max(100),
  sourceDoc: z.string().trim().min(2).max(160),
  section: z.string().trim().min(2).max(120),
  pageRef: z.string().trim().min(1).max(80).default("custom_upload"),
  content: z.string().trim().min(10).max(1200),
  quickCheck: z.string().trim().min(4).max(200).default("Verify step before proceeding."),
  procedureSteps: z.array(z.string().trim().min(3)).min(1).max(12).optional(),
  symptomKeywords: z.array(z.string()).default([]),
});

export const AssetSchema = z.object({
  id: z.string(),
  name: z.string(),
  model: z.string(),
  labRoom: z.string(),
  instrumentClass: InstrumentClassEnum,
  status: z.enum(["Operational", "Reported Fault", "Hazard Lockout"]),
  manualAvailable: z.boolean(),
  manualRef: z.string(),
  serialNumber: z.string(),
  history: z.array(
    z.object({
      id: z.string(),
      date: z.string(),
      symptom: z.string(),
      resolution: z.string(),
      technicianName: z.string(),
    })
  ),
});
export type Asset = z.infer<typeof AssetSchema>;

export const TechnicianSchema = z.object({
  id: z.string(),
  name: z.string(),
  role: z.string(),
  skills: z.array(z.string()),
  available: z.boolean(),
  activeTickets: z.number().int().min(0),
  location: z.string(),
});
export type Technician = z.infer<typeof TechnicianSchema>;

export const TicketSchema = z.object({
  id: z.string(),
  assetId: z.string(),
  assetName: z.string(),
  labRoom: z.string(),
  instrumentClass: InstrumentClassEnum,
  symptomText: z.string(),
  imageUrl: z.string().optional(),
  status: TicketStatusEnum,
  priority: PriorityEnum,
  hazardTriggered: z.boolean(),
  hazardKeywords: z.array(z.string()),
  repeatFaultAlert: FaultMemoryAlertSchema,
  stepsTried: z.array(StepLogSchema),
  clarifications: z.array(
    z.object({
      question: z.string(),
      answer: z.string(),
    })
  ),
  citations: z.array(CitationSchema),
  assignedTechnician: TechnicianMatchSchema,
  mergedReportsCount: z.number().int().min(1),
  mergedNotes: z.array(
    z.object({
      text: z.string(),
      reportedBy: z.string(),
      timestamp: z.string(),
    })
  ),
  repairNotes: z.array(
    z.object({
      text: z.string(),
      author: z.string(),
      timestamp: z.string(),
    })
  ),
  generatedBy: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Ticket = z.infer<typeof TicketSchema>;
