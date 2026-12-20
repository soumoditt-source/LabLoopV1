/**
 * @file server/routes/tickets.ts
 * @description REST endpoints for creating, auto-merging, listing, updating,
 * and exporting incident tickets (JSON or Markdown summary). Duplicate reports
 * on the same open asset fold into one ticket instead of flooding the queue.
 * Author: Team Fullstack Shinobi
 */

import { Router, type Request, type Response } from "express";
import { z } from "zod";
import {
  TicketCreateRequestSchema,
  TicketSchema,
  TicketUpdateSchema,
} from "../schemas/diagnosticSchema.ts";
import { store } from "../store.ts";

const TicketPatchWithSnapshotSchema = TicketUpdateSchema.extend({
  ticketSnapshot: TicketSchema.optional(),
});

export const ticketsRouter = Router();

ticketsRouter.get("/", (_req, res) => {
  res.json({
    tickets: store.getTickets(),
    technicians: store.getTechnicians(),
    storageMode: store.storageMode,
  });
});

/**
 * GET /api/tickets/export-summary?format=json|markdown
 * Generates an audit summary covering hazards, merged duplicates, repeat faults,
 * and explainable technician match scores.
 */
ticketsRouter.get("/export-summary", (req, res) => {
  const format = String(req.query.format ?? "json").toLowerCase();
  const tickets = store.getTickets();
  const summary = {
    generatedAt: new Date().toISOString(),
    storageMode: store.storageMode,
    totals: {
      totalTickets: tickets.length,
      hazards: tickets.filter((t) => t.hazardTriggered).length,
      repeatFaults: tickets.filter((t) => t.repeatFaultAlert?.triggered).length,
      mergedReports: tickets.reduce((acc, t) => acc + Math.max(0, t.mergedReportsCount - 1), 0),
      resolved: tickets.filter((t) => t.status === "RESOLVED").length,
    },
    incidents: tickets.map((t) => ({
      id: t.id,
      assetId: t.assetId,
      status: t.status,
      priority: t.priority,
      hazardTriggered: t.hazardTriggered,
      repeatFault: t.repeatFaultAlert?.triggered ?? false,
      mergedReportsCount: t.mergedReportsCount,
      assignedTechnician: t.assignedTechnician.name,
      matchScore: t.assignedTechnician.score,
      symptom: t.symptomText,
      latestRepairNote: t.repairNotes[t.repairNotes.length - 1]?.text ?? null,
    })),
  };

  if (format === "markdown" || format === "md") {
    const lines = [
      `# LABLOOP Incident Summary`,
      `Generated: ${summary.generatedAt} | Storage: ${summary.storageMode}`,
      ``,
      `- Total Tickets: ${summary.totals.totalTickets}`,
      `- Hazards (URGENT): ${summary.totals.hazards}`,
      `- Repeat Fault Alerts: ${summary.totals.repeatFaults}`,
      `- Merged Duplicate Reports: ${summary.totals.mergedReports}`,
      `- Resolved: ${summary.totals.resolved}`,
      ``,
      `| Ticket | Asset | Priority | Status | Merged | Technician (Score) | Symptom |`,
      `| --- | --- | --- | --- | --- | --- | --- |`,
      ...summary.incidents.map(
        (i) =>
          `| ${i.id} | ${i.assetId} | ${i.priority} | ${i.status} | ${i.mergedReportsCount} | ${i.assignedTechnician} (${i.matchScore}) | ${i.symptom.replace(/\|/g, "/")} |`
      ),
    ];
    res.setHeader("Content-Type", "text/markdown; charset=utf-8");
    res.send(lines.join("\n"));
    return;
  }

  res.json(summary);
});

ticketsRouter.get("/:id", (req, res) => {
  const ticket = store.getTicketById(req.params.id);
  if (!ticket) {
    res.status(404).json({ error: `Ticket ${req.params.id} not found` });
    return;
  }
  res.json({ ticket });
});

ticketsRouter.post("/", (req, res) => {
  const parsed = TicketCreateRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "Invalid ticket payload",
      details: parsed.error.flatten(),
    });
    return;
  }

  const result = store.createOrMergeTicket(parsed.data);
  res.status(result.merged ? 200 : 201).json(result);
});

function handleTicketPatch(req: Request, res: Response): void {
  const parsed = TicketPatchWithSnapshotSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: "Invalid ticket update payload",
      details: parsed.error.flatten(),
    });
    return;
  }

  const { ticketSnapshot, ...patch } = parsed.data;
  const updated = store.updateTicket(req.params.id, patch, ticketSnapshot);
  if (!updated) {
    res.status(404).json({ error: `Ticket ${req.params.id} not found` });
    return;
  }
  res.json({ ticket: updated });
}

ticketsRouter.patch("/:id", handleTicketPatch);
ticketsRouter.patch("/:id/status", handleTicketPatch);
