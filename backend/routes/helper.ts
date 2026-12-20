/**
 * @file server/routes/helper.ts
 * @description Express router for the Student Instrument Helper Bot (`/api/helper/ask`)
 * and Illustrated SOP Poster Generator (`/api/helper/visual-guide`).
 * Enforces deterministic PRE_AI safety gating, RAG grounding, and the strict
 * 5/day per-student visual generation quota on the server.
 */

import { GoogleGenAI } from "@google/genai";
import { Router } from "express";
import { z } from "zod";
import {
  classifyLabQuery,
  getMlMetrics,
  retrieveManualHits,
  toCitation,
} from "../../ml-model/ragRetriever.ts";
import { runSafetyGate } from "../safetyGate.ts";
import { LabDepartmentEnum, ProviderModeEnum } from "../schemas/diagnosticSchema.ts";
import { store, VISUAL_QUOTA_LIMIT } from "../store.ts";
import { generateVisualProcedureGuide } from "../visualGuide.ts";

export const helperRouter = Router();

const AskHelperSchema = z.object({
  question: z.string().trim().min(2).max(1000),
  labFilter: LabDepartmentEnum.optional(),
  imageBase64: z.string().optional(),
  imageMimeType: z.string().optional(),
  mode: ProviderModeEnum.default("live"),
});

const helperCache = new Map<string, { expiresAt: number; payload: Record<string, unknown> }>();
const HELPER_CACHE_TTL_MS = 5 * 60 * 1000;
const HELPER_CACHE_MAX = 60;

const VisualGuideRequestSchema = z.object({
  studentId: z.string().trim().min(1),
  studentProfile: z
    .object({
      id: z.string().trim().min(1).max(80),
      name: z.string().trim().min(1).max(120),
      rollNo: z.string().trim().min(1).max(40),
      branch: z.string().trim().min(1).max(80),
      labName: LabDepartmentEnum,
      date: z.string().trim().min(4).max(20).optional(),
      timeSlot: z.string().trim().max(60).optional(),
      sessionId: z.string().trim().max(80).optional(),
      timestamp: z.string().trim().max(40).optional(),
      visualQuotaUsed: z.number().int().min(0).max(20).optional(),
      visualQuotaLimit: z.number().int().min(1).max(20).optional(),
    })
    .optional(),
  instrumentName: z.string().trim().max(140).optional(),
  taskPrompt: z.string().trim().min(3).max(600),
  labFilter: LabDepartmentEnum.optional(),
  aspectRatio: z.enum(["9:16", "16:9"]).default("9:16"),
  panelCount: z.union([z.literal(6), z.literal(9)]).default(9),
  imageProvider: z
    .enum([
      "auto",
      "pollinations-turbo",
      "pollinations-flux",
      "huggingface-schnell",
      "cloudflare-flux",
      "gemini-image",
      "svg-only",
    ])
    .default("auto"),
  mode: ProviderModeEnum.default("live"),
});

/**
 * Built-in scientific reference profiles used ONLY as a fast offline/fallback
 * enrichment when cloud LLMs are unavailable or rate-limited. All formulas and
 * safety notes follow standard undergraduate Physics, Chemistry, ECE & Bio lab texts.
 */
interface ReferenceProfile {
  pattern: RegExp;
  equipmentName: string;
  whatIsIt: string;
  primaryUse: string;
  useCases: string[];
  formulas: string[];
  safetyTips: string[];
  steps: string[];
}

const OFFLINE_LAB_REFERENCE: ReferenceProfile[] = [
  {
    pattern: /(oscilloscope|tektronix|tbs1000|\bcro\b|\bdso\b|waveform|probe comp)/i,
    equipmentName: "Digital Storage Oscilloscope (CRO / DSO)",
    whatIsIt: "An electronic test instrument that plots time-varying voltage signals as live 2D waveforms (voltage on Y-axis, time on X-axis).",
    primaryUse: "Measure signal amplitude, frequency, period, phase difference, rise time, and waveform distortion in real time.",
    useCases: [
      "Verify AC mains/transformer rectifier & filter outputs",
      "Measure amplifier gain, bandwidth, and clipping",
      "Compare input/output phase shift in RC/RLC circuits",
      "Inspect digital clock pulses, PWM duty cycles, and logic timing",
    ],
    formulas: [
      "Vpp = (Vertical Divisions) × (Volts/Div) × (Probe Attenuation)",
      "Vrms = Vpp / (2√2)  [for pure sine wave]",
      "f = 1 / T = 1 / [(Horizontal Divisions) × (Time/Div)]",
      "Phase φ = (Δt / T) × 360°",
    ],
    safetyTips: [
      "Always verify probe attenuation matches channel menu (1X vs 10X) before reading values.",
      "Never connect probe ground clip to a live high-voltage node (it is tied to earth ground).",
      "Inspect probe insulation before powering the circuit under test.",
    ],
    steps: [
      "Power on the oscilloscope and let the self-test complete; verify grounded 3-pin supply.",
      "Connect the probe to CH1 BNC, clip the tip to PROBE COMP (1 kHz 5 V square wave), and ground clip to ref tab.",
      "Press AUTOSET (or set 1 V/Div, 500 µs/Div, DC coupling) to confirm a clean square wave.",
      "Turn the probe compensation trimmer gently if square-wave corners are rounded or overshooting.",
      "Attach probe tip across the circuit test node and ground clip strictly to circuit GND.",
      "Adjust Volts/Div, Time/Div, and Trigger Level to stabilize the trace, then press MEASURE to log Vpp and frequency.",
    ],
  },
  {
    pattern: /(spectrometer|diffraction grating|prism|minimum deviation|dispersive power)/i,
    equipmentName: "Optical Vernier Spectrometer",
    whatIsIt: "A precision optical goniometer containing a collimator, rotatable prism/grating table, and vernier-scaled telescope.",
    primaryUse: "Measure angular dispersion of light to determine prism refractive index, dispersive power, and spectral wavelengths.",
    useCases: [
      "Determine refractive index (µ) of a glass prism at minimum deviation",
      "Measure wavelengths of mercury or sodium lamp spectral lines",
      "Calculate grating element (N lines/m) and resolving power",
      "Determine dispersive power (ω) across violet and red lines",
    ],
    formulas: [
      "Prism Refractive Index: µ = sin((A + Dm) / 2) / sin(A / 2)",
      "Grating Equation: nλ = d sinθ = (sinθ) / N",
      "Dispersive Power: ω = (µv − µr) / (µy − 1)",
      "Least Count (LC) = 1 MSD − 1 VSD  (typically 1′ or 0.5′)",
    ],
    safetyTips: [
      "Never stare directly at a bright mercury/laser discharge source without slit attenuation.",
      "Handle glass prisms and diffraction gratings only by frosted edges—never touch optical faces.",
      "Lock the table clamp gently; never overtighten vernier screws.",
    ],
    steps: [
      "Focus the telescope eyepiece on the cross-wires, then focus the telescope on a distant object for parallel rays.",
      "Level the prism table using the three leveling screws and a spirit level.",
      "Illuminate the collimator slit with the sodium/mercury lamp and align the direct white/yellow slit image.",
      "Record Vernier 1 and Vernier 2 readings for the direct ray (or note zero error).",
      "Mount the prism (or grating normal to collimator) and rotate the telescope to find minimum deviation Dm.",
      "Read both verniers carefully, subtract the direct reading, and substitute into the refractive index / grating formula.",
    ],
  },
  {
    pattern: /(burette|titration|edta|molarity|normality|phenolphthalein|water hardness|acid.?base)/i,
    equipmentName: "Volumetric Titration Setup (Burette, Pipette & Conical Flask)",
    whatIsIt: "Precision borosilicate analytical glassware used to dispense controlled volumes of a standard titrant into an analyte solution.",
    primaryUse: "Determine unknown solution concentration, water hardness (EDTA), or acid-base equivalence via indicator color change.",
    useCases: [
      "Strong/weak acid-base neutralization assays",
      "Complexometric EDTA titration for total Ca²⁺/Mg²⁺ water hardness",
      "Redox titration (KMnO₄ / dichromate) for iron content",
      "Alkalinity and chloride estimation in environmental samples",
    ],
    formulas: [
      "Molarity / Normality Equation: N₁V₁ = N₂V₂  (or M₁V₁/n₁ = M₂V₂/n₂)",
      "Molarity (M) = moles of solute / Volume in Liters",
      "Strength (g/L) = Normality × Equivalent Weight",
      "Hardness (ppm CaCO₃) = (V_EDTA × M_EDTA × 1000 × 100) / V_sample",
    ],
    safetyTips: [
      "Always use a pipette bulb or filler — NEVER pipette chemicals by mouth.",
      "Wear chemical splash goggles and lab coat when handling acids, bases, or indicators.",
      "Read the lower meniscus at eye level for clear liquids (upper meniscus for dark KMnO₄).",
    ],
    steps: [
      "Rinse the burette with distilled water and then twice with a small volume of the titrant solution.",
      "Clamp the burette vertically, fill above the 0.0 mL mark, and drain briefly to eliminate trapped air bubbles in the nozzle.",
      "Pipette a fixed aliquot (e.g., 10 or 20 mL) of analyte into a clean conical flask using a pipette filler.",
      "Add 2–3 drops of appropriate indicator (e.g., phenolphthalein or EBT) and place the flask over a white tile.",
      "Add titrant dropwise near the endpoint while swirling continuously until a permanent faint color change appears.",
      "Record the final meniscus reading at eye level and repeat until two concordant readings (≤ 0.1 mL difference) match.",
    ],
  },
  {
    pattern: /(centrifuge|rotor|rcf|rpm|microcentrifuge)/i,
    equipmentName: "Benchtop Laboratory Centrifuge",
    whatIsIt: "A motorized spinning-rotor instrument that generates high centrifugal force to separate components of different densities inside liquid samples.",
    primaryUse: "Pellet cells, clarify precipitates, separate blood plasma/serum, and spin down nucleic acid or protein samples.",
    useCases: [
      "Pelleting bacterial/yeast cultures during bio labs",
      "Separating serum/plasma from whole blood",
      "DNA/RNA extraction wash and spin-column steps",
      "Clarifying turbid chemical or biological suspensions",
    ],
    formulas: [
      "Relative Centrifugal Force: RCF (×g) = 1.118 × 10⁻⁵ × r(cm) × (RPM)²",
      "RPM = √[ RCF / (1.118 × 10⁻⁵ × r) ]",
      "Balancing Rule: Opposite tubes must match within ±0.1 g (total mass)",
    ],
    safetyTips: [
      "ALWAYS balance tubes symmetrically across the rotor using water-balance blanks if needed.",
      "Never open the lid while the rotor is spinning or force-override the safety interlock.",
      "Stop immediately and alert the Lab In-Charge if abnormal vibration, knocking, or rattling occurs.",
    ],
    steps: [
      "Inspect the rotor wells for moisture, cracked plastic, or residue before loading.",
      "Cap every tube tightly and weigh/fill opposing pairs to identical liquid levels.",
      "Place paired tubes directly opposite each other across the rotor center to maintain strict balance.",
      "Close and latch the centrifuge lid firmly until the interlock clicks.",
      "Set required RPM/RCF and timer within the rotor's rated maximum speed, then press START.",
      "Wait until the rotor comes to a complete standstill before unlocking the lid and carefully removing tubes.",
    ],
  },
  {
    pattern: /(multimeter|\bdmm\b|fluke|continuity|resistance|voltmeter|ammeter)/i,
    equipmentName: "Digital Multimeter (DMM)",
    whatIsIt: "A handheld or benchtop multifunction meter that accurately measures DC/AC voltage, current, resistance, diode drop, and continuity.",
    primaryUse: "Verify circuit voltages, test component values, check PCB continuity/shorts, and confirm battery/supply health.",
    useCases: [
      "Measuring regulated DC rail voltages (3.3 V, 5 V, 12 V)",
      "Checking fuse/wire continuity and detecting short circuits",
      "Identifying resistor values and testing diodes/LEDs",
      "Measuring series loop current through a load",
    ],
    formulas: [
      "Ohm's Law: V = I × R   |   Power: P = V × I = I²R = V²/R",
      "Series Resistance: R_eq = R₁ + R₂ + ...",
      "Parallel Resistance: 1/R_eq = 1/R₁ + 1/R₂ + ...",
      "Percentage Error = (|Measured − True| / True) × 100%",
    ],
    safetyTips: [
      "NEVER measure voltage while the red test lead is plugged into the A/mA current jack.",
      "Always de-energize circuits and discharge capacitors before measuring resistance or continuity.",
      "Keep fingers behind the probe finger guards on energized circuits.",
    ],
    steps: [
      "Inspect test leads for cracked insulation and confirm battery health on the display.",
      "Plug black lead into COM and red lead into V/Ω/Hz jack (use A/mA jack ONLY for series current).",
      "Select the measurement mode on the rotary dial — start on the highest range if unknown.",
      "For voltage, touch probes in PARALLEL across the component; for resistance/continuity, power OFF first.",
      "For current, break the circuit and insert the meter strictly in SERIES with the load.",
      "After finishing, return the red lead to V/Ω and turn the rotary dial to OFF.",
    ],
  },
  {
    pattern: /(power supply|\bpsu\b|regulated dc|current limit|keysight|scientech)/i,
    equipmentName: "Regulated DC Bench Power Supply (PSU)",
    whatIsIt: "A programmable or linear DC voltage source with adjustable voltage (CV) and protective current limiting (CC).",
    primaryUse: "Provide clean, stable, short-circuit-protected DC power to breadboards, op-amps, microcontrollers, and test circuits.",
    useCases: [
      "Powering ±12 V / ±15 V op-amp and analog circuits",
      "Supplying 5 V / 3.3 V logic boards safely with current limit",
      "Charging/characterizing diodes, LEDs, and resistive loads",
      "Testing power consumption and thermal current draw",
    ],
    formulas: [
      "Delivered Power: P = V_out × I_out",
      "Voltage Regulation (%) = [(V_no-load − V_full-load) / V_full-load] × 100%",
      "Safe Initial Current Limit: I_limit ≈ 1.2 × I_expected",
    ],
    safetyTips: [
      "Set voltage to 0 V and current limit low BEFORE enabling output on an untested circuit.",
      "Never short +V directly to −V unless deliberately verifying current-limit calibration briefly.",
      "Verify polarity (red = +, black = −) before attaching polarized capacitors or ICs.",
    ],
    steps: [
      "Confirm the mains cord is grounded and all output banana leads are disconnected.",
      "Power ON with Output OFF and dial voltage knob to zero (or desired preset).",
      "Set the Constant-Current (CC) limit safely to protect your circuit from accidental shorts.",
      "Connect black lead to GND/COM (−) and red lead to +V output, verifying circuit polarity.",
      "Press OUTPUT ON and observe whether the unit stays in CV (green) or trips into CC (red).",
      "Turn OUTPUT OFF before modifying wiring or disconnecting your circuit.",
    ],
  },
  {
    pattern: /(microscope|objective lens|eyepiece|stage|condenser|magnification)/i,
    equipmentName: "Compound Optical Microscope",
    whatIsIt: "A dual-lens magnifying optical instrument combining an objective lens and an eyepiece to view microscopic specimens.",
    primaryUse: "Observe stained cells, microorganisms, tissue sections, crystal structures, and fine biological slides.",
    useCases: [
      "Inspecting plant/animal cells (onion peel, cheek cell) and mitosis stages",
      "Gram staining and bacterial morphology examination",
      "Examining pollen grains, algae, and protozoa",
      "Quality checking micro-fibers or fine surface defects",
    ],
    formulas: [
      "Total Magnification = (Eyepiece Magnification) × (Objective Magnification)",
      "Resolving Power (d) = 0.61 × λ / NA   [where NA = n sinθ]",
      "Field of View scales inversely with total magnification",
    ],
    safetyTips: [
      "Carry the microscope with both hands — one under the base, one gripping the arm.",
      "Never use the COARSE focus knob under 40× or 100× oil-immersion objectives (prevents slide/lens crush).",
      "Clean optical lenses strictly with lens tissue — never rough cloth or paper towels.",
    ],
    steps: [
      "Place the microscope on a flat, vibration-free bench and turn on the substage illuminator.",
      "Rotate the nosepiece until the lowest-power objective (4× or 10×) clicks into place.",
      "Clamp the prepared glass slide centered over the light aperture on the mechanical stage.",
      "Adjust the iris diaphragm and bring the specimen into crisp view using coarse then fine focus.",
      "Switch cleanly to 40× (parfocal) and use ONLY the fine focus knob for sharp detail.",
      "Before putting away, lower the stage, return to 4×, turn light off, and cover with the dust hood.",
    ],
  },
  {
    pattern: /(ph meter|buffer solution|electrode|glass electrode)/i,
    equipmentName: "Digital pH Meter",
    whatIsIt: "A high-impedance potentiometric instrument coupled to a glass indicator electrode and reference electrode to measure hydrogen ion activity.",
    primaryUse: "Measure solution acidity or alkalinity accurately and monitor chemical/biological reaction endpoints.",
    useCases: [
      "Potentiometric acid-base titration curves",
      "Quality testing of drinking water, effluents, and soil extracts",
      "Buffer preparation for enzyme and microbiology assays",
      "Monitoring fermentation or pharmaceutical solution stability",
    ],
    formulas: [
      "pH = −log₁₀[H⁺]",
      "Nernst Equation: E = E₀ − (2.303 RT / nF) × pH  (≈ 59.16 mV/pH at 25°C)",
      "pH + pOH = 14  (at 25°C)",
    ],
    safetyTips: [
      "Keep the glass sensing bulb hydrated in storage solution (3M KCl) — never let it dry out.",
      "Blot the electrode gently with lint-free tissue — never wipe or rub the fragile glass bulb.",
      "Rinse thoroughly with distilled water between every sample and buffer.",
    ],
    steps: [
      "Power on the pH meter and allow a 5–10 minute warm-up if required by your bench model.",
      "Rinse the electrode with distilled water and gently blot dry with clean tissue.",
      "Calibrate using pH 7.00 buffer first, then slope-calibrate with pH 4.00 (acidic) or 9.20/10.00 (alkaline).",
      "Rinse and blot again, then immerse the electrode bulb fully into the stirred test sample.",
      "Wait for the reading/stability icon to stop drifting and record both pH and temperature.",
      "Rinse with distilled water and store the tip capped in KCl storage solution.",
    ],
  },
];

function buildOfflineEquipmentGuide(
  question: string,
  primaryContent: string,
  primarySteps: string[],
  primaryInstrument: string,
  primaryPending: boolean,
  hasStrongRagMatch: boolean
) {
  const matchedProfile = OFFLINE_LAB_REFERENCE.find((p) => p.pattern.test(question));
  if (matchedProfile) {
    return {
      equipmentName: matchedProfile.equipmentName,
      whatIsIt: matchedProfile.whatIsIt,
      primaryUse: matchedProfile.primaryUse,
      useCases: matchedProfile.useCases,
      formulas: matchedProfile.formulas,
      safetyTips: matchedProfile.safetyTips,
      answer: hasStrongRagMatch && !primaryPending ? `${matchedProfile.whatIsIt} Grounded against your indexed lab manual excerpts.` : matchedProfile.whatIsIt,
      steps: primarySteps.length >= 3 ? primarySteps : matchedProfile.steps,
      groundingSource:
        hasStrongRagMatch && !primaryPending
          ? ("hybrid_rag_plus_knowledge" as const)
          : ("general_lab_knowledge" as const),
    };
  }

  return {
    equipmentName: primaryInstrument || "University Lab Equipment",
    whatIsIt:
      primaryContent.length > 20
        ? primaryContent.slice(0, 260)
        : "Retrieved directly from your uploaded department SOP manual corpus.",
    primaryUse: "Follow the verified SOP procedure below to operate, calibrate, and record observations safely.",
    useCases: [
      "Undergraduate practical experiments referenced in your department manual",
      "Baseline calibration & repeatability verification",
    ],
    formulas: [],
    safetyTips: [
      "Verify power, grounding, and personal protective equipment (goggles/lab coat) before starting.",
      "Confirm front-panel ratings against your printed lab manual before energizing.",
    ],
    answer: primaryContent,
    steps: primarySteps.length > 0 ? primarySteps : [primaryContent],
    groundingSource:
      hasStrongRagMatch && !primaryPending
        ? ("rag_pdf" as const)
        : ("general_lab_knowledge" as const),
  };
}

function parseJsonSafely<T>(raw: string): T | null {
  try {
    const trimmed = raw.trim();
    const cleaned = trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
    return JSON.parse(cleaned) as T;
  } catch {
    return null;
  }
}

/**
 * POST /api/helper/ask
 * Universal Multimodal Lab Equipment Tutor & SOP RAG Chatbot.
 * Supports ANY lab instrument (from uploaded 340-chunk PDF corpus, general
 * scientific knowledge, voice transcripts, or uploaded/snapped photos) and
 * returns a rich structured guide: What It Is, Primary Use, Use Cases, Formulas,
 * End-to-End SOP Steps, Safety Tips, and Honest PDF Citations.
 */
helperRouter.post("/ask", async (req, res) => {
  const parsed = AskHelperSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Enter a question or capture/upload an instrument photo." });
    return;
  }

  const { question, labFilter, imageBase64, imageMimeType, mode } = parsed.data;
  const safety = runSafetyGate({ stage: "PRE_AI", text: question });

  if (safety.triggered) {
    res.json({
      hazardLocked: true,
      safety,
      answer:
        "Safety Gate halted instructions because your message references a potential electrical/fire hazard. Stop using the equipment, notify the Lab In-Charge immediately, or switch to Lab Fault Help to dispatch a technician.",
      steps: [],
      citations: [],
      classification: classifyLabQuery(question),
      generatedBy: "deterministic-safety-gate",
    });
    return;
  }

  const cacheKey = !imageBase64
    ? `${mode}:${labFilter ?? "ALL"}:${question.toLowerCase().replace(/\s+/g, " ").trim()}`
    : null;
  if (cacheKey) {
    const cached = helperCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      res.json({ ...cached.payload, cacheHit: true });
      return;
    }
  }

  const classification = classifyLabQuery(question);
  const hits = retrieveManualHits(question, {
    labFilter,
    limit: 4,
  });

  const primary = hits[0].chunk;
  const topScore = hits[0]?.score ?? 0;
  const hasStrongRagMatch = topScore >= 0.25 && !primary.pending_manual_upload;
  const citations = hits
    .filter((h) => h.score >= 0.12 || !h.chunk.pending_manual_upload)
    .slice(0, 3)
    .map((h) => toCitation(h.chunk, h.score));

  const fallbackGuide = buildOfflineEquipmentGuide(
    question,
    primary.content,
    primary.procedureSteps ?? [],
    primary.instrument,
    primary.pending_manual_upload,
    hasStrongRagMatch
  );

  let equipmentName = fallbackGuide.equipmentName;
  let whatIsIt = fallbackGuide.whatIsIt;
  let primaryUse = fallbackGuide.primaryUse;
  let useCases = fallbackGuide.useCases;
  let formulas = fallbackGuide.formulas;
  let safetyTips = fallbackGuide.safetyTips;
  let groundingSource: "rag_pdf" | "hybrid_rag_plus_knowledge" | "general_lab_knowledge" =
    fallbackGuide.groundingSource;
  let answer = fallbackGuide.answer;
  let steps = fallbackGuide.steps;
  let quickCheck = primary.quickCheck;
  let generatedBy = "rag-grounded-local";
  let isFallback = true;

  const withTimeout = <T,>(promise: Promise<T>, ms: number, label: string): Promise<T> =>
    new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
      promise.then(
        (val) => {
          clearTimeout(timer);
          resolve(val);
        },
        (err) => {
          clearTimeout(timer);
          reject(err);
        }
      );
    });

  const context = hits
    .map(
      (h) =>
        `[${h.chunk.chunkId} | ${h.chunk.lab} | ${h.chunk.sourceDoc} | ${h.chunk.pageRef} | score=${h.score}] ${h.chunk.instrument} — ${h.chunk.content.slice(0, 600)} Steps: ${(h.chunk.procedureSteps ?? []).join(" ; ")}`
    )
    .join("\n");

  const promptText = [
    `You are the LABLOOP Universal University Laboratory Equipment Tutor for Indian engineering & B.Sc. labs (Physics, Chemistry, Instrumentation & ECE, Bio Labs).`,
    `If an instrument photo is attached, CAREFULLY identify the exact equipment shown in the image (even if it is not inside the uploaded PDF manuals!) by inspecting knobs, dials, scales, screens, glassware, ports, or labels.`,
    `Always answer comprehensively for ANY lab equipment — whether it comes from the retrieved university PDF chunks below OR from verified general scientific/engineering knowledge.`,
    `HONEST CITATION RULE: Never invent or hallucinate PDF page numbers. If the retrieved SOP chunks directly match the equipment, set groundingSource to "rag_pdf" or "hybrid_rag_plus_knowledge". If the equipment is outside the uploaded PDFs, use accurate verified scientific/textbook knowledge and set groundingSource to "general_lab_knowledge".`,
    `SAFETY RULE: Never advise opening live chassis, mouth-pipetting, measuring voltage on an A/mA jack, or ignoring electrical/chemical hazards.`,
    `Student question: "${question}"`,
    `Retrieved SOP corpus excerpts:\n${context}`,
    `Return ONLY valid JSON with these exact keys:`,
    `- equipmentName: string (precise name of the instrument)`,
    `- whatIsIt: string (clear 1-2 sentence explanation of what it is & working principle)`,
    `- primaryUse: string (concise sentence on its main purpose in the lab)`,
    `- useCases: string[] (3 to 5 specific lab experiments / practical applications)`,
    `- formulas: string[] (2 to 5 key governing formulas/equations with units, or [] if purely mechanical)`,
    `- answer: string (crisp 2-sentence overview tailored to the student's question/photo)`,
    `- steps: string[] (5 to 8 clear, imperative, end-to-end operating SOP steps from pre-check to shutdown)`,
    `- safetyTips: string[] (2 to 4 essential safety precautions)`,
    `- quickCheck: string (1 short self-check sentence students can verify on the bench)`,
    `- groundingSource: "rag_pdf" | "hybrid_rag_plus_knowledge" | "general_lab_knowledge"`,
  ].join("\n");

  interface StructuredAiReply {
    equipmentName?: string;
    whatIsIt?: string;
    primaryUse?: string;
    useCases?: string[];
    formulas?: string[];
    answer?: string;
    steps?: string[];
    safetyTips?: string[];
    quickCheck?: string;
    groundingSource?: "rag_pdf" | "hybrid_rag_plus_knowledge" | "general_lab_knowledge";
  }

  const applyAiOutput = (out: StructuredAiReply, providerLabel: string) => {
    if (!out.answer || !Array.isArray(out.steps) || out.steps.length === 0) return false;
    equipmentName = out.equipmentName?.trim() || equipmentName;
    whatIsIt = out.whatIsIt?.trim() || whatIsIt;
    primaryUse = out.primaryUse?.trim() || primaryUse;
    if (Array.isArray(out.useCases) && out.useCases.length > 0) useCases = out.useCases;
    if (Array.isArray(out.formulas)) formulas = out.formulas;
    if (Array.isArray(out.safetyTips) && out.safetyTips.length > 0) safetyTips = out.safetyTips;
    if (out.quickCheck?.trim()) quickCheck = out.quickCheck.trim();
    if (
      out.groundingSource === "rag_pdf" ||
      out.groundingSource === "hybrid_rag_plus_knowledge" ||
      out.groundingSource === "general_lab_knowledge"
    ) {
      groundingSource = out.groundingSource;
    }
    answer = out.answer.trim();
    steps = out.steps;
    generatedBy = providerLabel;
    isFallback = false;
    return true;
  };

  if (mode === "live") {
    // 1. Primary: Google Gemini (supports vision + rich structured JSON; 7.5s timeout)
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (apiKey && apiKey !== "MY_GEMINI_API_KEY") {
      try {
        const ai = new GoogleGenAI({
          apiKey,
          httpOptions: { headers: { "User-Agent": "labloop-v1" } },
        });

        const inputContent: Array<
          | { type: "text"; text: string }
          | { type: "image"; mime_type: string; data: string }
        > = [];

        if (imageBase64 && imageMimeType) {
          const cleanBase64 = imageBase64.replace(/^data:[^;]+;base64,/, "");
          inputContent.push({
            type: "image",
            mime_type: imageMimeType,
            data: cleanBase64,
          });
        }
        inputContent.push({ type: "text", text: promptText });

        const interaction = await withTimeout(
          ai.interactions.create({
            model: "gemini-helium",
            input: inputContent,
            generation_config: { thinking_level: "low" },
            store: false,
            response_format: {
              type: "text",
              mime_type: "application/json",
              schema: {
                type: "object",
                properties: {
                  equipmentName: { type: "string" },
                  whatIsIt: { type: "string" },
                  primaryUse: { type: "string" },
                  useCases: { type: "array", items: { type: "string" } },
                  formulas: { type: "array", items: { type: "string" } },
                  answer: { type: "string" },
                  steps: { type: "array", items: { type: "string" } },
                  safetyTips: { type: "array", items: { type: "string" } },
                  quickCheck: { type: "string" },
                  groundingSource: {
                    type: "string",
                    enum: ["rag_pdf", "hybrid_rag_plus_knowledge", "general_lab_knowledge"],
                  },
                },
                required: [
                  "equipmentName",
                  "whatIsIt",
                  "primaryUse",
                  "useCases",
                  "formulas",
                  "answer",
                  "steps",
                  "safetyTips",
                  "groundingSource",
                ],
              },
            },
          }),
          7500,
          "Gemini"
        );

        const out = parseJsonSafely<StructuredAiReply>(interaction.output_text ?? "");
        if (out) applyAiOutput(out, "gemini-helium");
      } catch (err) {
        console.warn("[LABLOOP Helper] Gemini fast fallback:", err instanceof Error ? err.message : err);
      }
    }

    // 2. Fast backup: Mistral (`mistral-small-latest`, 6s timeout)
    const mistralKey = process.env.MISTRAL_API_KEY?.trim();
    if (isFallback && mistralKey) {
      try {
        const model = process.env.MISTRAL_MODEL?.trim() || "mistral-small-latest";
        const resp = await fetch("https://api.mistral.ai/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${mistralKey}`,
            "Content-Type": "application/json",
            "User-Agent": "labloop-v1",
          },
          body: JSON.stringify({
            model,
            response_format: { type: "json_object" },
            messages: [{ role: "user", content: promptText }],
          }),
          signal: AbortSignal.timeout(6000),
        });
        if (resp.ok) {
          const data = (await resp.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
          };
          const out = parseJsonSafely<StructuredAiReply>(data.choices?.[0]?.message?.content ?? "");
          if (out) applyAiOutput(out, "mistral");
        }
      } catch (err) {
        console.warn("[LABLOOP Helper] Mistral fallback:", err instanceof Error ? err.message : err);
      }
    }

    // 3. Fast free backup: OpenRouter (6s timeout)
    const openRouterKey = process.env.OPENROUTER_API_KEY?.trim();
    if (isFallback && openRouterKey) {
      try {
        const model = process.env.OPENROUTER_MODEL?.trim() || "google/gemma-3-27b-it:free";
        const resp = await fetch("https://openrouter.ai/api/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${openRouterKey}`,
            "Content-Type": "application/json",
            "User-Agent": "labloop-v1",
          },
          body: JSON.stringify({
            model,
            response_format: { type: "json_object" },
            messages: [{ role: "user", content: promptText }],
          }),
          signal: AbortSignal.timeout(6000),
        });
        if (resp.ok) {
          const data = (await resp.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
          };
          const out = parseJsonSafely<StructuredAiReply>(data.choices?.[0]?.message?.content ?? "");
          if (out) applyAiOutput(out, "openrouter");
        }
      } catch (err) {
        console.warn("[LABLOOP Helper] OpenRouter fallback:", err instanceof Error ? err.message : err);
      }
    }
  }

  // POST_AI safety guard — double-check generated steps never mention unsafe bypasses
  const postSafety = runSafetyGate({
    stage: "POST_AI",
    text: [answer, ...steps].join(" "),
  });

  const responsePayload = {
    hazardLocked: false,
    safety: postSafety.triggered ? postSafety : safety,
    equipmentName,
    whatIsIt,
    primaryUse,
    useCases,
    formulas,
    safetyTips,
    groundingSource,
    answer,
    steps,
    quickCheck,
    citations: groundingSource === "general_lab_knowledge" ? citations.filter((c) => (c.score ?? 0) >= 0.35) : citations,
    classification,
    mlMetrics: getMlMetrics(),
    generatedBy,
    isFallback,
  };

  if (cacheKey) {
    if (helperCache.size >= HELPER_CACHE_MAX) {
      const oldestKey = helperCache.keys().next().value;
      if (oldestKey) helperCache.delete(oldestKey);
    }
    helperCache.set(cacheKey, {
      expiresAt: Date.now() + HELPER_CACHE_TTL_MS,
      payload: responsePayload,
    });
  }

  res.json(responsePayload);
});

/**
 * POST /api/helper/visual-guide
 * Generates a single 9:16 or 16:9 illustrated 6-to-9 panel SOP animation image via Gemini Image
 * (with grounded SVG storyboard fallback) enforcing strict 5/day per-student quota.
 */
helperRouter.post("/visual-guide", async (req, res) => {
  const parsed = VisualGuideRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Select your name from attendance and enter what you want to visualize." });
    return;
  }

  const {
    studentId,
    studentProfile,
    instrumentName,
    taskPrompt,
    labFilter,
    aspectRatio,
    panelCount,
    imageProvider,
    mode,
  } = parsed.data;

  const combinedSafetyText = [instrumentName ?? "", taskPrompt].join(" ").trim();
  const safety = runSafetyGate({ stage: "PRE_AI", text: combinedSafetyText });
  if (safety.triggered) {
    res.status(400).json({
      error: `Blocked by Safety Gate (${safety.matchedKeywords.join(", ")}). Hazard scenes are excluded from self-service visual guides.`,
      safety,
    });
    return;
  }

  const quota = store.consumeVisualQuota(studentId, studentProfile);
  if (!quota.allowed || !quota.entry) {
    res.status(429).json({
      error: quota.error ?? "Visual guide quota reached.",
      remaining: 0,
    });
    return;
  }

  const retrievalQuery = [instrumentName ?? "", taskPrompt].join(" ").trim();
  const hits = retrieveManualHits(retrievalQuery, { labFilter, limit: 2 });
  const guide = await generateVisualProcedureGuide({
    studentName: quota.entry.name,
    instrumentName: instrumentName?.trim() || undefined,
    taskPrompt,
    matchedChunks: hits.map((h) => h.chunk),
    quotaUsed: quota.entry.visualQuotaUsed,
    quotaLimit: VISUAL_QUOTA_LIMIT,
    aspectRatio,
    panelCount,
    imageProvider,
    mode,
  });

  res.json({
    guide,
    student: quota.entry,
    remaining: quota.remaining,
    attendance: store.getAttendance(),
  });
});
