"use client";

import { useMemo, useState } from "react";
import { CalendarRange, CheckSquare, Columns3, GripVertical, List, Play, Plus, Search } from "lucide-react";
import {
  CATEGORIES,
  Project,
  TASK_STATUSES,
  TaskItem,
  TaskStatus,
  TasksViewMode,
  WorkspaceSnapshot,
  getCategoryStyle,
  getPriorityMeta,
  getStatusMeta,
} from "@/types/models";
import { addDaysISO, daysBetweenISO, formatShortDate, todayISO } from "@/lib/utils";

interface TasksViewProps {
  snapshot: WorkspaceSnapshot;
  viewMode: TasksViewMode;
  onChangeViewMode: (mode: TasksViewMode) => void;
  onStartTimer: (task: TaskItem) => void;
  onEditTask: (task: TaskItem) => void;
  onAddTask: () => void;
  onMoveStatus: (taskId: string, status: TaskStatus) => void;
  onToggleSubtask: (subtaskId: string, isDone: boolean) => void;
}

export default function TasksView({
  snapshot,
  viewMode,
  onChangeViewMode,
  onStartTimer,
  onEditTask,
  onAddTask,
  onMoveStatus,
  onToggleSubtask,
}: TasksViewProps) {
  const [search, setSearch] = useState("");
  const [projectFilter, setProjectFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<TaskStatus | null>(null);

  const projectMap = useMemo(
    () => new Map<string, Project>(snapshot.projects.map((p) => [p.id, p])),
    [snapshot.projects]
  );

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return snapshot.tasks.filter((t) => {
      if (projectFilter !== "all" && t.projectId !== projectFilter) return false;
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      if (categoryFilter !== "all" && t.category !== categoryFilter) return false;
      if (q) {
        const pName = projectMap.get(t.projectId)?.name.toLowerCase() ?? "";
        if (
          !t.title.toLowerCase().includes(q) &&
          !t.category.toLowerCase().includes(q) &&
          !pName.includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [snapshot.tasks, projectFilter, statusFilter, categoryFilter, search, projectMap]);

  const today = todayISO();
  const windowStart = addDaysISO(today, -3);
  const timelineDays = Array.from({ length: 14 }, (_, i) => addDaysISO(windowStart, i));

  return (
    <div className="space-y-3.5 pb-6">
      {/* Header + Segmented View Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900 lg:text-xl lg:font-extrabold">
            Tasks ({filteredTasks.length})
          </h2>
          <p className="hidden text-xs text-slate-500 lg:block">
            Switch between list, 5-column Kanban board, and 14-day schedule
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden grid-cols-3 gap-1 rounded-xl bg-slate-200/70 p-1 sm:grid">
            {[
              { id: "list" as TasksViewMode, label: "List", Icon: List },
              { id: "board" as TasksViewMode, label: "Board", Icon: Columns3 },
              { id: "timeline" as TasksViewMode, label: "Timeline", Icon: CalendarRange },
            ].map(({ id, label, Icon }) => (
              <button
                key={id}
                onClick={() => onChangeViewMode(id)}
                className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  viewMode === id
                    ? "bg-white text-indigo-700 shadow-sm"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>
          <button
            onClick={onAddTask}
            className="flex items-center gap-1 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 active:scale-[0.98]"
          >
            <Plus className="h-3.5 w-3.5" />
            New Task
          </button>
        </div>
      </div>

      {/* Mobile View Switcher */}
      <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-200/70 p-1 sm:hidden">
        {[
          { id: "list" as TasksViewMode, label: "List", Icon: List },
          { id: "board" as TasksViewMode, label: "Board", Icon: Columns3 },
          { id: "timeline" as TasksViewMode, label: "Timeline", Icon: CalendarRange },
        ].map(({ id, label, Icon }) => (
          <button
            key={id}
            onClick={() => onChangeViewMode(id)}
            className={`flex items-center justify-center gap-1.5 rounded-lg py-1.5 text-xs font-semibold transition ${
              viewMode === id
                ? "bg-white text-indigo-700 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      {/* Search + Project Dropdown + Categories Row */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 gap-2 lg:max-w-md">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search tasks..."
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs text-slate-900 outline-none focus:border-indigo-400"
            />
          </div>
          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="max-w-[160px] rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700 outline-none focus:border-indigo-400"
          >
            <option value="all">All Projects</option>
            {snapshot.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        {/* Category Pills */}
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
          <button
            onClick={() => setCategoryFilter("all")}
            className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
              categoryFilter === "all"
                ? "bg-slate-900 text-white"
                : "border border-slate-200 bg-white text-slate-600"
            }`}
          >
            All Categories
          </button>
          {CATEGORIES.map((cat) => {
            const active = categoryFilter === cat;
            const st = getCategoryStyle(cat);
            return (
              <button
                key={cat}
                onClick={() => setCategoryFilter(active ? "all" : cat)}
                className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                  active ? "bg-indigo-600 text-white" : `${st.bg} ${st.text}`
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      {/* Status Pills (List view only) */}
      {viewMode === "list" && (
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
          <button
            onClick={() => setStatusFilter("all")}
            className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
              statusFilter === "all"
                ? "bg-indigo-100 text-indigo-800"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            All Status
          </button>
          {TASK_STATUSES.map((s) => (
            <button
              key={s.id}
              onClick={() => setStatusFilter(statusFilter === s.id ? "all" : s.id)}
              className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                statusFilter === s.id ? "bg-indigo-600 text-white" : `${s.bg} ${s.text}`
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}

      {/* LIST VIEW */}
      {viewMode === "list" && (
        <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
          {filteredTasks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-slate-500 lg:col-span-2">
              No tasks match your filters.
            </div>
          ) : (
            filteredTasks.map((task) => {
              const project = projectMap.get(task.projectId);
              const cat = getCategoryStyle(task.category);
              const pri = getPriorityMeta(task.priority);
              const st = getStatusMeta(task.status);
              const doneSub = task.subtasks.filter((s) => s.isDone).length;
              return (
                <div
                  key={task.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-3.5 transition hover:border-indigo-200"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <button
                        onClick={() => onEditTask(task)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: project?.color ?? "#4F46E5" }}
                          />
                          <span className="text-[11px] font-medium text-slate-500">
                            {project?.name}
                          </span>
                          <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${cat.bg} ${cat.text}`}>
                            {task.category}
                          </span>
                          <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${pri.bg} ${pri.text}`}>
                            {pri.label}
                          </span>
                        </div>
                        <h3 className="mt-1 text-sm font-bold text-slate-900">{task.title}</h3>
                      </button>
                      <button
                        onClick={() => onStartTimer(task)}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-50 text-indigo-600 hover:bg-indigo-100"
                        title="Start Timer"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                      </button>
                    </div>

                    {task.subtasks.length > 0 && (
                      <div className="mt-2.5 space-y-1 rounded-xl bg-slate-50 p-2">
                        <p className="flex items-center gap-1 text-[10px] font-semibold uppercase text-slate-500">
                          <CheckSquare className="h-3 w-3" />
                          Subtasks {doneSub}/{task.subtasks.length}
                        </p>
                        {task.subtasks.slice(0, 3).map((sub) => (
                          <label
                            key={sub.id}
                            className="flex cursor-pointer items-center gap-2 text-xs text-slate-700"
                          >
                            <input
                              type="checkbox"
                              checked={sub.isDone}
                              onChange={(e) => onToggleSubtask(sub.id, e.target.checked)}
                              className="h-3.5 w-3.5 rounded accent-indigo-600"
                            />
                            <span className={sub.isDone ? "text-slate-400 line-through" : ""}>
                              {sub.title}
                            </span>
                          </label>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                    <span className="text-[11px] text-slate-500">
                      Due{" "}
                      <strong className={task.dueDate < today && task.status !== "done" ? "text-rose-600" : "text-slate-700"}>
                        {formatShortDate(task.dueDate)}
                      </strong>{" "}
                      · {task.estimatedHours}h est
                    </span>
                    <select
                      value={task.status}
                      onChange={(e) => onMoveStatus(task.id, e.target.value as TaskStatus)}
                      className={`rounded-lg px-2 py-1 text-[11px] font-semibold outline-none ${st.bg} ${st.text}`}
                    >
                      {TASK_STATUSES.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* KANBAN BOARD VIEW — Swipeable on mobile, full 5-column drag-and-drop grid on desktop */}
      {viewMode === "board" && (
        <div className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 lg:grid lg:grid-cols-5 lg:overflow-visible">
          {TASK_STATUSES.map((col) => {
            const colTasks = filteredTasks.filter((t) => t.status === col.id);
            const isOver = dragOverStatus === col.id;
            return (
              <div
                key={col.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                  if (dragOverStatus !== col.id) setDragOverStatus(col.id);
                }}
                onDragLeave={(e) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                    setDragOverStatus((prev) => (prev === col.id ? null : prev));
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const taskId = e.dataTransfer.getData("text/plain") || draggingTaskId;
                  setDragOverStatus(null);
                  setDraggingTaskId(null);
                  if (!taskId) return;
                  const task = snapshot.tasks.find((t) => t.id === taskId);
                  if (task && task.status !== col.id) {
                    onMoveStatus(taskId, col.id);
                  }
                }}
                className={`w-[78vw] max-w-[290px] shrink-0 snap-start rounded-2xl border p-2.5 transition-colors lg:w-auto lg:max-w-none ${
                  isOver
                    ? "border-indigo-500 bg-indigo-50/70 ring-2 ring-indigo-200"
                    : "border-slate-200 bg-slate-100/80"
                }`}
              >
                <div className="mb-2 flex items-center justify-between px-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: col.color }}
                    />
                    <span className="text-xs font-bold text-slate-800">{col.label}</span>
                  </div>
                  <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-slate-600">
                    {colTasks.length}
                  </span>
                </div>

                <div className="min-h-[120px] space-y-2">
                  {colTasks.length === 0 ? (
                    <div
                      className={`rounded-xl border border-dashed p-4 text-center text-[11px] transition-colors ${
                        isOver
                          ? "border-indigo-400 bg-white/80 font-semibold text-indigo-600"
                          : "border-slate-300 text-slate-400"
                      }`}
                    >
                      {isOver ? "Drop task here" : "Empty"}
                    </div>
                  ) : (
                    colTasks.map((task) => {
                      const project = projectMap.get(task.projectId);
                      const cat = getCategoryStyle(task.category);
                      const doneSub = task.subtasks.filter((s) => s.isDone).length;
                      const isDragging = draggingTaskId === task.id;
                      return (
                        <div
                          key={task.id}
                          draggable
                          onDragStart={(e) => {
                            setDraggingTaskId(task.id);
                            e.dataTransfer.setData("text/plain", task.id);
                            e.dataTransfer.effectAllowed = "move";
                          }}
                          onDragEnd={() => {
                            setDraggingTaskId(null);
                            setDragOverStatus(null);
                          }}
                          className={`cursor-grab rounded-xl border bg-white p-3 shadow-sm transition active:cursor-grabbing ${
                            isDragging
                              ? "scale-[0.98] border-indigo-400 opacity-50 ring-2 ring-indigo-300"
                              : "border-slate-200 hover:border-indigo-200"
                          }`}
                        >
                          <div className="flex items-start gap-1.5">
                            <GripVertical className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-300" />
                            <button
                              onClick={() => onEditTask(task)}
                              className="min-w-0 flex-1 text-left"
                            >
                              <div className="flex items-center gap-1.5">
                                <span
                                  className="h-2 w-2 rounded-full"
                                  style={{ backgroundColor: project?.color ?? "#4F46E5" }}
                                />
                                <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${cat.bg} ${cat.text}`}>
                                  {task.category}
                                </span>
                              </div>
                              <p className="mt-1.5 text-xs font-bold leading-snug text-slate-900">
                                {task.title}
                              </p>
                              <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-500">
                                <span>Due {formatShortDate(task.dueDate)}</span>
                                {task.subtasks.length > 0 && (
                                  <span className="font-semibold">
                                    ✓ {doneSub}/{task.subtasks.length}
                                  </span>
                                )}
                              </div>
                            </button>
                          </div>
                          <div className="mt-2 flex items-center justify-between gap-1.5 border-t border-slate-100 pt-2">
                            <select
                              value={task.status}
                              onChange={(e) => onMoveStatus(task.id, e.target.value as TaskStatus)}
                              onClick={(e) => e.stopPropagation()}
                              className="rounded-md bg-slate-100 px-1.5 py-1 text-[10px] font-semibold text-slate-700 outline-none"
                            >
                              {TASK_STATUSES.map((s) => (
                                <option key={s.id} value={s.id}>
                                  → {s.label}
                                </option>
                              ))}
                            </select>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onStartTimer(task);
                              }}
                              className="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-50 text-indigo-600"
                              title="Start Timer"
                            >
                              <Play className="h-3 w-3 fill-current" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 14-DAY TIMELINE / GANTT VIEW */}
      {viewMode === "timeline" && (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
            <span className="text-xs font-bold text-slate-700">14-Day Schedule</span>
            <span className="text-[10px] font-semibold text-indigo-600 lg:hidden">Scroll →</span>
          </div>
          <div className="overflow-x-auto">
            <div className="min-w-[680px] p-3 lg:min-w-full">
              <div className="mb-2 grid grid-cols-[180px_repeat(14,1fr)] items-center gap-0.5 text-center">
                <span className="px-1 text-left text-[10px] font-semibold text-slate-400">Task</span>
                {timelineDays.map((d) => {
                  const isToday = d === today;
                  return (
                    <div
                      key={d}
                      className={`rounded py-1 text-[10px] font-semibold ${
                        isToday ? "bg-indigo-600 text-white" : "text-slate-500"
                      }`}
                    >
                      {d.slice(8)}
                    </div>
                  );
                })}
              </div>

              <div className="space-y-1.5">
                {filteredTasks.map((task) => {
                  const project = projectMap.get(task.projectId);
                  const startOffset = Math.max(0, daysBetweenISO(windowStart, task.startDate));
                  const endOffset = Math.min(13, daysBetweenISO(windowStart, task.dueDate));
                  const visible = endOffset >= 0 && startOffset <= 13;
                  const colStart = Math.max(0, startOffset);
                  const span = Math.max(1, endOffset - colStart + 1);

                  return (
                    <div
                      key={task.id}
                      className="grid grid-cols-[180px_repeat(14,1fr)] items-center gap-0.5"
                    >
                      <button
                        onClick={() => onEditTask(task)}
                        className="truncate pr-2 text-left text-xs font-medium text-slate-800 hover:text-indigo-600"
                      >
                        {task.title}
                      </button>
                      <div
                        className="relative h-7 rounded bg-slate-50"
                        style={{ gridColumn: "2 / span 14" }}
                      >
                        <div
                          className="pointer-events-none absolute inset-y-0 w-px bg-indigo-400/70"
                          style={{ left: `${((3 + 0.5) / 14) * 100}%` }}
                        />
                        {visible && (
                          <button
                            onClick={() => onEditTask(task)}
                            className="absolute top-1 bottom-1 truncate rounded-md px-2 text-left text-[10px] font-semibold text-white shadow-sm"
                            style={{
                              left: `${(colStart / 14) * 100}%`,
                              width: `${(span / 14) * 100}%`,
                              backgroundColor:
                                task.status === "done"
                                  ? "#10B981"
                                  : project?.color ?? "#4F46E5",
                            }}
                          >
                            {task.category}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
