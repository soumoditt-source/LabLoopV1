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
  updatedAt: "",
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
const TICKETS_STORAGE_KEY = "labloop_tickets_v2";
const SESSION_STORAGE_KEY = "labloop_session_v2";

const TICKET_STATUS_RANK: Record<Ticket["status"], number> = {
  OPEN: 1,
  ASSIGNED: 2,
  ESCALATED_HAZARD: 3,
  IN_PROGRESS: 4,
  RESOLVED: 5,
};

const TICKET_PRIORITY_RANK: Record<Ticket["priority"], number> = {
  URGENT: 0,
  HIGH: 1,
  NORMAL: 2,
  LOW: 3,
};

/**
 * Merges ticket lists from server/SSE/other tabs and localStorage keyed by `id`.
 * Never drops locally raised tickets during Vercel serverless cold starts and
 * always prefers the most progressed/newest update for each ticket.
 */
function mergeTicketLists(current: Ticket[], incoming: Ticket[]): Ticket[] {
  const map = new Map<string, Ticket>();
  for (const t of current) {
    if (t?.id) map.set(t.id, t);
  }
  for (const inc of incoming) {
    if (!inc?.id) continue;
    const prev = map.get(inc.id);
    if (!prev) {
      map.set(inc.id, inc);
      continue;
    }
    const prevTime = prev.updatedAt || "";
    const incTime = inc.updatedAt || "";
    const prevRank = TICKET_STATUS_RANK[prev.status] ?? 0;
    const incRank = TICKET_STATUS_RANK[inc.status] ?? 0;

    const pickIncoming =
      incTime > prevTime ||
      (incTime === prevTime &&
        (incRank > prevRank ||
          (inc.mergedReportsCount ?? 0) > (prev.mergedReportsCount ?? 0) ||
          (inc.repairNotes?.length ?? 0) > (prev.repairNotes?.length ?? 0)));

    const winner = pickIncoming ? inc : prev;
    const other = pickIncoming ? prev : inc;
    map.set(inc.id, {
      ...winner,
      mergedReportsCount: Math.max(winner.mergedReportsCount ?? 1, other.mergedReportsCount ?? 1),
      repairNotes:
        (winner.repairNotes?.length ?? 0) >= (other.repairNotes?.length ?? 0)
          ? winner.repairNotes
          : other.repairNotes,
    });
  }

  return Array.from(map.values()).sort((a, b) => {
    const aRes = a.status === "RESOLVED" ? 1 : 0;
    const bRes = b.status === "RESOLVED" ? 1 : 0;
    if (aRes !== bRes) return aRes - bRes;
    const pDiff = (TICKET_PRIORITY_RANK[a.priority] ?? 9) - (TICKET_PRIORITY_RANK[b.priority] ?? 9);
    if (pDiff !== 0) return pDiff;
    return (b.updatedAt || "").localeCompare(a.updatedAt || "");
  });
}

function isConfiguredSession(s: LabSession): boolean {
  return (
    s.id !== "SES-INIT" &&
    (s.isOpen ||
      Boolean(s.inChargeName?.trim()) ||
      Boolean(s.experimentTitle?.trim()) ||
      Boolean(s.id?.split("-").length > 4))
  );
}

function mergeSessions(current: LabSession, incoming?: LabSession | null): LabSession {
  if (!incoming) return current;
  const currentConfigured = isConfiguredSession(current);
  const incomingConfigured = isConfiguredSession(incoming);

  // Never let a cold-start default/empty server session erase a real saved session
  if (currentConfigured && !incomingConfigured) return current;
  if (!currentConfigured && incomingConfigured) return incoming;
  if (!current.updatedAt) return incoming;
  if (!incoming.updatedAt) return current;
  return incoming.updatedAt.localeCompare(current.updatedAt) >= 0 ? incoming : current;
}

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

function readStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStoredJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota issues
  }
}

function readStoredAttendance(): AttendanceEntry[] {
  const parsed = readStoredJson<unknown>(ATTENDANCE_STORAGE_KEY, []);
  return Array.isArray(parsed) ? (parsed as AttendanceEntry[]) : [];
}

function writeStoredAttendance(entries: AttendanceEntry[]): void {
  writeStoredJson(ATTENDANCE_STORAGE_KEY, entries);
}

function readStoredTickets(): Ticket[] {
  const parsed = readStoredJson<unknown>(TICKETS_STORAGE_KEY, []);
  return Array.isArray(parsed) ? (parsed as Ticket[]) : [];
}

function writeStoredTickets(entries: Ticket[]): void {
  writeStoredJson(TICKETS_STORAGE_KEY, entries);
}

function readStoredSession(): LabSession {
  const parsed = readStoredJson<Partial<LabSession> | null>(SESSION_STORAGE_KEY, null);
  if (!parsed || typeof parsed !== "object") return FALLBACK_SESSION;
  return {
    id: typeof parsed.id === "string" && parsed.id ? parsed.id : FALLBACK_SESSION.id,
    isOpen: Boolean(parsed.isOpen),
    labName:
      typeof parsed.labName === "string" && parsed.labName
        ? parsed.labName
        : FALLBACK_SESSION.labName,
    date:
      typeof parsed.date === "string" && parsed.date.length >= 4
        ? parsed.date
        : FALLBACK_SESSION.date,
    timeSlot:
      typeof parsed.timeSlot === "string" && parsed.timeSlot.trim()
        ? parsed.timeSlot
        : FALLBACK_SESSION.timeSlot,
    inChargeName: typeof parsed.inChargeName === "string" ? parsed.inChargeName : "",
    courseCode: typeof parsed.courseCode === "string" ? parsed.courseCode : "",
    experimentTitle: typeof parsed.experimentTitle === "string" ? parsed.experimentTitle : "",
    updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : "",
  };
}

function writeStoredSession(session: LabSession): void {
  if (session.id === "SES-INIT" && !session.updatedAt) return;
  writeStoredJson(SESSION_STORAGE_KEY, session);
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
  const [tickets, setTickets] = useState<Ticket[]>(() => readStoredTickets());
  const [session, setSession] = useState<LabSession>(() => readStoredSession());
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

  const handleUpsertTicket = (ticket: Ticket) => {
    setTickets((prev) => {
      const next = mergeTicketLists(prev, [ticket]);
      writeStoredTickets(next);
      return next;
    });
  };

  const handleSessionUpdated = (nextSession: LabSession) => {
    setSession(nextSession);
    writeStoredSession(nextSession);
  };

  // Ensure activeStudentId always points to an existing student when list changes
  useEffect(() => {
    writeStoredAttendance(attendance);
    if (attendance.length === 0) return;
    if (!activeStudentId || !attendance.some((a) => a.id === activeStudentId)) {
      setActiveStudentId(attendance[0].id);
    }
  }, [attendance, activeStudentId]);

  useEffect(() => {
    writeStoredTickets(tickets);
  }, [tickets]);

  useEffect(() => {
    writeStoredSession(session);
  }, [session]);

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

  const syncFromServer = async () => {
    const [initial, health] = await Promise.all([
      fetchInitialState(),
      fetchHealth(),
    ]);
    setAssets(initial.assets);
    setTechnicians(initial.technicians);
    setTickets((prev) => {
      const merged = mergeTicketLists(prev, initial.tickets ?? []);
      writeStoredTickets(merged);
      return merged;
    });
    if (initial.session) {
      setSession((prev) => {
        const merged = mergeSessions(prev, initial.session);
        writeStoredSession(merged);
        return merged;
      });
    }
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
    return health;
  };

  useEffect(() => {
    let active = true;
    let source: EventSource | null = null;
    let sseFailedCount = 0;

    async function bootstrap() {
      try {
        const health = await syncFromServer();
        if (!active) return;

        // Avoid Vercel's 30s serverless SSE kill/reconnect loop which resets cold-start state.
        // On Vercel, instant cross-tab sync is handled by localStorage `storage` events below.
        if (health.runtime !== "vercel-serverless") {
          source = new EventSource("/api/stream");
          source.onopen = () => {
            sseFailedCount = 0;
          };
          source.onerror = () => {
            sseFailedCount += 1;
            // Stop hammering reconnects if proxy blocks long-lived SSE streams
            if (sseFailedCount >= 3 && source) {
              source.close();
              source = null;
            }
          };
          source.onmessage = (event) => {
            try {
              const payload = JSON.parse(event.data) as StreamPayload;
              if (Array.isArray(payload.tickets) && payload.tickets.length > 0) {
                setTickets((prev) => {
                  const merged = mergeTicketLists(prev, payload.tickets ?? []);
                  writeStoredTickets(merged);
                  return merged;
                });
              }
              if (Array.isArray(payload.technicians)) setTechnicians(payload.technicians);
              if (Array.isArray(payload.assets)) setAssets(payload.assets);
              if (payload.session) {
                setSession((prev) => {
                  const merged = mergeSessions(prev, payload.session);
                  writeStoredSession(merged);
                  return merged;
                });
              }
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

    // Instant zero-latency sync across Student / Lab In-Charge / Technician browser windows
    const handleStorage = (event: StorageEvent) => {
      if (event.key === TICKETS_STORAGE_KEY) {
        setTickets(readStoredTickets());
      } else if (event.key === ATTENDANCE_STORAGE_KEY) {
        setAttendance(readStoredAttendance());
      } else if (event.key === SESSION_STORAGE_KEY) {
        setSession(readStoredSession());
      } else if (event.key === ACTIVE_STUDENT_STORAGE_KEY) {
        setActiveStudentIdState(readStoredActiveStudentId());
      }
    };
    window.addEventListener("storage", handleStorage);

    return () => {
      active = false;
      source?.close();
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      await resetDemoData();
      const fresh = await fetchInitialState();
      setAttendance([]);
      writeStoredAttendance([]);
      setActiveStudentId("");
      setTickets(fresh.tickets ?? []);
      writeStoredTickets(fresh.tickets ?? []);
      if (fresh.session) {
        setSession(fresh.session);
        writeStoredSession(fresh.session);
      }
      setTechnicians(fresh.technicians ?? []);
      setAssets(fresh.assets ?? []);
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
                onTicketUpserted={handleUpsertTicket}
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
                onSessionUpdated={handleSessionUpdated}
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
                onTicketUpdated={handleUpsertTicket}
                onRefreshQueue={() => {
                  void syncFromServer();
                }}
                onNavigateRole={(role) => navigate(role)}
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
