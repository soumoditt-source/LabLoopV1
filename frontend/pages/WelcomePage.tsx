/**
 * @file WelcomePage.tsx
 * @description Animated entry landing page for LABLOOP.
 *
 * Key responsibilities:
 *  - Presents the bespoke animated LABLOOP logo and Framer Motion scientific
 *    glassware/measurement showcase (`LabGlassScene`).
 *  - Triggers an offline-capable 15-20s female AI welcome voice brief on every
 *    entry via `useWelcomeVoice` (with Play/Replay/Stop controls & transcript).
 *  - Displays REAL live counts fetched from the Express API (indexed SOP chunks,
 *    tracked instruments, available technicians, open tickets, attendance today)
 *    with zero hardcoded fake telemetry.
 *  - Routes directly into Student, Lab In-Charge, Technician, QR Assets, or
 *    the side-by-side 3-Panel Live View.
 */

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Beaker,
  BookOpen,
  Bot,
  ClipboardCheck,
  LogIn,
  LogOut,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Square,
  User,
  Volume2,
  VolumeX,
  Wrench,
} from "lucide-react";
import { LabGlassScene } from "../components/LabGlassScene.tsx";
import { LabLoopLogo } from "../components/LabLoopLogo.tsx";
import { LabScientistBot } from "../components/LabScientistBot.tsx";
import { useWelcomeVoice, WELCOME_SCRIPT } from "../lib/useWelcomeVoice.ts";
import type {
  Asset,
  AttendanceEntry,
  LabSession,
  MlMetrics,
  Technician,
  Ticket,
} from "../types.ts";

export type UserRole = "student" | "admin" | "technician";

export interface UserProfile {
  name: string;
  idCode: string;
  role: UserRole;
}

interface WelcomePageProps {
  assets: Asset[];
  technicians: Technician[];
  tickets: Ticket[];
  session: LabSession;
  attendance: AttendanceEntry[];
  mlMetrics: MlMetrics | null;
  activeProfile?: UserProfile | null;
  onLoginProfile?: (profile: UserProfile) => void;
  onLogoutProfile?: () => void;
  onNavigate: (route: "student" | "admin" | "technician" | "qr") => void;
  onOpenThreePanel: () => void;
}

const ROLE_OPTIONS: Array<{
  id: UserRole;
  label: string;
  idLabel: string;
  idPlaceholder: string;
  guestName: string;
  guestId: string;
  activeTab: string;
  buttonClass: string;
}> = [
  {
    id: "student",
    label: "Student",
    idLabel: "Roll No.",
    idPlaceholder: "e.g. JU-ECE-2026-14",
    guestName: "Lab Student",
    guestId: "GUEST-STU-01",
    activeTab: "bg-teal-600 text-white shadow-xs",
    buttonClass: "bg-teal-700 hover:bg-teal-800 text-white",
  },
  {
    id: "admin",
    label: "Lab In-Charge",
    idLabel: "Faculty / Lab ID",
    idPlaceholder: "e.g. FAC-ECE-03",
    guestName: "Lab In-Charge",
    guestId: "GUEST-FAC-01",
    activeTab: "bg-indigo-600 text-white shadow-xs",
    buttonClass: "bg-indigo-700 hover:bg-indigo-800 text-white",
  },
  {
    id: "technician",
    label: "Technician",
    idLabel: "Staff ID",
    idPlaceholder: "e.g. TECH-02",
    guestName: "Lab Technician",
    guestId: "GUEST-TECH-01",
    activeTab: "bg-amber-500 text-white shadow-xs",
    buttonClass: "bg-amber-600 hover:bg-amber-700 text-white",
  },
];

const WORKFLOW_STEPS = [
  {
    index: "01",
    title: "Check in & show",
    detail: "Mark lab attendance, scan an instrument QR tag, upload or snap a photo, or speak your question.",
    badgeClass: "bg-teal-100 text-teal-800 border-teal-200",
  },
  {
    index: "02",
    title: "Safety gate & RAG",
    detail: "Deterministic PRE/POST safety rules lock electrical hazards while vector + BM25 retrieve SOP steps.",
    badgeClass: "bg-cyan-100 text-cyan-800 border-cyan-200",
  },
  {
    index: "03",
    title: "Visual SOP & dispatch",
    detail: "Generate 6-to-9 panel 9:16/16:9 animated guides using fast free models, or escalate with a tech score.",
    badgeClass: "bg-indigo-100 text-indigo-800 border-indigo-200",
  },
  {
    index: "04",
    title: "Live closed-loop sync",
    detail: "Server-Sent Events update Student, Lab In-Charge, and Technician views instantly with zero page reloads.",
    badgeClass: "bg-amber-100 text-amber-800 border-amber-200",
  },
];

export function WelcomePage({
  assets,
  technicians,
  tickets,
  session,
  attendance,
  mlMetrics,
  activeProfile = null,
  onLoginProfile,
  onLogoutProfile,
  onNavigate,
  onOpenThreePanel,
}: WelcomePageProps) {
  const voice = useWelcomeVoice(true);
  const [showTranscript, setShowTranscript] = useState(false);
  const [visualScene, setVisualScene] = useState<"bot" | "glassware">("bot");

  const [selectedRole, setSelectedRole] = useState<UserRole>(
    activeProfile?.role ?? "student"
  );
  const [displayName, setDisplayName] = useState(activeProfile?.name ?? "");
  const [idCode, setIdCode] = useState(activeProfile?.idCode ?? "");

  const roleConfig =
    ROLE_OPTIONS.find((r) => r.id === selectedRole) ?? ROLE_OPTIONS[0];

  // Live backend metrics — zero hardcoded mock numbers.
  const openTicketsCount = tickets.filter((t) => t.status !== "RESOLVED").length;
  const availableTechCount = technicians.filter((t) => t.available).length;
  const indexedChunksCount = mlMetrics?.indexedChunks ?? 0;

  const handleEnterWorkspace = (e: React.FormEvent) => {
    e.preventDefault();
    const profile: UserProfile = {
      name: displayName.trim() || roleConfig.guestName,
      idCode: idCode.trim() || roleConfig.guestId,
      role: selectedRole,
    };
    if (onLoginProfile) {
      onLoginProfile(profile);
    } else {
      onNavigate(selectedRole);
    }
  };

  const handleGuestDemo = () => {
    const profile: UserProfile = {
      name: roleConfig.guestName,
      idCode: roleConfig.guestId,
      role: selectedRole,
    };
    if (onLoginProfile) {
      onLoginProfile(profile);
    } else {
      onNavigate(selectedRole);
    }
  };

  return (
    <div className="relative overflow-x-clip bg-gradient-to-b from-cyan-50/45 via-slate-50 to-indigo-50/35">
      {/* Ambient 60fps floating color orbs (GPU transform only) */}
      <div className="pointer-events-none fixed inset-0 -z-0 overflow-hidden" aria-hidden="true">
        <motion.div
          className="absolute -left-24 top-20 h-72 w-72 rounded-full bg-teal-300/20 blur-3xl"
          animate={{ x: [0, 36, 0], y: [0, 22, 0] }}
          transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
          style={{ willChange: "transform" }}
        />
        <motion.div
          className="absolute -right-24 top-12 h-80 w-80 rounded-full bg-indigo-300/20 blur-3xl"
          animate={{ x: [0, -32, 0], y: [0, 28, 0] }}
          transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
          style={{ willChange: "transform" }}
        />
        <motion.div
          className="absolute bottom-10 left-1/3 h-64 w-64 rounded-full bg-amber-200/25 blur-3xl"
          animate={{ x: [0, 24, 0], y: [0, -24, 0] }}
          transition={{ duration: 11, repeat: Infinity, ease: "easeInOut" }}
          style={{ willChange: "transform" }}
        />
      </div>

      <section className="relative z-10 mx-auto max-w-[1280px] px-4 py-8 sm:px-6 lg:py-12">
        {/* Two-column balanced hero */}
        <div className="grid items-stretch gap-8 lg:grid-cols-12">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col justify-between lg:col-span-6"
          >
            <div>
              {/* Brand lockup with animated flask-waveform logo */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <LabLoopLogo size={46} animated />
                  <div>
                    <div className="flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900">
                      LABLOOP
                      <span className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-teal-800">
                        <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                        Live RAG
                      </span>
                    </div>
                    <div className="text-xs text-slate-500">
                      Physics · Chemistry · Instrumentation &amp; ECE · Bio Labs
                    </div>
                  </div>
                </div>
              </div>

              <h1
                className="mt-5 max-w-xl font-bold tracking-tight text-slate-950"
                style={{
                  fontSize: "clamp(2.05rem, 3.6vw, 3.2rem)",
                  lineHeight: 1.07,
                  textWrap: "balance",
                }}
              >
                Your lab assistant, from{" "}
                <span className="bg-[linear-gradient(90deg,#0f766e_0%,#0284c7_50%,#4f46e5_100%)] bg-clip-text text-transparent">
                  glassware check
                </span>{" "}
                to live repair.
              </h1>

              <p className="mt-3 max-w-lg text-sm leading-relaxed text-slate-600 sm:text-base">
                Zero long complaint forms — sign in with one click, scan a bench tag,
                upload up to 13+ SOP manuals into vector RAG, generate animated 6–9 step
                guides, and dispatch technicians live.
              </p>

              {/* Quick Intro Role Sign-In Card (non-blocking — Guest Demo enabled) */}
              <form
                onSubmit={handleEnterWorkspace}
                className="mt-5 rounded-2xl border border-slate-200/90 bg-white/90 p-4 shadow-sm backdrop-blur-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                    <LogIn className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                    Quick Workspace Login
                  </div>
                  {activeProfile ? (
                    <div className="flex items-center gap-2 text-[11px]">
                      <span className="font-medium text-teal-800">
                        Signed in as {activeProfile.name}
                      </span>
                      {onLogoutProfile && (
                        <button
                          type="button"
                          onClick={onLogoutProfile}
                          className="inline-flex items-center gap-1 font-semibold text-slate-500 hover:text-slate-900"
                        >
                          <LogOut className="h-3 w-3" aria-hidden="true" />
                          Switch
                        </button>
                      )}
                    </div>
                  ) : (
                    <span className="text-[11px] text-slate-500">
                      No password required
                    </span>
                  )}
                </div>

                {/* Color-coded role tabs */}
                <div
                  className="mt-3 grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1"
                  role="tablist"
                  aria-label="Choose your lab role"
                >
                  {ROLE_OPTIONS.map((role) => {
                    const active = selectedRole === role.id;
                    return (
                      <button
                        key={role.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setSelectedRole(role.id)}
                        className={`rounded-lg px-2 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                          active
                            ? role.activeTab
                            : "text-slate-600 hover:bg-white/70 hover:text-slate-900"
                        }`}
                      >
                        {role.label}
                      </button>
                    );
                  })}
                </div>

                {/* Optional Name & Roll/Lab ID */}
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 flex items-center gap-1 text-[11px] font-medium text-slate-600">
                      <User className="h-3 w-3" aria-hidden="true" />
                      Your Name
                    </span>
                    <input
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder={roleConfig.guestName}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 outline-none transition-colors focus:border-teal-600"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-[11px] font-medium text-slate-600">
                      {roleConfig.idLabel}
                    </span>
                    <input
                      type="text"
                      value={idCode}
                      onChange={(e) => setIdCode(e.target.value)}
                      placeholder={roleConfig.idPlaceholder}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono text-slate-900 outline-none transition-colors focus:border-teal-600"
                    />
                  </label>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold shadow-xs transition-all hover:-translate-y-0.5 whitespace-nowrap ${roleConfig.buttonClass}`}
                  >
                    Enter {roleConfig.label} Workspace
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={handleGuestDemo}
                    className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap"
                  >
                    1-Tap Guest
                  </button>
                </div>
              </form>

              {/* Offline-capable Female AI Welcome Voice Control */}
              <div className="mt-4 rounded-xl border border-slate-200 bg-white/90 p-3 backdrop-blur-xs">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center gap-0.5 rounded-lg bg-slate-900"
                      aria-hidden="true"
                    >
                      {[0.4, 0.85, 0.6, 1, 0.5].map((h, i) => (
                        <motion.span
                          key={i}
                          className="w-0.5 rounded-full bg-cyan-400"
                          style={{ height: 16, transformOrigin: "center" }}
                          animate={
                            voice.speaking
                              ? { scaleY: [0.3, h, 0.35] }
                              : { scaleY: 0.25 }
                          }
                          transition={
                            voice.speaking
                              ? {
                                  duration: 0.55 + i * 0.08,
                                  repeat: Infinity,
                                  ease: "easeInOut",
                                }
                              : { duration: 0.2 }
                          }
                        />
                      ))}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900">
                        AI Lab Assistant Intro (18s)
                      </div>
                      <div className="truncate text-[11px] text-slate-500">
                        {voice.supported
                          ? voice.speaking
                            ? `Speaking · ${voice.voiceLabel}`
                            : voice.blockedByAutoplay
                              ? "Tap Play to hear the welcome brief (browser muted autoplay)"
                              : `Ready · ${voice.voiceLabel}`
                          : "Speech synthesis not available in this browser"}
                      </div>
                    </div>
                  </div>

                  {voice.supported && (
                    <div className="flex items-center gap-1.5 shrink-0">
                      {voice.speaking ? (
                        <button
                          type="button"
                          onClick={voice.stop}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
                        >
                          <Square className="h-3 w-3" aria-hidden="true" />
                          Stop
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={voice.play}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
                        >
                          {voice.progress >= 99 ? (
                            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          {voice.progress >= 99 ? "Replay" : "Play Voice"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={voice.toggleMute}
                        aria-label={voice.muted ? "Unmute welcome voice" : "Mute welcome voice"}
                        className="rounded-lg border border-slate-300 bg-white p-1.5 text-slate-700 hover:bg-slate-50"
                      >
                        {voice.muted ? (
                          <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  )}
                </div>

                {/* Speaking progress track */}
                <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-slate-100">
                  <motion.div
                    className="h-full bg-[linear-gradient(90deg,#0d9488,#06b6d4,#6366f1)]"
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: voice.progress / 100 }}
                    style={{ transformOrigin: "left" }}
                    transition={{ duration: 0.15, ease: "linear" }}
                  />
                </div>

                <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
                  <span>Offline Web Speech synthesis fallback</span>
                  <button
                    type="button"
                    onClick={() => setShowTranscript((prev) => !prev)}
                    className="font-medium text-teal-800 underline-offset-2 hover:underline"
                  >
                    {showTranscript ? "Hide script" : "Read script"}
                  </button>
                </div>

                {showTranscript && (
                  <p className="mt-2 border-t border-slate-100 pt-2 text-xs leading-relaxed text-slate-600">
                    “{WELCOME_SCRIPT}”
                  </p>
                )}
              </div>
            </div>

            {/* Secondary Quick Links */}
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onOpenThreePanel}
                className="rounded-lg border border-indigo-200 bg-white px-4 py-2 text-xs font-semibold text-indigo-800 shadow-xs transition-all hover:-translate-y-0.5 hover:border-indigo-400 hover:bg-indigo-50 whitespace-nowrap"
              >
                Open 3-Panel Live View
              </button>
              <button
                type="button"
                onClick={() => onNavigate("qr")}
                className="inline-flex items-center gap-1.5 px-2 py-2 text-xs font-semibold text-slate-700 underline-offset-4 hover:text-teal-800 hover:underline whitespace-nowrap"
              >
                <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                QR &amp; Test Photos
              </button>
            </div>
          </motion.div>

          {/* Right Column: Interactive 60fps 2D/3D Animated Visual Showcase */}
          <motion.div
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.6, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col gap-3 lg:col-span-6"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-600">
                Interactive 60fps Lab Showcase
              </span>
              <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 shadow-xs">
                <button
                  type="button"
                  onClick={() => setVisualScene("bot")}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    visualScene === "bot"
                      ? "bg-teal-700 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Bot className="h-3 w-3" aria-hidden="true" />
                  4-Arm Lab Bot
                </button>
                <button
                  type="button"
                  onClick={() => setVisualScene("glassware")}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    visualScene === "glassware"
                      ? "bg-indigo-600 text-white"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  <Beaker className="h-3 w-3" aria-hidden="true" />
                  Lab Glassware
                </button>
              </div>
            </div>

            <div className="relative flex-1">
              <AnimatePresence mode="wait">
                {visualScene === "bot" ? (
                  <motion.div
                    key="scene-bot"
                    initial={{ opacity: 0, scale: 0.97 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.97 }}
                    transition={{ duration: 0.25, ease: "easeOut" }}
                    className="h-full"
                  >
                    <LabScientistBot />
                  </motion.div>
                ) : (
                  <motion.div
                    key="scene-glass"
                    initial={{ opacity: 0, scale: 0.97 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.97 }}
                    transition={{ duration: 0.25, ease: "easeOut" }}
                    className="h-full"
                  >
                    <LabGlassScene />
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        </div>

        {/* Full-width live data strip (directly from Express API state) */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.45 }}
          className="mt-10 grid grid-cols-2 gap-4 rounded-2xl border border-slate-200 bg-white/85 px-6 py-5 shadow-xs backdrop-blur-xs sm:grid-cols-5"
        >
          <div>
            <div className="font-mono text-2xl font-bold text-teal-700 tabular-nums">
              {indexedChunksCount}
            </div>
            <div className="mt-0.5 text-xs text-slate-500">Indexed SOP chunks</div>
          </div>
          <div>
            <div className="font-mono text-2xl font-bold text-cyan-700 tabular-nums">
              {assets.length}
            </div>
            <div className="mt-0.5 text-xs text-slate-500">Tracked lab assets</div>
          </div>
          <div>
            <div className="font-mono text-2xl font-bold text-indigo-700 tabular-nums">
              {availableTechCount}/{technicians.length}
            </div>
            <div className="mt-0.5 text-xs text-slate-500">Technicians ready</div>
          </div>
          <div>
            <div className="font-mono text-2xl font-bold text-amber-600 tabular-nums">
              {openTicketsCount}
            </div>
            <div className="mt-0.5 text-xs text-slate-500">Active tickets</div>
          </div>
          <div className="col-span-2 sm:col-span-1">
            <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {attendance.length}
            </div>
            <div className="mt-0.5 text-xs text-slate-500">
              {session.isOpen ? "Present (session open)" : "Present (session closed)"}
            </div>
          </div>
        </motion.div>

        {/* 3 Role Entry Workspaces */}
        <div className="mt-10">
          <h2 className="text-lg font-bold tracking-tight text-slate-900">
            Choose a workspace
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.4 }}
              onClick={() => onNavigate("student")}
              className="group flex flex-col justify-between rounded-xl border border-slate-200 border-t-4 border-t-teal-600 bg-white p-5 text-left shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-teal-300 hover:shadow-md"
            >
              <div>
                <div className="inline-flex rounded-lg bg-teal-50 p-2 text-teal-700">
                  <BookOpen className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-3 text-base font-semibold text-slate-900">
                  Student
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  Mark lab attendance, ask the SOP Helper Bot (voice, photo, or text),
                  draw 6-to-9 panel visual guides, and report equipment faults.
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-teal-800 group-hover:underline">
                Enter Student view <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
            </motion.button>

            <motion.button
              type="button"
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.4, delay: 0.06 }}
              onClick={() => onNavigate("admin")}
              className="group flex flex-col justify-between rounded-xl border border-slate-200 border-t-4 border-t-indigo-600 bg-white p-5 text-left shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-indigo-300 hover:shadow-md"
            >
              <div>
                <div className="inline-flex rounded-lg bg-indigo-50 p-2 text-indigo-700">
                  <ClipboardCheck className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-3 text-base font-semibold text-slate-900">
                  Lab In-Charge
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  Open or close live sessions, track real-time attendance, export Excel
                  (.xlsx) sheets, and drag-and-drop all 13+ SOP PDFs into Vector RAG.
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-indigo-800 group-hover:underline">
                Enter Admin console <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
            </motion.button>

            <motion.button
              type="button"
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.4, delay: 0.12 }}
              onClick={() => onNavigate("technician")}
              className="group flex flex-col justify-between rounded-xl border border-slate-200 border-t-4 border-t-amber-500 bg-white p-5 text-left shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-amber-300 hover:shadow-md"
            >
              <div>
                <div className="inline-flex rounded-lg bg-amber-50 p-2 text-amber-700">
                  <Wrench className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="mt-3 text-base font-semibold text-slate-900">
                  Technician
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  Work the priority repair queue with urgent hazards pinned on top, match
                  score breakdowns, manual citations, and voice repair notes.
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-amber-800 group-hover:underline">
                Enter Technician queue <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </span>
            </motion.button>
          </div>
        </div>

        {/* 4-Step Closed-Loop Overview */}
        <div className="mt-12 border-t border-slate-200 pt-8">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <ShieldCheck className="h-4 w-4 text-teal-700" aria-hidden="true" />
            How the closed loop works
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {WORKFLOW_STEPS.map((step, idx) => (
              <motion.div
                key={step.index}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.35, delay: idx * 0.05 }}
                className="rounded-xl border border-slate-200 bg-white/85 p-4 shadow-xs"
              >
                <span
                  className={`inline-flex rounded-md border px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${step.badgeClass}`}
                >
                  {step.index}
                </span>
                <div className="mt-2.5 text-sm font-semibold text-slate-900">
                  {step.title}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {step.detail}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
