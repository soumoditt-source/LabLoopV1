/**
 * @file App.tsx
 * @description Root application shell for LABLOOP.
 * Manages client-side route navigation (`/`, `/student`, `/admin`, `/technician`,
 * `/qr`), 3-Panel Live View toggle, initial hydration from the Express REST API,
 * and real-time Server-Sent Events (`/api/stream`) synchronization across all views.
 */

import { useEffect, useState } from "react";
import { LabLoopLogo } from "./components/LabLoopLogo.tsx";
import { ResilienceFooter } from "./components/ResilienceFooter.tsx";
import { ScrollProgressBar } from "./components/ScrollProgressBar.tsx";
import {
  fetchHealth,
  fetchInitialState,
  resetDemoData,
  type StreamPayload,
} from "./lib/api.ts";
import { AdminView } from "./pages/AdminView.tsx";
import { QrCodesPage } from "./pages/QrCodesPage.tsx";
import { StudentView } from "./pages/StudentView.tsx";
import { TechnicianView } from "./pages/TechnicianView.tsx";
import { WelcomePage, type UserProfile } from "./pages/WelcomePage.tsx";
import type {
  Asset,
  AttendanceEntry,
  LabSession,
  MlMetrics,
  ProviderMode,
  Technician,
  Ticket,
} from "./types.ts";

type ActiveRoute = "welcome" | "student" | "admin" | "technician" | "qr";

const FALLBACK_SESSION: LabSession = {
  id: "SES-INIT",
  isOpen: false,
  labName: "Instrumentation & ECE Lab",
  date: new Date().toISOString().slice(0, 10),
  timeSlot: "10:00 AM – 12:30 PM",
  inChargeName: "",
  courseCode: "",
  experimentTitle: "",
  updatedAt: new Date().toISOString(),
};

function readRouteFromPath(): ActiveRoute {
  const path = window.location.pathname.toLowerCase();
  if (path.startsWith("/student")) return "student";
  if (path.startsWith("/admin")) return "admin";
  if (path.startsWith("/technician")) return "technician";
  if (path.startsWith("/qr")) return "qr";
  return "welcome";
}

const ATTENDANCE_STORAGE_KEY = "labloop_attendance_v2";
const ACTIVE_STUDENT_STORAGE_KEY = "labloop_active_student_id";

/**
 * Merges attendance entries from server/SSE and browser localStorage keyed by
 * `ROLLNO__DATE`, always keeping the highest `visualQuotaUsed` and latest info.
 * Prevents Vercel serverless cold starts (which return `attendance: []`) from
 * wiping out students who already checked in.
 */
function mergeAttendanceLists(
  current: AttendanceEntry[],
  incoming: AttendanceEntry[]
): AttendanceEntry[] {
  const map = new Map<string, AttendanceEntry>();
  const keyOf = (e: AttendanceEntry) =>
    `${e.rollNo.trim().toUpperCase()}__${e.date.trim()}`;

  for (const item of current) {
    if (item?.rollNo && item?.date) {
      map.set(keyOf(item), item);
    }
  }
  for (const item of incoming) {
    if (!item?.rollNo || !item?.date) continue;
    const key = keyOf(item);
    const prev = map.get(key);
    if (!prev) {
      map.set(key, item);
    } else {
      const mergedQuota = Math.max(prev.visualQuotaUsed ?? 0, item.visualQuotaUsed ?? 0);
      const newer =
        (item.timestamp || "").localeCompare(prev.timestamp || "") >= 0 ? item : prev;
      map.set(key, {
        ...newer,
        id: prev.id || item.id,
        visualQuotaUsed: Math.min(mergedQuota, newer.visualQuotaLimit || 5),
      });
    }
  }
  return Array.from(map.values()).sort((a, b) =>
    (b.timestamp || "").localeCompare(a.timestamp || "")
  );
}

function readStoredAttendance(): AttendanceEntry[] {
  try {
    const raw = window.localStorage.getItem(ATTENDANCE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as AttendanceEntry[]) : [];
  } catch {
    return [];
  }
}

function writeStoredAttendance(entries: AttendanceEntry[]): void {
  try {
    window.localStorage.setItem(ATTENDANCE_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota issues
  }
}

function readStoredActiveStudentId(): string {
  try {
    return window.localStorage.getItem(ACTIVE_STUDENT_STORAGE_KEY) || "";
  } catch {
    return "";
  }
}

function writeStoredActiveStudentId(id: string): void {
  try {
    if (id) {
      window.localStorage.setItem(ACTIVE_STUDENT_STORAGE_KEY, id);
    } else {
      window.localStorage.removeItem(ACTIVE_STUDENT_STORAGE_KEY);
    }
  } catch {
    // Ignore storage issues
  }
}

export default function App() {
  const [route, setRoute] = useState<ActiveRoute>(() => readRouteFromPath());
  const [threePanelMode, setThreePanelMode] = useState(false);

  const [assets, setAssets] = useState<Asset[]>([]);
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [session, setSession] = useState<LabSession>(FALLBACK_SESSION);
  const [attendance, setAttendance] = useState<AttendanceEntry[]>(() => readStoredAttendance());
  const [activeStudentId, setActiveStudentIdState] = useState<string>(() =>
    readStoredActiveStudentId()
  );
  const [mlMetrics, setMlMetrics] = useState<MlMetrics | null>(null);
  const [selectedAssetId, setSelectedAssetId] = useState("LAB3-CRO-04");

  const setActiveStudentId = (id: string) => {
    setActiveStudentIdState(id);
    writeStoredActiveStudentId(id);
  };

  const handleUpsertAttendance = (entry: AttendanceEntry, selectAsActive = false) => {
    setAttendance((prev) => {
      const next = mergeAttendanceLists(prev, [entry]);
      writeStoredAttendance(next);
      return next;
    });
    if (selectAsActive) {
      setActiveStudentId(entry.id);
    }
  };

  // Ensure activeStudentId always points to an existing student when list changes
  useEffect(() => {
    writeStoredAttendance(attendance);
    if (attendance.length === 0) return;
    if (!activeStudentId || !attendance.some((a) => a.id === activeStudentId)) {
      setActiveStudentId(attendance[0].id);
    }
  }, [attendance, activeStudentId]);

  const [providerMode, setProviderMode] = useState<ProviderMode>("live");
  const [lastProviderLabel, setLastProviderLabel] = useState("ready");
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);

  const [activeProfile, setActiveProfile] = useState<UserProfile | null>(() => {
    try {
      const raw = window.localStorage.getItem("labloop_profile");
      if (!raw) return null;
      const parsed = JSON.parse(raw) as UserProfile;
      if (parsed && typeof parsed.name === "string" && parsed.role) return parsed;
    } catch {
      // Ignore malformed storage entries
    }
    return null;
  });

  const handleLoginProfile = (profile: UserProfile) => {
    setActiveProfile(profile);
    try {
      window.localStorage.setItem("labloop_profile", JSON.stringify(profile));
    } catch {
      // Ignore storage quota issues
    }
    navigate(profile.role);
  };

  const handleLogoutProfile = () => {
    setActiveProfile(null);
    try {
      window.localStorage.removeItem("labloop_profile");
    } catch {
      // Ignore storage errors
    }
  };

  const navigate = (next: ActiveRoute) => {
    setThreePanelMode(false);
    setRoute(next);
    const nextPath =
      next === "welcome"
        ? "/"
        : next === "student"
          ? "/student"
          : next === "admin"
            ? "/admin"
            : next === "technician"
              ? "/technician"
              : "/qr";
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, "", nextPath);
    }
  };

  useEffect(() => {
    const onPop = () => setRoute(readRouteFromPath());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      try {
        const [initial, health] = await Promise.all([
          fetchInitialState(),
          fetchHealth(),
        ]);
        if (!active) return;
        setAssets(initial.assets);
        setTechnicians(initial.technicians);
        setTickets(initial.tickets);
        if (initial.session) setSession(initial.session);
        setAttendance((prev) => {
          const merged = mergeAttendanceLists(prev, initial.attendance ?? []);
          writeStoredAttendance(merged);
          return merged;
        });
        setMlMetrics(initial.mlMetrics ?? health.ml);
        setGeminiConfigured(health.providers.geminiConfigured);
        if (initial.assets.length > 0) {
          setSelectedAssetId((prev) =>
            initial.assets.some((a) => a.id === prev) ? prev : initial.assets[0].id
          );
        }
      } catch (err) {
        if (active) {
          setLoadError(
            err instanceof Error ? err.message : "Failed to connect to LABLOOP server"
          );
        }
      }
    }

    void bootstrap();

    const source = new EventSource("/api/stream");
    source.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data) as StreamPayload;
        if (Array.isArray(payload.tickets)) setTickets(payload.tickets);
        if (Array.isArray(payload.technicians)) setTechnicians(payload.technicians);
        if (Array.isArray(payload.assets)) setAssets(payload.assets);
        if (payload.session) setSession(payload.session);
        if (Array.isArray(payload.attendance) && payload.attendance.length > 0) {
          setAttendance((prev) => {
            const merged = mergeAttendanceLists(prev, payload.attendance ?? []);
            writeStoredAttendance(merged);
            return merged;
          });
        }
        if (payload.mlMetrics) setMlMetrics(payload.mlMetrics);
      } catch {
        // Ignore ping frames
      }
    };

    return () => {
      active = false;
      source.close();
    };
  }, []);

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      await resetDemoData();
      setAttendance([]);
      writeStoredAttendance([]);
      setActiveStudentId("");
    } catch {
      setLoadError("Unable to reset demo data");
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      {/* Clean 3-zone top bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-6 px-4 py-3 sm:px-6">
          <button
            type="button"
            onClick={() => navigate("welcome")}
            className="inline-flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            <LabLoopLogo size={26} />
            <span>LABLOOP</span>
          </button>

          <nav className="flex items-center gap-5 text-sm font-medium overflow-x-auto">
            <button
              type="button"
              onClick={() => navigate("welcome")}
              className={`border-b-2 py-0.5 transition-colors whitespace-nowrap shrink-0 ${
                !threePanelMode && route === "welcome"
                  ? "border-teal-700 text-teal-800"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              }`}
            >
              Welcome
            </button>
            <button
              type="button"
              onClick={() => navigate("student")}
              className={`border-b-2 py-0.5 transition-colors whitespace-nowrap shrink-0 ${
                !threePanelMode && route === "student"
                  ? "border-teal-700 text-teal-800"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              }`}
            >
              Student
            </button>
            <button
              type="button"
              onClick={() => navigate("admin")}
              className={`border-b-2 py-0.5 transition-colors whitespace-nowrap shrink-0 ${
                !threePanelMode && route === "admin"
                  ? "border-teal-700 text-teal-800"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              }`}
            >
              Lab In-Charge
            </button>
            <button
              type="button"
              onClick={() => navigate("technician")}
              className={`border-b-2 py-0.5 transition-colors whitespace-nowrap shrink-0 ${
                !threePanelMode && route === "technician"
                  ? "border-teal-700 text-teal-800"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              }`}
            >
              Technician
            </button>
            <button
              type="button"
              onClick={() => navigate("qr")}
              className={`border-b-2 py-0.5 transition-colors whitespace-nowrap shrink-0 ${
                !threePanelMode && route === "qr"
                  ? "border-teal-700 text-teal-800"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              }`}
            >
              QR &amp; Test Photos
            </button>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            {activeProfile && (
              <div className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs md:flex whitespace-nowrap">
                <span
                  className={`h-2 w-2 rounded-full ${
                    activeProfile.role === "student"
                      ? "bg-teal-500"
                      : activeProfile.role === "admin"
                        ? "bg-indigo-500"
                        : "bg-amber-500"
                  }`}
                />
                <span className="font-semibold text-slate-800">{activeProfile.name}</span>
                <button
                  type="button"
                  onClick={() => {
                    handleLogoutProfile();
                    navigate("welcome");
                  }}
                  className="text-[11px] font-medium text-slate-500 underline-offset-2 hover:text-slate-900 hover:underline"
                >
                  Switch
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={() => setThreePanelMode((prev) => !prev)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                threePanelMode
                  ? "bg-teal-700 text-white hover:bg-teal-800"
                  : "bg-slate-900 text-white hover:bg-slate-800"
              }`}
            >
              {threePanelMode ? "Exit 3-Panel View" : "3-Panel Live View"}
            </button>
          </div>
        </div>
        <ScrollProgressBar loading={assets.length === 0 && !loadError} />
      </header>

      {loadError && (
        <div className="mx-auto mt-4 max-w-[1200px] px-4">
          <div className="rounded-md border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-900">
            {loadError}
          </div>
        </div>
      )}

      <div className="flex-1">
        {!threePanelMode && route === "welcome" && (
          <main>
            <WelcomePage
              assets={assets}
              technicians={technicians}
              tickets={tickets}
              session={session}
              attendance={attendance}
              mlMetrics={mlMetrics}
              activeProfile={activeProfile}
              onLoginProfile={handleLoginProfile}
              onLogoutProfile={handleLogoutProfile}
              onNavigate={(next) => navigate(next)}
              onOpenThreePanel={() => setThreePanelMode(true)}
            />
          </main>
        )}

        {!threePanelMode && route === "qr" && (
          <QrCodesPage
            assets={assets}
            onUseAssetInStudent={(assetId) => {
              setSelectedAssetId(assetId);
              navigate("student");
            }}
          />
        )}

        {/* Persistent workspace container: prevents unmounting & preserves in-flight image/chat requests across tab switches */}
        <main
          className={
            threePanelMode
              ? "mx-auto max-w-[1720px] px-3 py-4 sm:px-5"
              : route === "student" || route === "admin" || route === "technician"
                ? ""
                : "hidden"
          }
        >
          <div className={threePanelMode ? "grid gap-4 xl:grid-cols-3 lg:items-start" : ""}>
            <div
              className={
                threePanelMode
                  ? "rounded-xl border border-slate-200 bg-white/60 p-3"
                  : route === "student"
                    ? ""
                    : "hidden"
              }
            >
              <StudentView
                assets={assets}
                tickets={tickets}
                session={session}
                attendance={attendance}
                activeStudentId={activeStudentId}
                onSelectActiveStudentId={setActiveStudentId}
                onUpsertAttendance={handleUpsertAttendance}
                selectedAssetId={selectedAssetId}
                onSelectAssetId={setSelectedAssetId}
                mode={providerMode}
                onProviderUpdate={setLastProviderLabel}
                compact={threePanelMode}
              />
            </div>

            <div
              className={
                threePanelMode
                  ? "rounded-xl border border-slate-200 bg-white/60 p-3"
                  : route === "admin"
                    ? ""
                    : "hidden"
              }
            >
              <AdminView
                session={session}
                attendance={attendance}
                mlMetrics={mlMetrics}
                compact={threePanelMode}
              />
            </div>

            <div
              className={
                threePanelMode
                  ? "rounded-xl border border-slate-200 bg-white/60 p-3"
                  : route === "technician"
                    ? ""
                    : "hidden"
              }
            >
              <TechnicianView
                tickets={tickets}
                technicians={technicians}
                compact={threePanelMode}
              />
            </div>
          </div>
        </main>
      </div>

      <ResilienceFooter
        mode={providerMode}
        onModeChange={setProviderMode}
        lastProviderLabel={lastProviderLabel}
        geminiConfigured={geminiConfigured}
        onResetDemo={handleResetDemo}
        resetting={resetting}
      />
    </div>
  );
}
