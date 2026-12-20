/**
 * @file server/technicianMatcher.ts
 * @description Transparent, deterministic technician routing engine.
 * Ranks every technician using the explainable formula:
 *   score = (0.50 * skillMatch) + (0.30 * availability) - (0.20 * activeWorkload)
 * Returns full per-factor math so judges and technicians can audit every dispatch.
 * Author: Team Fullstack Shinobi
 */

import type {
  InstrumentClass,
  Technician,
  TechnicianMatch,
} from "./schemas/diagnosticSchema.ts";

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Computes explainable technician routing score using the exact deterministic formula:
 * score = (skillMatch * 0.50) + (availability * 0.30) - (activeTickets * 0.20)
 */
export function scoreTechnician(
  tech: Technician,
  instrumentClass: InstrumentClass,
  hazardTriggered: boolean
): TechnicianMatch {
  const normalizedSkills = tech.skills.map((s) => s.toLowerCase());

  let skillMatch = 0.2;
  if (instrumentClass === "oscilloscope") {
    if (normalizedSkills.includes("oscilloscope") || normalizedSkills.includes("cro")) {
      skillMatch = hazardTriggered && normalizedSkills.some((s) => s.includes("safety") || s.includes("hazard")) ? 1.0 : 0.9;
    }
  } else if (instrumentClass === "dc_power_supply") {
    if (normalizedSkills.includes("dc_power_supply") || normalizedSkills.includes("power supply")) {
      skillMatch = 1.0;
    }
  } else if (instrumentClass === "multimeter") {
    if (normalizedSkills.includes("multimeter") || normalizedSkills.includes("dmm")) {
      skillMatch = 1.0;
    }
  } else {
    skillMatch = 0.6;
  }

  if (hazardTriggered && normalizedSkills.some((s) => s.includes("high-voltage") || s.includes("hazard"))) {
    skillMatch = 1.0;
  }

  const availability = tech.available ? 1 : 0;
  const skillWeighted = round2(skillMatch * 0.5);
  const availabilityWeighted = round2(availability * 0.3);
  const workloadPenalty = round2(tech.activeTickets * 0.2);
  const score = round2(skillWeighted + availabilityWeighted - workloadPenalty);

  const skillText =
    skillMatch >= 0.9
      ? hazardTriggered
        ? "safety & instrument match"
        : "direct instrument skill match"
      : skillMatch >= 0.5
        ? "general lab coverage"
        : "secondary skill match";

  const availabilityText = tech.available ? "currently available" : "busy on another task";
  const ticketLabel = tech.activeTickets === 1 ? "1 active ticket" : `${tech.activeTickets} active tickets`;

  return {
    technicianId: tech.id,
    name: tech.name,
    role: tech.role,
    skills: tech.skills,
    available: tech.available,
    activeTickets: tech.activeTickets,
    score,
    breakdown: {
      skillMatch: round2(skillMatch),
      skillWeighted,
      availability,
      availabilityWeighted,
      workloadPenalty,
      activeTickets: tech.activeTickets,
    },
    rationale: `Selected for ${skillText}, ${availabilityText}, and ${ticketLabel} (${skillWeighted.toFixed(2)} + ${availabilityWeighted.toFixed(2)} - ${workloadPenalty.toFixed(2)} = ${score.toFixed(2)}).`,
  };
}

export function matchTechnicians(
  technicians: Technician[],
  instrumentClass: InstrumentClass,
  hazardTriggered: boolean
): TechnicianMatch[] {
  return technicians
    .map((t) => scoreTechnician(t, instrumentClass, hazardTriggered))
    .sort((a, b) => b.score - a.score);
}

export function pickTopTechnician(
  technicians: Technician[],
  instrumentClass: InstrumentClass,
  hazardTriggered: boolean
): TechnicianMatch {
  const ranked = matchTechnicians(technicians, instrumentClass, hazardTriggered);
  if (ranked.length === 0) {
    throw new Error("No technicians available in store.");
  }
  return ranked[0];
}
