"use client";

import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Flame,
  Hourglass,
  Play,
  Plus,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { FocusBlock, Project, TaskItem, WorkspaceSnapshot, getCategoryStyle, getStatusMeta } from "@/types/models";
import { formatDuration, formatShortDate, todayISO } from "@/lib/utils";

interface TodayViewProps {
  snapshot: WorkspaceSnapshot;
  onStartTimer: (task: TaskItem, focusMinutes?: number | null) => void;
  onOpenManualTime: (task?: TaskItem) => void;
  onOpenFocusBlock: () => void;
  onToggleBlock: (block: FocusBlock) => void;
  onEditTask: (task: TaskItem) => void;
  onOpenNudge: (task: TaskItem) => void;
  onGoToBoard: () => void;
  onGoToLogs: () => void;
}

export default function TodayView({
  snapshot,
  onStartTimer,
  onOpenManualTime,
  onOpenFocusBlock,
  onToggleBlock,
  onEditTask,
  onOpenNudge,
  onGoToBoard,
  onGoToLogs,
}: TodayViewProps) {
  const today = todayISO();
  const projectMap = new Map<string, Project>(snapshot.projects.map((p) => [p.id, p]));

  const todayLogs = snapshot.timeLogs.filter((l) => l.startedAt.slice(0, 10) === today);
  const todaySeconds = todayLogs.reduce((acc, l) => acc + l.durationSeconds, 0);
  const todayHours = todaySeconds / 3600;
  const capacity = snapshot.settings.dailyCapacityHours || 6;
  const capacityPct = Math.min(100, Math.round((todayHours / capacity) * 100));

  const todayBlocks = snapshot.focusBlocks.filter((b) => b.date === today);
  const focusQueue = snapshot.tasks.filter((t) => t.status !== "done").slice(0, 6);

  const overdueTasks = snapshot.tasks.filter((t) => t.status !== "done" && t.dueDate < today);
  const waitingTasks = snapshot.tasks.filter((t) => t.status === "waiting");
  const scopeCreepTasks = snapshot.tasks.filter((t) => t.isScopeCreep && t.status !== "done");
  const unbilledHours =
    snapshot.timeLogs
      .filter((l) => l.isBillable && !l.isBilled)
      .reduce((acc, l) => acc + l.durationSeconds, 0) / 3600;

  return (
    <div className="space-y-5 pb-6">
      {/* Desktop section heading */}
      <div className="hidden items-end justify-between lg:flex">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Today</h2>
          <p className="text-xs text-slate-500">
            Focus budget, live bottlenecks, and planned time blocks · {formatShortDate(today)}
          </p>
        </div>
      </div>

      {/* Top Row: Budget Hero + Bottleneck Radar */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="flex flex-col justify-between rounded-2xl bg-slate-900 p-4 text-white shadow-sm lg:col-span-5 lg:p-5">
          <div>
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  Daily Time Budget · {formatShortDate(today)}
                </p>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-3xl font-bold tracking-tight lg:text-4xl">
                    {formatDuration(todaySeconds)}
                  </span>
                  <span className="text-sm text-slate-400">/ {capacity.toFixed(1)}h cap</span>
                </div>
              </div>
              <span className="rounded-full bg-indigo-500/20 px-2.5 py-1 text-xs font-semibold text-indigo-300">
                {capacityPct}%
              </span>
            </div>

            <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full rounded-full transition-all ${
                  capacityPct >= 95 ? "bg-rose-400" : capacityPct >= 70 ? "bg-amber-400" : "bg-indigo-400"
                }`}
                style={{ width: `${capacityPct}%` }}
              />
            </div>
          </div>

          {/* Quick Actions Strip */}
          <div className="mt-4 grid grid-cols-3 gap-2">
            <button
              onClick={() => onOpenManualTime()}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-white/10 px-2 py-2.5 text-xs font-semibold text-white transition hover:bg-white/15 active:scale-[0.98]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Time
            </button>
            <button
              onClick={() => {
                const target = focusQueue[0] ?? snapshot.tasks[0];
                if (target) onStartTimer(target, 25);
              }}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-2 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-500 active:scale-[0.98]"
            >
              <Flame className="h-3.5 w-3.5" />
              25m Focus
            </button>
            <button
              onClick={onOpenFocusBlock}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-white/10 px-2 py-2.5 text-xs font-semibold text-white transition hover:bg-white/15 active:scale-[0.98]"
            >
              <CalendarClock className="h-3.5 w-3.5" />
              Plan Block
            </button>
          </div>
        </section>

        {/* Bottleneck Radar */}
        <section className="flex flex-col lg:col-span-7">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Bottleneck Radar
            </h2>
            <span className="text-[11px] font-medium text-slate-400">Live SQL check</span>
          </div>
          <div className="grid flex-1 grid-cols-2 gap-2.5 xl:grid-cols-4">
            <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="flex items-center gap-1.5 text-rose-600">
                <AlertTriangle className="h-4 w-4" />
                <span className="text-xs font-semibold">Overdue</span>
              </div>
              <div className="mt-2">
                <p className="text-2xl font-bold text-slate-900">{overdueTasks.length}</p>
                <p className="text-[11px] text-slate-500">
                  {overdueTasks.length === 0 ? "All caught up" : "Needs attention"}
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                if (waitingTasks[0]) onOpenNudge(waitingTasks[0]);
              }}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3.5 text-left transition hover:border-orange-200 active:scale-[0.99]"
            >
              <div className="flex items-center gap-1.5 text-orange-600">
                <Hourglass className="h-4 w-4" />
                <span className="text-xs font-semibold">Waiting</span>
              </div>
              <div className="mt-2">
                <p className="text-2xl font-bold text-slate-900">{waitingTasks.length}</p>
                <p className="text-[11px] text-slate-500">
                  {waitingTasks.length > 0 ? "Tap to nudge client" : "No client blockers"}
                </p>
              </div>
            </button>

            <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="flex items-center gap-1.5 text-amber-600">
                <Sparkles className="h-4 w-4" />
                <span className="text-xs font-semibold">Scope Creep</span>
              </div>
              <div className="mt-2">
                <p className="text-2xl font-bold text-slate-900">{scopeCreepTasks.length}</p>
                <p className="text-[11px] text-slate-500">
                  {scopeCreepTasks.length > 0 ? "Flagged extras" : "Scope clean"}
                </p>
              </div>
            </div>

            <button
              onClick={onGoToLogs}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-3.5 text-left transition hover:border-emerald-200 active:scale-[0.99]"
            >
              <div className="flex items-center gap-1.5 text-emerald-600">
                <TrendingUp className="h-4 w-4" />
                <span className="text-xs font-semibold">Unbilled</span>
              </div>
              <div className="mt-2">
                <p className="text-2xl font-bold text-slate-900">{unbilledHours.toFixed(1)}h</p>
                <p className="text-[11px] text-slate-500">Ready to invoice</p>
              </div>
            </button>
          </div>
        </section>
      </div>

      {/* Bottom Row: Time Blocks + Focus Queue */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="lg:col-span-5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Today&apos;s Time Blocks
            </h2>
            <button
              onClick={onOpenFocusBlock}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              + Add Block
            </button>
          </div>
          {todayBlocks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-5 text-center text-xs text-slate-500">
              No focus blocks planned for today.
            </div>
          ) : (
            <div className="space-y-2">
              {todayBlocks.map((block) => (
                <button
                  key={block.id}
                  onClick={() => onToggleBlock(block)}
                  className="flex w-full items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left transition hover:border-indigo-200"
                >
                  <CheckCircle2
                    className={`h-5 w-5 shrink-0 ${
                      block.completed ? "text-emerald-500" : "text-slate-300"
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <p
                      className={`truncate text-sm font-semibold ${
                        block.completed ? "text-slate-400 line-through" : "text-slate-900"
                      }`}
                    >
                      {block.title}
                    </p>
                    <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
                      <Clock className="h-3 w-3" />
                      {block.startTime} · {block.durationMinutes} min
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-7">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Focus Queue
            </h2>
            <button
              onClick={onGoToBoard}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Open Board →
            </button>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
            {focusQueue.map((task) => {
              const project = projectMap.get(task.projectId);
              const cat = getCategoryStyle(task.category);
              const status = getStatusMeta(task.status);
              const doneSub = task.subtasks.filter((s) => s.isDone).length;
              const totalSub = task.subtasks.length;
              return (
                <div
                  key={task.id}
                  className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 transition hover:border-indigo-200"
                >
                  <button
                    onClick={() => onEditTask(task)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: project?.color ?? "#4F46E5" }}
                      />
                      <span className="truncate text-[11px] font-medium text-slate-500">
                        {project?.name ?? "Project"}
                      </span>
                      <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${cat.bg} ${cat.text}`}>
                        {task.category}
                      </span>
                      {task.isScopeCreep && (
                        <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700">
                          Scope+
                        </span>
                      )}
                    </div>
                    <p className="mt-1 truncate text-sm font-semibold text-slate-900">
                      {task.title}
                    </p>
                    <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-500">
                      <span className={`rounded px-1.5 py-0.5 font-medium ${status.bg} ${status.text}`}>
                        {status.label}
                      </span>
                      <span>Due {formatShortDate(task.dueDate)}</span>
                      {totalSub > 0 && (
                        <span>
                          ✓ {doneSub}/{totalSub}
                        </span>
                      )}
                    </div>
                  </button>
                  <button
                    onClick={() => onStartTimer(task, null)}
                    title="Start Timer"
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600 transition hover:bg-indigo-100 active:scale-95"
                  >
                    <Play className="h-4 w-4 fill-current" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
