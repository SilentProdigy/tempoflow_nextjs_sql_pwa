"use client";

import { useEffect, useState } from "react";
import {
  Briefcase,
  CheckSquare,
  Clock,
  Database,
  Home,
  LogOut,
  Plus,
  Settings,
  Square,
  WifiOff,
} from "lucide-react";
import {
  ActiveTimer,
  AppSettings,
  FocusBlock,
  NavTab,
  Project,
  TaskItem,
  TaskStatus,
  TasksViewMode,
  TimeLog,
  WorkspaceSnapshot,
} from "@/types/models";
import {
  clearAllDataDb,
  deleteProjectDb,
  deleteTaskDb,
  deleteTimeLogDb,
  exportSqliteBytes,
  importSqliteBytes,
  loadSnapshot,
  markAllLogsBilledDb,
  resetAllToDemoDb,
  setActiveDbUser,
  setActiveTimerDb,
  toggleFocusBlockDb,
  toggleSubtaskDb,
  updateSettingsDb,
  updateTaskStatusDb,
  upsertFocusBlockDb,
  upsertProjectDb,
  upsertTaskDb,
  upsertTimeLogDb,
} from "@/lib/db";
import { buildLogsCsv, downloadBlob, formatClock, todayISO, uid } from "@/lib/utils";
import { SessionUser, getActiveSession, hasAnyLocalAccount, logoutLocalAccount } from "@/lib/auth";
import AuthScreen from "./AuthScreen";
import TodayView from "./TodayView";
import ProjectsView from "./ProjectsView";
import TasksView from "./TasksView";
import LogsView from "./LogsView";
import {
  ClientNudgeModal,
  FocusBlockModal,
  InvoiceModal,
  ManualTimeModal,
  ProjectModal,
  SettingsModal,
  TaskModal,
} from "./Modals";

export default function TempoFlowApp() {
  const [authChecked, setAuthChecked] = useState(false);
  const [hasAccounts, setHasAccounts] = useState(false);
  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null);
  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<NavTab>("today");
  const [tasksViewMode, setTasksViewMode] = useState<TasksViewMode>("list");
  const [isOffline, setIsOffline] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);

  const [taskModal, setTaskModal] = useState<{ open: boolean; task: TaskItem | null; projectId?: string }>({
    open: false,
    task: null,
  });
  const [manualModal, setManualModal] = useState<{ open: boolean; log: TimeLog | null; task?: TaskItem }>({
    open: false,
    log: null,
  });
  const [projectModal, setProjectModal] = useState<{ open: boolean; project: Project | null }>({
    open: false,
    project: null,
  });
  const [showBlockModal, setShowBlockModal] = useState(false);
  const [nudgeTask, setNudgeTask] = useState<TaskItem | null>(null);
  const [showInvoice, setShowInvoice] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      if (process.env.NODE_ENV === "production") {
        navigator.serviceWorker.register("/sw.js").catch(() => {});
      } else {
        navigator.serviceWorker.getRegistrations().then((regs) => {
          regs.forEach((reg) => reg.unregister());
        });
      }
    }
    const syncNet = () => setIsOffline(!navigator.onLine);
    syncNet();
    window.addEventListener("online", syncNet);
    window.addEventListener("offline", syncNet);

    Promise.all([getActiveSession(), hasAnyLocalAccount()])
      .then(async ([session, anyAcc]) => {
        setHasAccounts(anyAcc);
        if (session) {
          setSessionUser(session);
          setActiveDbUser(session.id);
          const snap = await loadSnapshot();
          setSnapshot(snap);
        }
        setAuthChecked(true);
      })
      .catch((err) => {
        console.error(err);
        setError("Could not initialize local auth / SQLite (sql-wasm.wasm).");
        setAuthChecked(true);
      });

    return () => {
      window.removeEventListener("online", syncNet);
      window.removeEventListener("offline", syncNet);
    };
  }, []);

  useEffect(() => {
    if (!snapshot?.activeTimer) {
      setElapsedSec(0);
      return;
    }
    const update = () => {
      const startMs = new Date(snapshot.activeTimer!.startedAt).getTime();
      setElapsedSec(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    };
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, [snapshot?.activeTimer]);

  const stopTimerAndSave = async (currentSnap: WorkspaceSnapshot, noteOverride?: string) => {
    const timer = currentSnap.activeTimer;
    if (!timer) return currentSnap;
    const now = new Date();
    const startMs = new Date(timer.startedAt).getTime();
    const durationSeconds = Math.max(60, Math.floor((now.getTime() - startMs) / 1000));
    const log: TimeLog = {
      id: uid("l"),
      projectId: timer.projectId,
      taskId: timer.taskId,
      startedAt: timer.startedAt,
      endedAt: now.toISOString().slice(0, 19),
      durationSeconds,
      note: noteOverride ?? timer.note ?? "Tracked session",
      isBillable: true,
      isBilled: false,
      isManual: false,
    };
    await upsertTimeLogDb(log);
    const next = await setActiveTimerDb(null);
    setSnapshot(next);
    flash("Timer stopped & saved to SQL");
    return next;
  };

  const handleStartTimer = async (task: TaskItem, focusModeMinutes: number | null = null) => {
    if (!snapshot) return;
    let activeSnap = snapshot;
    if (activeSnap.activeTimer) {
      activeSnap = await stopTimerAndSave(activeSnap);
    }
    if (activeSnap.settings.autoMoveInProgress && task.status === "todo") {
      activeSnap = await updateTaskStatusDb(task.id, "in_progress");
    }
    const timer: ActiveTimer = {
      taskId: task.id,
      projectId: task.projectId,
      startedAt: new Date().toISOString().slice(0, 19),
      note: "",
      focusModeMinutes,
    };
    const next = await setActiveTimerDb(timer);
    setSnapshot(next);
    flash(focusModeMinutes ? `${focusModeMinutes}m Focus started` : "Timer started");
  };

  const handleMoveStatus = async (taskId: string, status: TaskStatus) => {
    if (!snapshot) return;
    let next = await updateTaskStatusDb(taskId, status);
    if (
      status === "done" &&
      next.settings.autoStopOnDone &&
      next.activeTimer?.taskId === taskId
    ) {
      next = await stopTimerAndSave(next, "Completed task (auto-stopped)");
    } else {
      setSnapshot(next);
      flash("Status updated in SQL");
    }
  };

  const handleSaveTask = async (task: TaskItem) => {
    let next = await upsertTaskDb(task);
    if (
      task.status === "done" &&
      next.settings.autoStopOnDone &&
      next.activeTimer?.taskId === task.id
    ) {
      next = await stopTimerAndSave(next, "Completed task (auto-stopped)");
    } else {
      setSnapshot(next);
    }
    setTaskModal({ open: false, task: null });
    flash("Task saved to SQL");
  };

  const handleExportCsv = () => {
    if (!snapshot) return;
    const csv = buildLogsCsv(snapshot);
    downloadBlob(csv, `tempoflow-logs-${todayISO()}.csv`, "text/csv;charset=utf-8");
    flash("CSV downloaded");
  };

  const handleExportJson = () => {
    if (!snapshot) return;
    downloadBlob(
      JSON.stringify(snapshot, null, 2),
      `tempoflow-backup-${todayISO()}.json`,
      "application/json"
    );
    flash("JSON backup downloaded");
  };

  const handleExportSqlite = async () => {
    const bytes = await exportSqliteBytes();
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    downloadBlob(buffer, `tempoflow_local-${todayISO()}.sqlite`, "application/octet-stream");
    flash(".sqlite database exported");
  };

  const handleImportSqlite = async (file: File) => {
    try {
      const buf = await file.arrayBuffer();
      const next = await importSqliteBytes(new Uint8Array(buf));
      setSnapshot(next);
      setShowSettings(false);
      flash("SQLite database imported");
    } catch {
      flash("Invalid .sqlite backup file");
    }
  };

  const handleAuthenticated = async (user: SessionUser) => {
    setSessionUser(user);
    setHasAccounts(true);
    setSnapshot(null);
    setError(null);
    setActiveDbUser(user.id);
    try {
      const snap = await loadSnapshot();
      setSnapshot(snap);
      setTab("today");
      flash(`Welcome, ${user.name}`);
    } catch (err) {
      console.error(err);
      setError("Could not open your local SQLite workspace.");
    }
  };

  const handleSignOut = async () => {
    await logoutLocalAccount();
    setShowSettings(false);
    setSessionUser(null);
    setSnapshot(null);
    flash("Signed out");
  };

  if (!authChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100">
        <div className="flex items-center gap-2.5 rounded-2xl bg-white px-5 py-3 shadow-sm">
          <Database className="h-4 w-4 animate-pulse text-indigo-600" />
          <span className="text-xs font-semibold text-slate-700">Checking local session...</span>
        </div>
      </div>
    );
  }

  if (!sessionUser) {
    return (
      <AuthScreen
        defaultMode={hasAccounts ? "login" : "register"}
        onAuthenticated={handleAuthenticated}
      />
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="max-w-sm rounded-2xl border border-rose-200 bg-white p-6 text-center shadow-sm">
          <Database className="mx-auto h-8 w-8 text-rose-500" />
          <h1 className="mt-2 text-base font-bold text-slate-900">SQLite Boot Error</h1>
          <p className="mt-1 text-xs text-slate-600">{error}</p>
        </div>
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100">
        <div className="flex items-center gap-2.5 rounded-2xl bg-white px-5 py-3 shadow-sm">
          <Database className="h-4 w-4 animate-pulse text-indigo-600" />
          <span className="text-xs font-semibold text-slate-700">Loading local SQLite...</span>
        </div>
      </div>
    );
  }

  const activeTask = snapshot.activeTimer
    ? snapshot.tasks.find((t) => t.id === snapshot.activeTimer!.taskId)
    : undefined;
  const focusRemaining =
    snapshot.activeTimer?.focusModeMinutes != null
      ? Math.max(0, snapshot.activeTimer.focusModeMinutes * 60 - elapsedSec)
      : null;

  const navItems: { id: NavTab; label: string; Icon: typeof Home }[] = [
    { id: "today", label: "Today", Icon: Home },
    { id: "projects", label: "Projects", Icon: Briefcase },
    { id: "tasks", label: "Tasks", Icon: CheckSquare },
    { id: "logs", label: "Logs", Icon: Clock },
  ];

  return (
    <div className="flex min-h-screen w-full bg-slate-50">
      {/* Desktop Left Sidebar (lg+) */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-slate-200 lg:bg-white lg:p-4">
        <div className="space-y-6">
          {/* Brand */}
          <div className="flex items-center gap-2.5 px-1">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-base font-black text-white shadow-sm">
              T
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="text-base font-extrabold tracking-tight text-slate-900">TempoFlow</h1>
                <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-indigo-700">
                  SQL
                </span>
              </div>
              <p className="truncate text-[10px] font-medium text-slate-400">{sessionUser.name} · Local SQL</p>
            </div>
          </div>

          {/* Primary Quick Actions */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => setTaskModal({ open: true, task: null })}
              className="flex items-center justify-center gap-1 rounded-xl bg-indigo-600 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
            >
              <Plus className="h-3.5 w-3.5" />
              Task
            </button>
            <button
              onClick={() => setManualModal({ open: true, log: null })}
              className="flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              <Clock className="h-3.5 w-3.5" />
              Log Time
            </button>
          </div>

          {/* Navigation */}
          <nav className="space-y-1">
            {navItems.map(({ id, label, Icon }) => {
              const active = tab === id;
              return (
                <button
                  key={id}
                  onClick={() => setTab(id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition ${
                    active
                      ? "bg-indigo-50 text-indigo-700"
                      : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <Icon className={`h-4 w-4 ${active ? "stroke-[2.5]" : ""}`} />
                  {label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-2.5">
          {/* Desktop Active Timer Card */}
          {snapshot.activeTimer && (
            <div className="rounded-2xl bg-indigo-600 p-3 text-white shadow-sm">
              <p className="truncate text-xs font-bold">
                {activeTask?.title ?? "Active session"}
              </p>
              <p className="mt-0.5 font-mono text-lg font-extrabold">
                {formatClock(focusRemaining !== null ? focusRemaining : elapsedSec)}
              </p>
              <button
                onClick={() => stopTimerAndSave(snapshot)}
                className="mt-2 flex w-full items-center justify-center gap-1 rounded-lg bg-white py-1.5 text-xs font-bold text-indigo-700"
              >
                <Square className="h-3 w-3 fill-current" />
                Stop &amp; Save
              </button>
            </div>
          )}

          {isOffline && (
            <div className="flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-700">
              <WifiOff className="h-3.5 w-3.5" />
              Offline Mode Active
            </div>
          )}

          <div className="flex gap-1.5">
            <button
              onClick={() => setShowSettings(true)}
              className="flex flex-1 items-center gap-2 rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <Settings className="h-4 w-4 text-slate-500" />
              Settings
            </button>
            <button
              onClick={handleSignOut}
              title="Sign Out"
              className="flex items-center justify-center rounded-xl border border-slate-200 px-2.5 py-2.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Header (hidden on lg+) */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-sm font-black text-white">
              T
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="text-sm font-extrabold tracking-tight text-slate-900">TempoFlow</h1>
                <span className="rounded-md bg-indigo-50 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-indigo-700">
                  SQL
                </span>
                {isOffline && (
                  <span className="flex items-center gap-0.5 rounded-md bg-amber-50 px-1.5 py-0.5 text-[9px] font-bold text-amber-700">
                    <WifiOff className="h-2.5 w-2.5" />
                    Offline
                  </span>
                )}
              </div>
              <p className="truncate text-[10px] font-medium text-slate-400">{sessionUser.name} · Local SQLite</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setShowSettings(true)}
              className="rounded-xl border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
              title="Settings & SQLite Backup"
            >
              <Settings className="h-4 w-4" />
            </button>
            <button
              onClick={handleSignOut}
              className="rounded-xl border border-slate-200 p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
              title="Sign Out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </header>

        <main
          className={`mx-auto w-full max-w-[1440px] flex-1 px-4 pt-4 lg:px-8 lg:py-6 ${
            snapshot.activeTimer ? "pb-36 lg:pb-8" : "pb-24 lg:pb-8"
          }`}
        >
          {tab === "today" && (
            <TodayView
              snapshot={snapshot}
              onStartTimer={handleStartTimer}
              onOpenManualTime={(task) => setManualModal({ open: true, log: null, task })}
              onOpenFocusBlock={() => setShowBlockModal(true)}
              onToggleBlock={async (block) => {
                const next = await toggleFocusBlockDb(block.id, !block.completed);
                setSnapshot(next);
              }}
              onEditTask={(task) => setTaskModal({ open: true, task })}
              onOpenNudge={(task) => setNudgeTask(task)}
              onGoToBoard={() => {
                setTasksViewMode("board");
                setTab("tasks");
              }}
              onGoToLogs={() => setTab("logs")}
            />
          )}

          {tab === "projects" && (
            <ProjectsView
              snapshot={snapshot}
              onAddProject={() => setProjectModal({ open: true, project: null })}
              onEditProject={(project) => setProjectModal({ open: true, project })}
              onDeleteProject={async (projectId) => {
                const next = await deleteProjectDb(projectId);
                setSnapshot(next);
                flash("Project deleted");
              }}
              onEditTask={(task) => setTaskModal({ open: true, task })}
              onAddTaskForProject={(projectId) =>
                setTaskModal({ open: true, task: null, projectId })
              }
            />
          )}

          {tab === "tasks" && (
            <TasksView
              snapshot={snapshot}
              viewMode={tasksViewMode}
              onChangeViewMode={setTasksViewMode}
              onStartTimer={(task) => handleStartTimer(task, null)}
              onEditTask={(task) => setTaskModal({ open: true, task })}
              onAddTask={() => setTaskModal({ open: true, task: null })}
              onMoveStatus={handleMoveStatus}
              onToggleSubtask={async (subId, isDone) => {
                const next = await toggleSubtaskDb(subId, isDone);
                setSnapshot(next);
              }}
            />
          )}

          {tab === "logs" && (
            <LogsView
              snapshot={snapshot}
              onAddManualTime={() => setManualModal({ open: true, log: null })}
              onEditLog={(log) => setManualModal({ open: true, log })}
              onDeleteLog={async (logId) => {
                const next = await deleteTimeLogDb(logId);
                setSnapshot(next);
                flash("Log deleted");
              }}
              onExportCsv={handleExportCsv}
              onOpenInvoice={() => setShowInvoice(true)}
            />
          )}
        </main>
      </div>

      {/* Toast */}
      {toast && (
        <div className="pointer-events-none fixed inset-x-0 top-16 z-50 flex justify-center lg:top-6">
          <div className="rounded-full bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white shadow-lg">
            {toast}
          </div>
        </div>
      )}

      {/* Mobile Persistent Active Timer Bar (hidden on lg+) */}
      {snapshot.activeTimer && (
        <div className="fixed inset-x-0 bottom-[66px] z-30 mx-auto w-full px-3 lg:hidden">
          <div className="flex items-center justify-between gap-2 rounded-2xl bg-indigo-600 px-3.5 py-2.5 text-white shadow-lg">
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold">
                {activeTask?.title ?? "Active session"}
              </p>
              <p className="text-[10px] text-indigo-200">
                {focusRemaining !== null ? "Focus remaining" : "Elapsed"} ·{" "}
                <span className="font-mono font-bold text-white">
                  {formatClock(focusRemaining !== null ? focusRemaining : elapsedSec)}
                </span>
              </p>
            </div>
            <button
              onClick={() => stopTimerAndSave(snapshot)}
              className="flex shrink-0 items-center gap-1 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-indigo-700"
            >
              <Square className="h-3 w-3 fill-current" />
              Stop &amp; Save
            </button>
          </div>
        </div>
      )}

      {/* Mobile FAB (hidden on lg+) */}
      {!snapshot.activeTimer && (
        <button
          onClick={() => {
            if (tab === "projects") setProjectModal({ open: true, project: null });
            else if (tab === "logs") setManualModal({ open: true, log: null });
            else setTaskModal({ open: true, task: null });
          }}
          className="fixed bottom-[78px] right-4 z-20 flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg transition hover:bg-indigo-700 active:scale-95 lg:hidden"
          title="Quick Add"
        >
          <Plus className="h-6 w-6" />
        </button>
      )}

      {/* Mobile Bottom Navigation Bar (hidden on lg+) */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white lg:hidden">
        <div className="grid grid-cols-4">
          {navItems.map(({ id, label, Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                onClick={() => setTab(id)}
                className={`flex flex-col items-center gap-0.5 py-2.5 text-[11px] font-semibold transition ${
                  active ? "text-indigo-600" : "text-slate-500 hover:text-slate-800"
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? "stroke-[2.5]" : ""}`} />
                {label}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      {taskModal.open && (
        <TaskModal
          task={taskModal.task}
          defaultProjectId={taskModal.projectId}
          projects={snapshot.projects}
          onSave={handleSaveTask}
          onDelete={async (id) => {
            const next = await deleteTaskDb(id);
            setSnapshot(next);
            setTaskModal({ open: false, task: null });
            flash("Task deleted");
          }}
          onClose={() => setTaskModal({ open: false, task: null })}
        />
      )}

      {manualModal.open && (
        <ManualTimeModal
          existingLog={manualModal.log}
          defaultTask={manualModal.task}
          projects={snapshot.projects}
          tasks={snapshot.tasks}
          onSave={async (log) => {
            const next = await upsertTimeLogDb(log);
            setSnapshot(next);
            setManualModal({ open: false, log: null });
            flash("Time log saved to SQL");
          }}
          onClose={() => setManualModal({ open: false, log: null })}
        />
      )}

      {projectModal.open && (
        <ProjectModal
          project={projectModal.project}
          defaultRate={snapshot.settings.defaultHourlyRate}
          onSave={async (proj) => {
            const next = await upsertProjectDb(proj);
            setSnapshot(next);
            setProjectModal({ open: false, project: null });
            flash("Project saved to SQL");
          }}
          onClose={() => setProjectModal({ open: false, project: null })}
        />
      )}

      {showBlockModal && (
        <FocusBlockModal
          tasks={snapshot.tasks}
          onSave={async (block: FocusBlock) => {
            const next = await upsertFocusBlockDb(block);
            setSnapshot(next);
            setShowBlockModal(false);
            flash("Focus block added");
          }}
          onClose={() => setShowBlockModal(false)}
        />
      )}

      {nudgeTask && (
        <ClientNudgeModal
          task={nudgeTask}
          project={snapshot.projects.find((p) => p.id === nudgeTask.projectId)}
          onClose={() => setNudgeTask(null)}
        />
      )}

      {showInvoice && (
        <InvoiceModal
          snapshot={snapshot}
          onMarkAllBilled={async () => {
            const next = await markAllLogsBilledDb();
            setSnapshot(next);
            setShowInvoice(false);
            flash("All billable logs marked billed");
          }}
          onClose={() => setShowInvoice(false)}
        />
      )}

      {showSettings && (
        <SettingsModal
          snapshot={snapshot}
          userName={sessionUser.name}
          userEmail={sessionUser.email}
          onSignOut={handleSignOut}
          onSaveSettings={async (s: AppSettings) => {
            const next = await updateSettingsDb(s);
            setSnapshot(next);
            setShowSettings(false);
            flash("Settings saved to SQL");
          }}
          onExportCsv={handleExportCsv}
          onExportJson={handleExportJson}
          onExportSqlite={handleExportSqlite}
          onImportSqlite={handleImportSqlite}
          onResetDemo={async () => {
            const next = await resetAllToDemoDb();
            setSnapshot(next);
            setShowSettings(false);
            flash("Demo data loaded");
          }}
          onClearAll={async () => {
            const next = await clearAllDataDb();
            setSnapshot(next);
            setShowSettings(false);
            flash("All account data cleared");
          }}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
}
