/**
 * @file server/data/seedData.ts
 * @description Initial bench inventory, technician roster, and historical repair
 * records seeded at startup. Gives demos realistic lab assets (CRO, PSU, DMM)
 * and prior fault history so Fault Memory and technician routing work right away.
 * Author: Team Fullstack Shinobi (Soumoditya Das & Rajashri Chowdhury)
 */

import type { Asset, Technician, Ticket } from "../backend/schemas/diagnosticSchema.ts";

export const SEED_ASSETS: Asset[] = [
  {
    id: "LAB3-CRO-04",
    name: "Tektronix Digital Storage Oscilloscope",
    model: "TBS1052B-EDU",
    labRoom: "Lab 3 · Analog & Signals",
    instrumentClass: "oscilloscope",
    status: "Operational",
    manualAvailable: true,
    manualRef: "Tektronix TBS1000B / TBS1000B-EDU (077-0886-01)",
    serialNumber: "C042918",
    history: [
      {
        id: "HIST-304-1",
        date: "2026-11-18",
        symptom: "No waveform on CH1; flat line persists after Autoset",
        resolution: "Intermittent CH1 BNC connector collar re-tightened and re-soldered ground lug",
        technicianName: "Arnab Sen",
      },
      {
        id: "HIST-304-2",
        date: "2026-12-03",
        symptom: "Channel 1 trace drops out intermittently during probe movement",
        resolution: "Intermittent CH1 BNC connector cleaned; recommended socket replacement on next failure",
        technicianName: "Arnab Sen",
      },
    ],
  },
  {
    id: "LAB2-PSU-01",
    name: "Dual-Output Benchtop DC Power Supply",
    model: "E3631A / PSD3003 Class",
    labRoom: "Lab 2 · Power & Circuits",
    instrumentClass: "dc_power_supply",
    status: "Operational",
    manualAvailable: false,
    manualRef: "DC Power Supply Manual (pending_manual_upload)",
    serialNumber: "P201084",
    history: [
      {
        id: "HIST-201-1",
        date: "2026-10-29",
        symptom: "Blank display after bench trip",
        resolution: "Replaced rear 2A/250V slow-blow mains fuse",
        technicianName: "Priya Nair",
      },
    ],
  },
  {
    id: "LAB3-CRO-07",
    name: "Tektronix Digital Storage Oscilloscope",
    model: "TBS1052B-EDU",
    labRoom: "Lab 3 · Analog & Signals",
    instrumentClass: "oscilloscope",
    status: "Operational",
    manualAvailable: true,
    manualRef: "Tektronix TBS1000B / TBS1000B-EDU (077-0886-01)",
    serialNumber: "C042947",
    history: [],
  },
  {
    id: "LAB1-DMM-03",
    name: "Digital Multimeter (True-RMS)",
    model: "87V Bench Class",
    labRoom: "Lab 1 · Basic Electronics",
    instrumentClass: "multimeter",
    status: "Operational",
    manualAvailable: false,
    manualRef: "DMM Manual (pending_manual_upload)",
    serialNumber: "D103822",
    history: [],
  },
];

export const SEED_TECHNICIANS: Technician[] = [
  {
    id: "tech-arnab",
    name: "Arnab Sen",
    role: "Senior Lab Engineer (CRO & HV Safety)",
    skills: ["oscilloscope", "cro", "high-voltage safety", "bnc", "electrical hazard"],
    available: true,
    activeTickets: 1,
    location: "Lab 3 Prep Room",
  },
  {
    id: "tech-priya",
    name: "Priya Nair",
    role: "Electronics Technician (Power & DMM)",
    skills: ["dc_power_supply", "power supply", "multimeter", "dmm", "fuse"],
    available: true,
    activeTickets: 0,
    location: "Lab 2 Instrument Desk",
  },
  {
    id: "tech-debashis",
    name: "Debashis Roy",
    role: "General Instrumentation Technician",
    skills: ["oscilloscope", "dc_power_supply", "multimeter", "cro", "power supply"],
    available: false,
    activeTickets: 3,
    location: "Lab 4 Calibration Bay",
  },
];

export const SEED_TICKETS: Ticket[] = [];

export function getSeedSnapshot() {
  return {
    assets: SEED_ASSETS.map((a) => ({ ...a, history: [...a.history] })),
    technicians: SEED_TECHNICIANS.map((t) => ({ ...t, skills: [...t.skills] })),
    tickets: SEED_TICKETS.map((t) => ({ ...t })),
  };
}
