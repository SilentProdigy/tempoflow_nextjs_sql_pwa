"use client";

import React, { useRef, useState } from "react";
import { Check, Copy, Database, Download, LogOut, Plus, RotateCcw, Trash2, Upload, X } from "lucide-react";
import {
  AppSettings,
  BillingType,
  CATEGORIES,
  FocusBlock,
  Project,
  SubtaskItem,
  TASK_PRIORITIES,
  TASK_STATUSES,
  TaskItem,
  TaskPriority,
  TaskStatus,
  TimeLog,
  WorkspaceSnapshot,
} from "@/types/models";
import { getDbTableCounts } from "@/lib/db";
import { buildInvoiceSummary, todayISO, uid } from "@/lib/utils";

function ModalSheet({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-[1px] sm:items-center">
      <div className="max-h-[90vh] w-full max-w-[480px] sm:max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">{title}</h3>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ---------------- TASK MODAL ---------------- */
export function TaskModal({
  task,
  defaultProjectId,
  projects,
  onSave,
  onDelete,
  onClose,
}: {
  task: TaskItem | null;
  defaultProjectId?: string;
  projects: Project[];
  onSave: (task: TaskItem) => void;
  onDelete?: (taskId: string) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(task?.title ?? "");
  const [projectId, setProjectId] = useState(
    task?.projectId ?? defaultProjectId ?? projects[0]?.id ?? ""
  );
  const [description, setDescription] = useState(task?.description ?? "");
  const [category, setCategory] = useState(task?.category ?? "Dev");
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? "todo");
  const [priority, setPriority] = useState<TaskPriority>(task?.priority ?? "medium");
  const [estimatedHours, setEstimatedHours] = useState(String(task?.estimatedHours ?? 2));
  const [startDate, setStartDate] = useState(task?.startDate ?? todayISO());
  const [dueDate, setDueDate] = useState(task?.dueDate ?? todayISO());
  const [waitingReason, setWaitingReason] = useState(task?.waitingReason ?? "");
  const [isScopeCreep, setIsScopeCreep] = useState(task?.isScopeCreep ?? false);
  const [subtasks, setSubtasks] = useState<SubtaskItem[]>(task?.subtasks ?? []);
  const [newSub, setNewSub] = useState("");

  const addSub = () => {
    const trimmed = newSub.trim();
    if (!trimmed) return;
    setSubtasks((prev) => [
      ...prev,
      { id: uid("st"), taskId: task?.id ?? "", title: trimmed, isDone: false, sortOrder: prev.length },
    ]);
    setNewSub("");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !projectId) return;
    const id = task?.id ?? uid("t");
    onSave({
      id,
      projectId,
      title: title.trim(),
      description: description.trim(),
      category,
      status,
      priority,
      estimatedHours: Math.max(0.25, parseFloat(estimatedHours) || 1),
      startDate,
      dueDate: dueDate < startDate ? startDate : dueDate,
      waitingSince: status === "waiting" ? task?.waitingSince ?? todayISO() : null,
      waitingReason: status === "waiting" ? waitingReason.trim() : "",
      isScopeCreep,
      subtasks: subtasks.map((s, idx) => ({ ...s, taskId: id, sortOrder: idx })),
      createdAt: task?.createdAt ?? new Date().toISOString(),
    });
  };

  return (
    <ModalSheet title={task ? "Edit Task" : "New Task"} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="text-[11px] font-semibold uppercase text-slate-500">Title</label>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Implement mobile checkout"
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="text-[11px] font-semibold uppercase text-slate-500">Project</label>
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs outline-none focus:border-indigo-400"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[11px] font-semibold uppercase text-slate-500">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs outline-none focus:border-indigo-400"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="text-[11px] font-semibold uppercase text-slate-500">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as TaskStatus)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs outline-none"
            >
              {TASK_STATUSES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[11px] font-semibold uppercase text-slate-500">Priority</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriority)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs outline-none"
            >
              {TASK_PRIORITIES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[11px] font-semibold uppercase text-slate-500">Est. Hrs</label>
            <input
              type="number"
              step="0.25"
              min="0.25"
              value={estimatedHours}
              onChange={(e) => setEstimatedHours(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="text-[11px] font-semibold uppercase text-slate-500">Start Date</label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs outline-none"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold uppercase text-slate-500">Due Date</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs outline-none"
            />
          </div>
        </div>

        {status === "waiting" && (
          <div>
            <label className="text-[11px] font-semibold uppercase text-orange-600">
              Waiting Reason
            </label>
            <input
              value={waitingReason}
              onChange={(e) => setWaitingReason(e.target.value)}
              placeholder="e.g., Waiting for client approval"
              className="mt-1 w-full rounded-xl border border-orange-200 bg-orange-50/40 px-3 py-2 text-xs outline-none"
            />
          </div>
        )}

        <div>
          <label className="text-[11px] font-semibold uppercase text-slate-500">Notes</label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional context or acceptance criteria..."
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
          />
        </div>

        <label className="flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
          <input
            type="checkbox"
            checked={isScopeCreep}
            onChange={(e) => setIsScopeCreep(e.target.checked)}
            className="h-4 w-4 rounded accent-amber-600"
          />
          Flag as extra / scope creep
        </label>

        {/* Subtask Checklist Editor */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className="mb-2 text-[11px] font-bold uppercase text-slate-500">
            Subtasks ({subtasks.filter((s) => s.isDone).length}/{subtasks.length})
          </p>
          <div className="space-y-1.5">
            {subtasks.map((st, idx) => (
              <div key={st.id} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={st.isDone}
                  onChange={(e) =>
                    setSubtasks((prev) =>
                      prev.map((item, i) => (i === idx ? { ...item, isDone: e.target.checked } : item))
                    )
                  }
                  className="h-3.5 w-3.5 rounded accent-indigo-600"
                />
                <span
                  className={`flex-1 text-xs ${
                    st.isDone ? "text-slate-400 line-through" : "text-slate-800"
                  }`}
                >
                  {st.title}
                </span>
                <button
                  type="button"
                  onClick={() => setSubtasks((prev) => prev.filter((_, i) => i !== idx))}
                  className="text-slate-400 hover:text-rose-500"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
          <div className="mt-2 flex gap-1.5">
            <input
              value={newSub}
              onChange={(e) => setNewSub(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addSub();
                }
              }}
              placeholder="Add checklist item..."
              className="flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs outline-none"
            />
            <button
              type="button"
              onClick={addSub}
              className="rounded-lg bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2">
          {task && onDelete ? (
            <button
              type="button"
              onClick={() => {
                if (confirm("Delete this task from SQLite?")) onDelete(task.id);
              }}
              className="flex items-center gap-1 rounded-xl border border-rose-200 px-3 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </button>
          ) : (
            <div />
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Save to SQL
            </button>
          </div>
        </div>
      </form>
    </ModalSheet>
  );
}

/* ---------------- MANUAL TIME ENTRY MODAL ---------------- */
export function ManualTimeModal({
  existingLog,
  defaultTask,
  projects,
  tasks,
  onSave,
  onClose,
}: {
  existingLog: TimeLog | null;
  defaultTask?: TaskItem;
  projects: Project[];
  tasks: TaskItem[];
  onSave: (log: TimeLog) => void;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<"duration" | "range">("duration");
  const [projectId, setProjectId] = useState(
    existingLog?.projectId ?? defaultTask?.projectId ?? projects[0]?.id ?? ""
  );
  const [taskId, setTaskId] = useState(existingLog?.taskId ?? defaultTask?.id ?? "");
  const [date, setDate] = useState(existingLog ? existingLog.startedAt.slice(0, 10) : todayISO());
  const [hours, setHours] = useState(
    existingLog ? String(Math.floor(existingLog.durationSeconds / 3600)) : "1"
  );
  const [minutes, setMinutes] = useState(
    existingLog ? String(Math.floor((existingLog.durationSeconds % 3600) / 60)) : "0"
  );
  const [startTime, setStartTime] = useState(
    existingLog ? existingLog.startedAt.slice(11, 16) : "09:00"
  );
  const [endTime, setEndTime] = useState(
    existingLog ? existingLog.endedAt.slice(11, 16) : "10:30"
  );
  const [note, setNote] = useState(existingLog?.note ?? "");
  const [isBillable, setIsBillable] = useState(existingLog?.isBillable ?? true);
  const [isBilled, setIsBilled] = useState(existingLog?.isBilled ?? false);

  const projectTasks = tasks.filter((t) => t.projectId === projectId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectId) return;

    let startedAt = `${date}T09:00:00`;
    let endedAt = `${date}T10:00:00`;
    let durationSeconds = 3600;

    if (mode === "duration") {
      durationSeconds = Math.max(60, (parseInt(hours, 10) || 0) * 3600 + (parseInt(minutes, 10) || 0) * 60);
      const startDt = new Date(`${date}T09:00:00`);
      const endDt = new Date(startDt.getTime() + durationSeconds * 1000);
      const pad = (n: number) => String(n).padStart(2, "0");
      startedAt = `${date}T09:00:00`;
      endedAt = `${date}T${pad(endDt.getHours())}:${pad(endDt.getMinutes())}:00`;
    } else {
      const sDt = new Date(`${date}T${startTime}:00`);
      const eDt = new Date(`${date}T${endTime}:00`);
      durationSeconds = Math.max(60, Math.round((eDt.getTime() - sDt.getTime()) / 1000));
      startedAt = `${date}T${startTime}:00`;
      endedAt = `${date}T${endTime}:00`;
    }

    onSave({
      id: existingLog?.id ?? uid("l"),
      projectId,
      taskId: taskId || null,
      startedAt,
      endedAt,
      durationSeconds,
      note: note.trim(),
      isBillable,
      isBilled,
      isManual: existingLog ? existingLog.isManual : true,
    });
  };

  return (
    <ModalSheet title={existingLog ? "Edit Time Log" : "Add Time Manually"} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setMode("duration")}
            className={`rounded-lg py-1.5 text-xs font-semibold ${
              mode === "duration" ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600"
            }`}
          >
            By Duration
          </button>
          <button
            type="button"
            onClick={() => setMode("range")}
            className={`rounded-lg py-1.5 text-xs font-semibold ${
              mode === "range" ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600"
            }`}
          >
            Start – End
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[11px] font-semibold uppercase text-slate-500">Project</label>
            <select
              value={projectId}
              onChange={(e) => {
                setProjectId(e.target.value);
                setTaskId("");
              }}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs outline-none"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="text-[11px] font-semibold uppercase text-slate-500">Task</label>
            <select
              value={taskId}
              onChange={(e) => setTaskId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs outline-none"
            >
              <option value="">General</option>
              {projectTasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="text-[11px] font-semibold uppercase text-slate-500">Date</label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
          />
        </div>

        {mode === "duration" ? (
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="text-[11px] font-semibold uppercase text-slate-500">Hours</label>
              <input
                type="number"
                min="0"
                max="24"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold uppercase text-slate-500">Minutes</label>
              <input
                type="number"
                min="0"
                max="59"
                value={minutes}
                onChange={(e) => setMinutes(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none"
              />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="text-[11px] font-semibold uppercase text-slate-500">Start</label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none"
              />
            </div>
            <div>
              <label className="text-[11px] font-semibold uppercase text-slate-500">End</label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none"
              />
            </div>
          </div>
        )}

        <div>
          <label className="text-[11px] font-semibold uppercase text-slate-500">Work Note</label>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="What did you finish?"
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none"
          />
        </div>

        <div className="flex items-center gap-4 pt-1">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={isBillable}
              onChange={(e) => setIsBillable(e.target.checked)}
              className="h-4 w-4 rounded accent-indigo-600"
            />
            Billable
          </label>
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <input
              type="checkbox"
              checked={isBilled}
              onChange={(e) => setIsBilled(e.target.checked)}
              className="h-4 w-4 rounded accent-emerald-600"
            />
            Marked Billed
          </label>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white"
          >
            Save Entry
          </button>
        </div>
      </form>
    </ModalSheet>
  );
}

/* ---------------- PROJECT MODAL ---------------- */
export function ProjectModal({
  project,
  defaultRate,
  onSave,
  onClose,
}: {
  project: Project | null;
  defaultRate: number;
  onSave: (project: Project) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState(project?.name ?? "");
  const [client, setClient] = useState(project?.client ?? "");
  const [color, setColor] = useState(project?.color ?? "#4F46E5");
  const [billingType, setBillingType] = useState<BillingType>(project?.billingType ?? "hourly");
  const [hourlyRate, setHourlyRate] = useState(String(project?.hourlyRate ?? defaultRate));
  const [fixedFee, setFixedFee] = useState(String(project?.fixedFee ?? 1500));
  const [estimatedHours, setEstimatedHours] = useState(String(project?.estimatedHours ?? 20));
  const [notes, setNotes] = useState(project?.notes ?? "");

  const palette = ["#4F46E5", "#059669", "#D97706", "#DC2626", "#0891B2", "#7C3AED"];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !client.trim()) return;
    onSave({
      id: project?.id ?? uid("p"),
      name: name.trim(),
      client: client.trim(),
      color,
      billingType,
      hourlyRate: parseFloat(hourlyRate) || defaultRate,
      fixedFee: parseFloat(fixedFee) || 0,
      estimatedHours: Math.max(1, parseFloat(estimatedHours) || 10),
      status: project?.status ?? "active",
      notes: notes.trim(),
      createdAt: project?.createdAt ?? new Date().toISOString(),
    });
  };

  return (
    <ModalSheet title={project ? "Edit Project" : "New Project"} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="text-[11px] font-semibold uppercase text-slate-500">Project Name</label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Acme Website Refresh"
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none"
          />
        </div>
        <div>
          <label className="text-[11px] font-semibold uppercase text-slate-500">Client</label>
          <input
            required
            value={client}
            onChange={(e) => setClient(e.target.value)}
            placeholder="e.g., Acme Corp"
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none"
          />
        </div>
        <div>
          <label className="text-[11px] font-semibold uppercase text-slate-500">Color Tag</label>
          <div className="mt-1.5 flex gap-2">
            {palette.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setColor(hex)}
                className={`h-7 w-7 rounded-full transition ${
                  color === hex ? "ring-2 ring-slate-900 ring-offset-2" : ""
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="text-[11px] font-semibold uppercase text-slate-500">Billing</label>
            <select
              value={billingType}
              onChange={(e) => setBillingType(e.target.value as BillingType)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs"
            >
              <option value="hourly">Hourly</option>
              <option value="fixed">Fixed</option>
            </select>
          </div>
          <div>
            <label className="text-[11px] font-semibold uppercase text-slate-500">
              {billingType === "fixed" ? "Fixed Fee" : "Rate/hr"}
            </label>
            <input
              type="number"
              value={billingType === "fixed" ? fixedFee : hourlyRate}
              onChange={(e) =>
                billingType === "fixed"
                  ? setFixedFee(e.target.value)
                  : setHourlyRate(e.target.value)
              }
              className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold uppercase text-slate-500">Scope Hrs</label>
            <input
              type="number"
              value={estimatedHours}
              onChange={(e) => setEstimatedHours(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
            />
          </div>
        </div>
        <div>
          <label className="text-[11px] font-semibold uppercase text-slate-500">Notes</label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white"
          >
            Save Project
          </button>
        </div>
      </form>
    </ModalSheet>
  );
}

/* ---------------- FOCUS BLOCK MODAL ---------------- */
export function FocusBlockModal({
  tasks,
  onSave,
  onClose,
}: {
  tasks: TaskItem[];
  onSave: (block: FocusBlock) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState("");
  const [taskId, setTaskId] = useState("");
  const [date, setDate] = useState(todayISO());
  const [startTime, setStartTime] = useState("14:00");
  const [durationMinutes, setDurationMinutes] = useState("60");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSave({
      id: uid("b"),
      taskId: taskId || null,
      title: title.trim(),
      date,
      startTime,
      durationMinutes: Math.max(15, parseInt(durationMinutes, 10) || 60),
      completed: false,
    });
  };

  return (
    <ModalSheet title="Plan Focus Block" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3">
        <div>
          <label className="text-[11px] font-semibold uppercase text-slate-500">Block Title</label>
          <input
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g., Deep work: API integration"
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none"
          />
        </div>
        <div>
          <label className="text-[11px] font-semibold uppercase text-slate-500">Link Task</label>
          <select
            value={taskId}
            onChange={(e) => setTaskId(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs"
          >
            <option value="">Optional</option>
            {tasks
              .filter((t) => t.status !== "done")
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
          </select>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="text-[11px] font-semibold uppercase text-slate-500">Date</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-2 py-2 text-xs"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold uppercase text-slate-500">Start</label>
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-2 py-2 text-xs"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold uppercase text-slate-500">Mins</label>
            <input
              type="number"
              min="15"
              step="15"
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-2 py-2 text-xs"
            />
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white"
          >
            Add Block
          </button>
        </div>
      </form>
    </ModalSheet>
  );
}

/* ---------------- CLIENT NUDGE MODAL ---------------- */
export function ClientNudgeModal({
  task,
  project,
  onClose,
}: {
  task: TaskItem;
  project?: Project;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const msg = `Hi ${project?.client ?? "there"}, just checking in on "${task.title}" (${
    task.waitingReason || "awaiting your feedback"
  }). Once confirmed, I can wrap this up right away!`;

  const copy = async () => {
    await navigator.clipboard?.writeText(msg);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <ModalSheet title="Client Follow-Up Nudge" onClose={onClose}>
      <p className="mb-2 text-xs text-slate-500">Copy and send via email or chat:</p>
      <textarea
        readOnly
        rows={4}
        value={msg}
        className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-800"
      />
      <div className="mt-3 flex justify-end gap-2">
        <button onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600">
          Close
        </button>
        <button
          onClick={copy}
          className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copied!" : "Copy Message"}
        </button>
      </div>
    </ModalSheet>
  );
}

/* ---------------- INVOICE SUMMARY MODAL ---------------- */
export function InvoiceModal({
  snapshot,
  onMarkAllBilled,
  onClose,
}: {
  snapshot: WorkspaceSnapshot;
  onMarkAllBilled: () => void;
  onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const summary = buildInvoiceSummary(snapshot);

  const copy = async () => {
    await navigator.clipboard?.writeText(summary);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <ModalSheet title="Unbilled Invoice Summary" onClose={onClose}>
      <pre className="whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] text-slate-800">
        {summary}
      </pre>
      <div className="mt-3 flex items-center justify-between gap-2">
        <button
          onClick={() => {
            if (confirm("Mark all billable logs as Billed in SQLite?")) onMarkAllBilled();
          }}
          className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700"
        >
          Mark All Billed
        </button>
        <button
          onClick={copy}
          className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
        >
          {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
          {copied ? "Copied!" : "Copy"}
        </button>
      </div>
    </ModalSheet>
  );
}

/* ---------------- SETTINGS & LOCAL SQL MODAL ---------------- */
export function SettingsModal({
  snapshot,
  userName,
  userEmail,
  onSignOut,
  onSaveSettings,
  onExportCsv,
  onExportJson,
  onExportSqlite,
  onImportSqlite,
  onResetDemo,
  onClearAll,
  onClose,
}: {
  snapshot: WorkspaceSnapshot;
  userName: string;
  userEmail: string;
  onSignOut: () => void;
  onSaveSettings: (settings: AppSettings) => void;
  onExportCsv: () => void;
  onExportJson: () => void;
  onExportSqlite: () => void;
  onImportSqlite: (file: File) => void;
  onResetDemo: () => void;
  onClearAll: () => void;
  onClose: () => void;
}) {
  const [dailyCap, setDailyCap] = useState(String(snapshot.settings.dailyCapacityHours));
  const [defaultRate, setDefaultRate] = useState(String(snapshot.settings.defaultHourlyRate));
  const [currency, setCurrency] = useState(snapshot.settings.currencySymbol);
  const [autoMove, setAutoMove] = useState(snapshot.settings.autoMoveInProgress);
  const [autoStop, setAutoStop] = useState(snapshot.settings.autoStopOnDone);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const counts = getDbTableCounts(snapshot);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings({
      id: 1,
      dailyCapacityHours: Math.max(1, parseFloat(dailyCap) || 6),
      defaultHourlyRate: Math.max(0, parseFloat(defaultRate) || 65),
      currencySymbol: currency.trim() || "$",
      autoMoveInProgress: autoMove,
      autoStopOnDone: autoStop,
    });
  };

  return (
    <ModalSheet title="Settings & Local SQLite" onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-3">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-bold text-indigo-800">
                <Database className="h-4 w-4 shrink-0" />
                <span className="truncate">{userName} ({userEmail})</span>
              </div>
              <p className="mt-0.5 text-[11px] text-indigo-700/80">
                Isolated local SQLite · {counts.projects} projects · {counts.tasks} tasks · {counts.timeLogs} logs
              </p>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="flex shrink-0 items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-100"
            >
              <LogOut className="h-3 w-3" />
              Sign Out
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="text-[11px] font-semibold uppercase text-slate-500">Daily Cap (h)</label>
            <input
              type="number"
              step="0.5"
              value={dailyCap}
              onChange={(e) => setDailyCap(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold uppercase text-slate-500">Def. Rate</label>
            <input
              type="number"
              value={defaultRate}
              onChange={(e) => setDefaultRate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold uppercase text-slate-500">Currency</label>
            <input
              maxLength={3}
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
            />
          </div>
        </div>

        <div className="space-y-2 rounded-xl border border-slate-200 p-3">
          <p className="text-[11px] font-bold uppercase text-slate-500">Timer Automations</p>
          <label className="flex items-start gap-2.5 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={autoMove}
              onChange={(e) => setAutoMove(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded accent-indigo-600"
            />
            <span>Auto-move <strong>To do → In progress</strong> when timer starts</span>
          </label>
          <label className="flex items-start gap-2.5 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={autoStop}
              onChange={(e) => setAutoStop(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded accent-indigo-600"
            />
            <span>Auto-stop &amp; save running timer when task is marked <strong>Done</strong></span>
          </label>
        </div>

        <button
          type="submit"
          className="w-full rounded-xl bg-indigo-600 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700"
        >
          Save Preferences
        </button>

        {/* Backup / Export */}
        <div className="space-y-2 border-t border-slate-200 pt-3">
          <p className="text-[11px] font-bold uppercase text-slate-500">Backup &amp; Portability</p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onExportSqlite}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-2 text-xs font-semibold text-white"
            >
              <Download className="h-3.5 w-3.5" />
              Export .sqlite
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white py-2 text-xs font-semibold text-slate-700"
            >
              <Upload className="h-3.5 w-3.5" />
              Import .sqlite
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".sqlite,.db,application/octet-stream"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportSqlite(file);
                e.target.value = "";
              }}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onExportCsv}
              className="rounded-xl border border-slate-200 py-2 text-xs font-semibold text-slate-700"
            >
              Download CSV Logs
            </button>
            <button
              type="button"
              onClick={onExportJson}
              className="rounded-xl border border-slate-200 py-2 text-xs font-semibold text-slate-700"
            >
              Download JSON
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                if (confirm("Replace this account's data with sample demo data?")) onResetDemo();
              }}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 py-2 text-xs font-semibold text-amber-700"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Load Demo Data
            </button>
            <button
              type="button"
              onClick={() => {
                if (confirm("Delete ALL projects, tasks, and logs for this account?")) onClearAll();
              }}
              className="flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 py-2 text-xs font-semibold text-rose-600"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Clear All Data
            </button>
          </div>
        </div>
      </form>
    </ModalSheet>
  );
}
