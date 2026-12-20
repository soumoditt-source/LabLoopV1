/**
 * @file server/store.ts
 * @description Unified live state store for LABLOOP (sessions, attendance,
 * per-student 5/day visual guide quota, assets, technicians, tickets, duplicate
 * merge, and Server-Sent Events broadcast).
 *
 * Current mode: resilient in-memory store seeded once from `server/data/seedData.ts`.
 * Migration note: swap mutator methods to write-through Firebase Firestore (or
 * PostgreSQL) using `FIREBASE_PROJECT_ID` / `FIREBASE_CLIENT_EMAIL` /
 * `FIREBASE_PRIVATE_KEY` while preserving the EventEmitter SSE fan-out.
 */

import { EventEmitter } from "node:events";
import { getSeedSnapshot } from "../data/seedData.ts";
import { evaluateFaultMemory, resetSopChunks } from "../ml-model/ragRetriever.ts";
import { pickTopTechnician } from "./technicianMatcher.ts";
import type {
  Asset,
  AttendanceEntry,
  LabDepartment,
  LabSession,
  Priority,
  Technician,
  Ticket,
  TicketCreateRequest,
  TicketStatus,
  TicketUpdate,
} from "./schemas/diagnosticSchema.ts";

export interface CreateTicketResult {
  ticket: Ticket;
  merged: boolean;
  message: string;
}

export const VISUAL_QUOTA_LIMIT = 5;

class LabLoopStore extends EventEmitter {
  private assets: Asset[] = [];
  private technicians: Technician[] = [];
  private tickets: Ticket[] = [];
  private ticketCounter = 100;
  private attendance: AttendanceEntry[] = [];
  private attendanceCounter = 1;
  private session: LabSession;
  public readonly storageMode: "in-memory" | "firestore" = "in-memory";

  constructor() {
    super();
    this.setMaxListeners(50);
    this.session = this.buildDefaultSession();
    this.reset();
  }

  private buildDefaultSession(): LabSession {
    const today = new Date().toISOString().slice(0, 10);
    return {
      id: `SES-${today}`,
      isOpen: false,
      labName: "Instrumentation & ECE Lab",
      date: today,
      timeSlot: "10:00 AM – 12:30 PM",
      inChargeName: "",
      courseCode: "",
      experimentTitle: "",
      updatedAt: new Date().toISOString(),
    };
  }

  public reset(): void {
    const snap = getSeedSnapshot();
    this.assets = snap.assets;
    this.technicians = snap.technicians;
    this.tickets = snap.tickets;
    this.ticketCounter = 100;
    this.attendance = [];
    this.attendanceCounter = 1;
    this.session = this.buildDefaultSession();
    resetSopChunks();
    this.emit("change", { type: "reset", timestamp: new Date().toISOString() });
  }

  public getSession(): LabSession {
    return this.session;
  }

  public updateSession(patch: Partial<Omit<LabSession, "id" | "updatedAt">>): LabSession {
    const date = patch.date?.trim() || this.session.date || new Date().toISOString().slice(0, 10);
    const labName = patch.labName ?? this.session.labName;
    const timeSlot = patch.timeSlot?.trim() || this.session.timeSlot || "10:00 AM – 12:30 PM";
    this.session = {
      ...this.session,
      ...patch,
      date,
      labName,
      timeSlot,
      id: `SES-${date}-${labName.replace(/\s+/g, "").slice(0, 4).toUpperCase()}`,
      updatedAt: new Date().toISOString(),
    };
    this.emit("change", { type: "session_updated", session: this.session });
    return this.session;
  }

  public getAttendance(): AttendanceEntry[] {
    return [...this.attendance].sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }

  public addAttendance(input: {
    name: string;
    rollNo: string;
    branch: string;
    labName: LabDepartment;
  }): AttendanceEntry {
    const now = new Date();
    const dateStr = this.session.isOpen ? this.session.date : now.toISOString().slice(0, 10);
    const timeSlot = this.session.isOpen
      ? this.session.timeSlot
      : now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    // Prevent duplicate roll numbers in the same lab date; update details instead.
    const existing = this.attendance.find(
      (e) => e.rollNo.toLowerCase() === input.rollNo.toLowerCase() && e.date === dateStr
    );
    if (existing) {
      existing.name = input.name;
      existing.branch = input.branch;
      existing.labName = input.labName;
      existing.timeSlot = timeSlot;
      existing.timestamp = now.toISOString();
      this.emit("change", { type: "attendance_updated", entry: existing });
      return existing;
    }

    const entry: AttendanceEntry = {
      id: `ATT-${this.attendanceCounter++}`,
      name: input.name,
      rollNo: input.rollNo.toUpperCase(),
      branch: input.branch,
      labName: input.labName,
      date: dateStr,
      timeSlot,
      sessionId: this.session.id,
      timestamp: now.toISOString(),
      visualQuotaUsed: 0,
      visualQuotaLimit: VISUAL_QUOTA_LIMIT,
    };

    this.attendance.unshift(entry);
    this.emit("change", { type: "attendance_added", entry });
    return entry;
  }

  /**
   * Consumes 1 of the student's 5 daily illustrated SOP guide generations.
   * When deployed on serverless hosts (e.g. Vercel), cold-started instances may
   * not yet hold the student's attendance record in RAM; passing `fallbackProfile`
   * from the client restores it seamlessly while strictly enforcing the 5/day cap.
   */
  public consumeVisualQuota(
    studentId: string,
    fallbackProfile?: {
      id: string;
      name: string;
      rollNo: string;
      branch: string;
      labName: LabDepartment;
      date?: string;
      timeSlot?: string;
      sessionId?: string;
      timestamp?: string;
      visualQuotaUsed?: number;
      visualQuotaLimit?: number;
    }
  ): {
    allowed: boolean;
    entry?: AttendanceEntry;
    remaining: number;
    error?: string;
  } {
    let entry = this.attendance.find((e) => e.id === studentId);

    if (!entry && fallbackProfile) {
      const normalizedRoll = fallbackProfile.rollNo.trim().toUpperCase();
      const targetDate = fallbackProfile.date?.trim() || new Date().toISOString().slice(0, 10);
      entry = this.attendance.find(
        (e) => e.rollNo.toUpperCase() === normalizedRoll && e.date === targetDate
      );

      if (!entry) {
        const now = new Date();
        entry = {
          id: fallbackProfile.id || studentId,
          name: fallbackProfile.name.trim(),
          rollNo: normalizedRoll,
          branch: fallbackProfile.branch.trim(),
          labName: fallbackProfile.labName,
          date: targetDate,
          timeSlot:
            fallbackProfile.timeSlot?.trim() ||
            (this.session.isOpen
              ? this.session.timeSlot
              : now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })),
          sessionId: fallbackProfile.sessionId?.trim() || this.session.id,
          timestamp: fallbackProfile.timestamp?.trim() || now.toISOString(),
          visualQuotaUsed: Math.min(
            Math.max(0, fallbackProfile.visualQuotaUsed ?? 0),
            VISUAL_QUOTA_LIMIT
          ),
          visualQuotaLimit: VISUAL_QUOTA_LIMIT,
        };
        this.attendance.unshift(entry);
        this.emit("change", { type: "attendance_restored", entry });
      }
    }

    if (!entry) {
      return {
        allowed: false,
        remaining: 0,
        error: "Student not found in today's attendance logbook. Submit attendance first.",
      };
    }

    // Keep highest known quota usage across serverless instances
    if (fallbackProfile && typeof fallbackProfile.visualQuotaUsed === "number") {
      entry.visualQuotaUsed = Math.max(
        entry.visualQuotaUsed,
        Math.min(Math.max(0, fallbackProfile.visualQuotaUsed), entry.visualQuotaLimit)
      );
    }

    if (entry.visualQuotaUsed >= entry.visualQuotaLimit) {
      return {
        allowed: false,
        entry,
        remaining: 0,
        error: `${entry.name} has already used all ${entry.visualQuotaLimit} visual SOP generations for today.`,
      };
    }

    entry.visualQuotaUsed += 1;
    this.emit("change", { type: "quota_updated", entry });
    return {
      allowed: true,
      entry,
      remaining: entry.visualQuotaLimit - entry.visualQuotaUsed,
    };
  }

  public getAssets(): Asset[] {
    return this.assets;
  }

  public getAssetById(assetId: string): Asset | undefined {
    const target = assetId.trim().toUpperCase();
    return this.assets.find((a) => a.id.toUpperCase() === target);
  }

  public getTechnicians(): Technician[] {
    return this.technicians;
  }

  public getTickets(): Ticket[] {
    const priorityWeight: Record<Priority, number> = {
      URGENT: 0,
      HIGH: 1,
      NORMAL: 2,
      LOW: 3,
    };

    const statusWeight: Record<TicketStatus, number> = {
      ESCALATED_HAZARD: 0,
      OPEN: 1,
      ASSIGNED: 2,
      IN_PROGRESS: 3,
      RESOLVED: 4,
    };

    return [...this.tickets].sort((a, b) => {
      const aResolved = a.status === "RESOLVED" ? 1 : 0;
      const bResolved = b.status === "RESOLVED" ? 1 : 0;
      if (aResolved !== bResolved) return aResolved - bResolved;

      if (priorityWeight[a.priority] !== priorityWeight[b.priority]) {
        return priorityWeight[a.priority] - priorityWeight[b.priority];
      }
      if (statusWeight[a.status] !== statusWeight[b.status]) {
        return statusWeight[a.status] - statusWeight[b.status];
      }
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }

  public getTicketById(id: string): Ticket | undefined {
    return this.tickets.find((t) => t.id === id);
  }

  public createOrMergeTicket(payload: TicketCreateRequest): CreateTicketResult {
    const now = new Date().toISOString();
    const asset = this.getAssetById(payload.assetId);
    const normalizedAssetId = asset?.id ?? payload.assetId.trim().toUpperCase();

    if (!payload.hazardTriggered) {
      const existingOpen = this.tickets.find(
        (t) =>
          t.assetId === normalizedAssetId &&
          !t.hazardTriggered &&
          t.status !== "RESOLVED"
      );

      if (existingOpen) {
        existingOpen.mergedReportsCount += 1;
        existingOpen.mergedNotes.push({
          text: payload.symptomText,
          reportedBy: payload.reportedBy,
          timestamp: now,
        });

        if (payload.stepsTried.length > 0) {
          existingOpen.stepsTried = [...existingOpen.stepsTried, ...payload.stepsTried];
        }

        const seenChunks = new Set(existingOpen.citations.map((c) => c.chunkId));
        for (const c of payload.citations) {
          if (!seenChunks.has(c.chunkId)) {
            existingOpen.citations.push(c);
            seenChunks.add(c.chunkId);
          }
        }

        if (!existingOpen.imageUrl && payload.imageUrl) {
          existingOpen.imageUrl = payload.imageUrl;
        }

        existingOpen.updatedAt = now;
        if (existingOpen.mergedReportsCount >= 2 && existingOpen.priority === "NORMAL") {
          existingOpen.priority = "HIGH";
        }

        this.emit("change", { type: "ticket_merged", ticket: existingOpen });
        return {
          ticket: existingOpen,
          merged: true,
          message: `Merged into open ticket ${existingOpen.id} (${existingOpen.mergedReportsCount} corroborating reports on ${normalizedAssetId}).`,
        };
      }
    }

    this.ticketCounter += 1;
    const id = `LL-${this.ticketCounter}`;
    const repeatFaultAlert = evaluateFaultMemory(asset, this.tickets, payload.symptomText);
    const assignedTechnician = pickTopTechnician(
      this.technicians,
      payload.instrumentClass,
      payload.hazardTriggered
    );

    const techRecord = this.technicians.find((t) => t.id === assignedTechnician.technicianId);
    if (techRecord) {
      techRecord.activeTickets += 1;
    }

    const priority: Priority = payload.hazardTriggered
      ? "URGENT"
      : repeatFaultAlert.triggered
        ? "HIGH"
        : "NORMAL";

    const status: TicketStatus = payload.hazardTriggered ? "ESCALATED_HAZARD" : "ASSIGNED";

    if (asset) {
      asset.status = payload.hazardTriggered ? "Hazard Lockout" : "Reported Fault";
    }

    const ticket: Ticket = {
      id,
      assetId: normalizedAssetId,
      assetName: asset?.name ?? "Unregistered Lab Instrument",
      labRoom: asset?.labRoom ?? "Electronics Lab",
      instrumentClass: payload.instrumentClass,
      symptomText: payload.symptomText,
      imageUrl: payload.imageUrl,
      status,
      priority,
      hazardTriggered: payload.hazardTriggered,
      hazardKeywords: payload.hazardKeywords,
      repeatFaultAlert,
      stepsTried: payload.stepsTried,
      clarifications: payload.clarifications,
      citations: payload.citations,
      assignedTechnician,
      mergedReportsCount: 1,
      mergedNotes: [
        {
          text: payload.symptomText,
          reportedBy: payload.reportedBy,
          timestamp: now,
        },
      ],
      repairNotes: [],
      generatedBy: payload.generatedBy,
      createdAt: now,
      updatedAt: now,
    };

    this.tickets.unshift(ticket);
    this.emit("change", { type: "ticket_created", ticket });

    return {
      ticket,
      merged: false,
      message: payload.hazardTriggered
        ? `Emergency ticket ${ticket.id} escalated and pinned to top of queue.`
        : `Ticket ${ticket.id} created and assigned to ${assignedTechnician.name}.`,
    };
  }

  public updateTicket(
    id: string,
    patch: TicketUpdate,
    fallbackTicket?: Ticket
  ): Ticket | undefined {
    let ticket = this.tickets.find((t) => t.id === id);

    // Restore ticket on Vercel serverless cold starts so technician updates never 404
    if (!ticket && fallbackTicket && fallbackTicket.id === id) {
      ticket = {
        ...fallbackTicket,
        repairNotes: Array.isArray(fallbackTicket.repairNotes)
          ? [...fallbackTicket.repairNotes]
          : [],
        stepsTried: Array.isArray(fallbackTicket.stepsTried)
          ? [...fallbackTicket.stepsTried]
          : [],
        clarifications: Array.isArray(fallbackTicket.clarifications)
          ? [...fallbackTicket.clarifications]
          : [],
        citations: Array.isArray(fallbackTicket.citations)
          ? [...fallbackTicket.citations]
          : [],
        mergedNotes: Array.isArray(fallbackTicket.mergedNotes)
          ? [...fallbackTicket.mergedNotes]
          : [],
      };
      this.tickets.unshift(ticket);
    }

    if (!ticket) return undefined;

    const now = new Date().toISOString();
    const prevStatus = ticket.status;

    if (patch.status) {
      ticket.status = patch.status;
    }

    if (patch.repairNote && patch.repairNote.trim().length > 0) {
      ticket.repairNotes.push({
        text: patch.repairNote.trim(),
        author: patch.updatedBy ?? ticket.assignedTechnician.name,
        timestamp: now,
      });
    }

    ticket.updatedAt = now;

    if (prevStatus !== "RESOLVED" && ticket.status === "RESOLVED") {
      const techRecord = this.technicians.find(
        (t) => t.id === ticket.assignedTechnician.technicianId
      );
      if (techRecord && techRecord.activeTickets > 0) {
        techRecord.activeTickets -= 1;
      }

      const asset = this.getAssetById(ticket.assetId);
      if (asset) {
        asset.status = "Operational";
        const latestNote =
          ticket.repairNotes[ticket.repairNotes.length - 1]?.text ??
          "Resolved by lab technician";
        asset.history.push({
          id: `HIST-${ticket.id}`,
          date: now.slice(0, 10),
          symptom: ticket.symptomText,
          resolution: latestNote,
          technicianName: ticket.assignedTechnician.name,
        });
      }
    }

    this.emit("change", { type: "ticket_updated", ticket });
    return ticket;
  }
}

export const store = new LabLoopStore();
