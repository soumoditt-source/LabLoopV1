/**
 * @file server/routes/admin.ts
 * @description Express router for Lab In-Charge administration:
 * live session open/close, attendance check-in & listing, real `.xlsx` Excel
 * spreadsheet export (via SheetJS/`xlsx`), ML index metrics, and live SOP chunk
 * ingestion that retrains the local RAG classifier immediately.
 */

import { Router } from "express";
import path from "node:path";
import multer from "multer";
import { extractText } from "unpdf";
import * as XLSX from "xlsx";
import { z } from "zod";
import {
  addCustomSopChunk,
  addCustomSopChunksBatch,
  detectInstrumentClassFromContent,
  detectLabFromContent,
  getAllSopChunks,
  getMlMetrics,
  getVectorStatus,
  searchSopVectors,
} from "../../ml-model/ragRetriever.ts";
import {
  AttendanceCreateSchema,
  InstrumentClassEnum,
  LabDepartmentEnum,
  SopChunkInputSchema,
} from "../schemas/diagnosticSchema.ts";
import type { IndexedSopChunk } from "../../ml-model/mlEngine.ts";
import { store } from "../store.ts";

export const adminRouter = Router();

const MAX_PDF_BYTES = 20 * 1024 * 1024;
const MAX_PDF_PAGES = 60;
const CHUNK_WORD_TARGET = 350;
const CHUNK_WORD_OVERLAP = 50;

const pdfUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PDF_BYTES },
});

function sanitizePdfName(rawName: string): string {
  const base = path.basename(rawName || "uploaded_manual.pdf");
  const cleaned = base.replace(/[^a-zA-Z0-9._ -]/g, "_").trim();
  return cleaned.length > 0 ? cleaned.slice(0, 120) : "uploaded_manual.pdf";
}

// Instrument class inference lives in `ragRetriever.ts` (shared across server modules).

function extractKeywords(text: string): string[] {
  const stop = new Set([
    "the", "and", "for", "with", "that", "this", "from", "are", "not", "but",
    "you", "your", "have", "has", "was", "were", "will", "can", "into", "then",
    "when", "where", "what", "which", "while", "how", "all", "any", "page",
    "manual", "figure", "section", "table", "note", "warning", "press", "using",
  ]);
  const counts = new Map<string, number>();
  const words = text.toLowerCase().replace(/[^a-z0-9]+/g, " ").split(/\s+/);
  for (const w of words) {
    if (w.length < 3 || stop.has(w) || /^\d+$/.test(w)) continue;
    counts.set(w, (counts.get(w) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12)
    .map(([word]) => word);
}

function splitWordsOverlapping(text: string): string[] {
  const words = text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  if (words.length === 0) return [];
  if (words.length <= CHUNK_WORD_TARGET) return [words.join(" ")];
  const segments: string[] = [];
  const step = Math.max(50, CHUNK_WORD_TARGET - CHUNK_WORD_OVERLAP);
  for (let i = 0; i < words.length; i += step) {
    const slice = words.slice(i, i + CHUNK_WORD_TARGET).join(" ");
    if (slice.length >= 25) segments.push(slice);
    if (i + CHUNK_WORD_TARGET >= words.length) break;
  }
  return segments;
}

const SessionUpdateSchema = z.object({
  isOpen: z.boolean().optional(),
  labName: LabDepartmentEnum.optional(),
  date: z.string().trim().min(4).max(32).optional(),
  timeSlot: z.string().trim().min(2).max(60).optional(),
  inChargeName: z.string().trim().max(120).optional(),
  courseCode: z.string().trim().max(40).optional(),
  experimentTitle: z.string().trim().max(140).optional(),
});

adminRouter.get("/session", (_req, res) => {
  res.json({ session: store.getSession() });
});

adminRouter.post("/session", (req, res) => {
  const parsed = SessionUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid session configuration", details: parsed.error.flatten() });
    return;
  }
  const session = store.updateSession(parsed.data);
  res.json({ session });
});

adminRouter.get("/attendance", (_req, res) => {
  res.json({
    session: store.getSession(),
    attendance: store.getAttendance(),
  });
});

adminRouter.post("/attendance", (req, res) => {
  const parsed = AttendanceCreateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Please fill Name, Roll No, Branch, and Lab.", details: parsed.error.flatten() });
    return;
  }
  const entry = store.addAttendance(parsed.data);
  res.status(201).json({ entry, attendance: store.getAttendance() });
});

/**
 * Generates and downloads a real Microsoft Excel (.xlsx) workbook of live attendance.
 */
adminRouter.get("/attendance/export", (_req, res) => {
  const rows = store.getAttendance().map((e, index) => ({
    "S.No": index + 1,
    "Student Name": e.name,
    "Roll No": e.rollNo,
    Branch: e.branch,
    Lab: e.labName,
    Date: e.date,
    "Time Slot": e.timeSlot,
    "Visual Guides Used (Max 5)": `${e.visualQuotaUsed}/${e.visualQuotaLimit}`,
    "Checked In At": new Date(e.timestamp).toLocaleString("en-IN"),
  }));

  const worksheet = XLSX.utils.json_to_sheet(
    rows.length > 0
      ? rows
      : [
          {
            "S.No": 1,
            "Student Name": "No attendance recorded yet",
            "Roll No": "",
            Branch: "",
            Lab: store.getSession().labName,
            Date: store.getSession().date,
            "Time Slot": store.getSession().timeSlot,
            "Visual Guides Used (Max 5)": "0/5",
            "Checked In At": "",
          },
        ]
  );

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Lab Attendance");
  const buffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });

  const fileDate = store.getSession().date.replace(/[^0-9-]/g, "");
  res.setHeader(
    "Content-Type",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="LABLOOP_Attendance_${fileDate}.xlsx"`
  );
  res.send(buffer);
});

adminRouter.get("/sop", (_req, res) => {
  res.json({
    chunks: getAllSopChunks(),
    mlMetrics: getMlMetrics(),
  });
});

adminRouter.post("/sop", (req, res) => {
  const parsed = SopChunkInputSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Invalid SOP entry", details: parsed.error.flatten() });
    return;
  }

  const data = parsed.data;
  const chunkId = `CUSTOM-${Date.now().toString(36).toUpperCase()}`;
  addCustomSopChunk({
    chunkId,
    lab: data.lab,
    instrument: data.instrument,
    instrumentClass: data.instrumentClass,
    symptomKeywords: data.symptomKeywords,
    topic: data.topic,
    sourceDoc: data.sourceDoc,
    section: data.section,
    pageRef: data.pageRef,
    pending_manual_upload: false,
    content: data.content,
    quickCheck: data.quickCheck,
    procedureSteps: data.procedureSteps,
  });

  res.status(201).json({
    chunkId,
    mlMetrics: getMlMetrics(),
    chunks: getAllSopChunks(),
  });
});

adminRouter.get("/ml/metrics", (_req, res) => {
  res.json({ metrics: getMlMetrics() });
});

adminRouter.get("/vector/status", (_req, res) => {
  res.json({
    vector: getVectorStatus(),
    mlMetrics: getMlMetrics(),
  });
});

adminRouter.get("/vector/search", async (req, res) => {
  const q = String(req.query.q ?? "").trim();
  if (q.length < 2) {
    res.status(400).json({ error: "Provide query parameter q (min 2 chars)." });
    return;
  }
  const limitRaw = Number(req.query.limit ?? 5);
  const limit = Number.isFinite(limitRaw) ? Math.min(20, Math.max(1, Math.floor(limitRaw))) : 5;
  const hits = await searchSopVectors(q, limit);
  res.json({
    query: q,
    vector: getVectorStatus(),
    hits,
  });
});

const PdfUploadFieldsSchema = z.object({
  lab: LabDepartmentEnum.default("Instrumentation & ECE Lab"),
  instrument: z.string().trim().max(120).optional(),
  instrumentClass: InstrumentClassEnum.optional(),
});

/**
 * Direct Multi-PDF upload -> accepts up to 25 PDFs at once (`files` or legacy `file`),
 * extracts text per page via `unpdf`, splits into overlapping chunks, persists
 * chunks to disk (when writable), retrains the local ML engine once, and upserts
 * free 256d vectors into Upstash Vector / Qdrant Cloud / local vector store.
 */
adminRouter.post(
  "/sop/upload-pdf",
  (req, res, next) => {
    pdfUpload.fields([
      { name: "files", maxCount: 25 },
      { name: "file", maxCount: 1 },
    ])(req, res, (err: unknown) => {
      if (err) {
        const message = err instanceof Error ? err.message : "File upload error";
        res.status(400).json({ error: `PDF upload rejected: ${message}` });
        return;
      }
      next();
    });
  },
  async (req, res) => {
    const fileMap = (req.files ?? {}) as Record<string, Express.Multer.File[]>;
    const uploadedFiles: Express.Multer.File[] = [
      ...(fileMap.files ?? []),
      ...(fileMap.file ?? []),
    ];

    if (uploadedFiles.length === 0) {
      res.status(400).json({ error: "Attach one or more PDF files under 'files' or 'file'." });
      return;
    }

    const fieldsParsed = PdfUploadFieldsSchema.safeParse({
      lab: req.body?.lab || "Instrumentation & ECE Lab",
      instrument: req.body?.instrument || undefined,
      instrumentClass: req.body?.instrumentClass || undefined,
    });
    if (!fieldsParsed.success) {
      res.status(400).json({
        error: "Invalid upload metadata",
        details: fieldsParsed.error.flatten(),
      });
      return;
    }

    const allNewChunks: IndexedSopChunk[] = [];
    const fileResults: Array<{
      fileName: string;
      pagesProcessed: number;
      chunksIndexed: number;
      skippedReason?: string;
    }> = [];
    let totalPagesProcessed = 0;

    for (const file of uploadedFiles) {
      const originalName = sanitizePdfName(file.originalname);
      const hasPdfExt = originalName.toLowerCase().endsWith(".pdf");
      const allowedMime =
        file.mimetype === "application/pdf" || file.mimetype === "application/octet-stream";
      const magicHeader = file.buffer.subarray(0, 5).toString("ascii");

      if (!hasPdfExt || !allowedMime || magicHeader !== "%PDF-") {
        fileResults.push({
          fileName: originalName,
          pagesProcessed: 0,
          chunksIndexed: 0,
          skippedReason: "Invalid PDF header or extension",
        });
        continue;
      }

      try {
        const extracted = await extractText(new Uint8Array(file.buffer), {
          mergePages: false,
        });
        const rawPages = Array.isArray(extracted.text)
          ? extracted.text
          : [String(extracted.text ?? "")];
        const pagesToIndex = rawPages.slice(0, MAX_PDF_PAGES);

        const baseStem = originalName.replace(/\.pdf$/i, "");
        const docSlug =
          baseStem
            .replace(/[^a-zA-Z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "")
            .slice(0, 20)
            .toUpperCase() || "DOC";
        const uploadStamp = Date.now().toString(36).toUpperCase();

        let pagesWithText = 0;
        let docChunkCount = 0;

        for (let pageIdx = 0; pageIdx < pagesToIndex.length; pageIdx++) {
          const pageText = (pagesToIndex[pageIdx] ?? "").replace(/\s+/g, " ").trim();
          if (pageText.length < 30) continue;
          pagesWithText++;

          const segments = splitWordsOverlapping(pageText);
          segments.forEach((segment, segIdx) => {
            const inferredClass =
              fieldsParsed.data.instrumentClass ??
              detectInstrumentClassFromContent(`${originalName} ${segment}`);
            const inferredLab = req.body?.lab
              ? fieldsParsed.data.lab
              : detectLabFromContent(originalName, segment);
            const instrumentLabel =
              fieldsParsed.data.instrument && fieldsParsed.data.instrument.length > 0
                ? fieldsParsed.data.instrument
                : baseStem.replace(/[_-]+/g, " ");
            const partSuffix = segments.length > 1 ? `-S${segIdx + 1}` : "";
            allNewChunks.push({
              chunkId: `PDF-${docSlug}-${uploadStamp}-P${pageIdx + 1}${partSuffix}`,
              lab: inferredLab,
              instrument: instrumentLabel.slice(0, 100),
              instrumentClass: inferredClass,
              symptomKeywords: extractKeywords(segment),
              topic: `${baseStem.replace(/[_-]+/g, " ")} (Page ${pageIdx + 1}${segments.length > 1 ? ` · Part ${segIdx + 1}` : ""})`.slice(0, 140),
              sourceDoc: originalName,
              section: `Uploaded PDF · Page ${pageIdx + 1}`,
              pageRef: `Page ${pageIdx + 1}`,
              pending_manual_upload: false,
              content: segment,
              quickCheck: `Verify page ${pageIdx + 1} of ${originalName} against the instrument front panel.`,
              procedureSteps: [],
            });
            docChunkCount++;
          });
        }

        if (docChunkCount === 0) {
          fileResults.push({
            fileName: originalName,
            pagesProcessed: 0,
            chunksIndexed: 0,
            skippedReason: "No readable text found (scanned image-only PDF)",
          });
        } else {
          totalPagesProcessed += pagesWithText;
          fileResults.push({
            fileName: originalName,
            pagesProcessed: pagesWithText,
            chunksIndexed: docChunkCount,
          });
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : "PDF parse error";
        fileResults.push({
          fileName: originalName,
          pagesProcessed: 0,
          chunksIndexed: 0,
          skippedReason: message,
        });
      }
    }

    if (allNewChunks.length === 0) {
      res.status(400).json({
        error:
          fileResults[0]?.skippedReason ||
          "Only valid PDF documents (.pdf with readable text) are allowed.",
        fileResults,
      });
      return;
    }

    const vectorSync = await addCustomSopChunksBatch(allNewChunks);
    res.status(201).json({
      uploadedFile:
        fileResults.filter((f) => f.chunksIndexed > 0).length === 1
          ? fileResults.find((f) => f.chunksIndexed > 0)!.fileName
          : `${fileResults.filter((f) => f.chunksIndexed > 0).length} PDFs`,
      filesIndexed: fileResults.filter((f) => f.chunksIndexed > 0).length,
      pagesProcessed: totalPagesProcessed,
      chunksIndexed: allNewChunks.length,
      fileResults,
      vectorSync,
      vectorStatus: getVectorStatus(),
      mlMetrics: getMlMetrics(),
    });
  }
);
