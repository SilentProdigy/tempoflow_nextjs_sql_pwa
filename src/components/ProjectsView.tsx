"use client";

import { useState } from "react";
import { ArrowLeft, Briefcase, Plus, Trash2 } from "lucide-react";
import { Project, TaskItem, WorkspaceSnapshot, getStatusMeta } from "@/types/models";
import { formatShortDate } from "@/lib/utils";

interface ProjectsViewProps {
  snapshot: WorkspaceSnapshot;
  onAddProject: () => void;
  onEditProject: (project: Project) => void;
  onDeleteProject: (projectId: string) => void;
  onEditTask: (task: TaskItem) => void;
  onAddTaskForProject: (projectId: string) => void;
}

export default function ProjectsView({
  snapshot,
  onAddProject,
  onEditProject,
  onDeleteProject,
  onEditTask,
  onAddTaskForProject,
}: ProjectsViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const currency = snapshot.settings.currencySymbol || "$";

  const selectedProject = selectedId
    ? snapshot.projects.find((p) => p.id === selectedId) ?? null
    : null;

  const projectHours = (projectId: string) =>
    snapshot.timeLogs
      .filter((l) => l.projectId === projectId)
      .reduce((acc, l) => acc + l.durationSeconds, 0) / 3600;

  if (selectedProject) {
    const tasks = snapshot.tasks.filter((t) => t.projectId === selectedProject.id);
    const hrs = projectHours(selectedProject.id);
    const pct = selectedProject.estimatedHours
      ? Math.min(100, Math.round((hrs / selectedProject.estimatedHours) * 100))
      : 0;
    const effectiveRate =
      selectedProject.billingType === "fixed" && hrs > 0
        ? selectedProject.fixedFee / hrs
        : selectedProject.hourlyRate;

    return (
      <div className="space-y-4 pb-6">
        <button
          onClick={() => setSelectedId(null)}
          className="flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Projects
        </button>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: selectedProject.color }}
                  />
                  <h2 className="text-lg font-bold text-slate-900">{selectedProject.name}</h2>
                </div>
                <p className="text-xs text-slate-500">{selectedProject.client}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => onEditProject(selectedProject)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Edit
                </button>
                <button
                  onClick={() => {
                    if (confirm(`Delete "${selectedProject.name}" and its tasks/logs from SQLite?`)) {
                      onDeleteProject(selectedProject.id);
                      setSelectedId(null);
                    }
                  }}
                  className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                  title="Delete project"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {selectedProject.notes && (
              <p className="mt-3 text-xs leading-relaxed text-slate-600">{selectedProject.notes}</p>
            )}

            <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center">
              <div>
                <p className="text-[10px] font-semibold uppercase text-slate-400">Logged</p>
                <p className="text-sm font-bold text-slate-900">
                  {hrs.toFixed(1)}h / {selectedProject.estimatedHours}h
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase text-slate-400">Billing</p>
                <p className="text-sm font-bold text-slate-900">
                  {selectedProject.billingType === "fixed"
                    ? `${currency}${selectedProject.fixedFee}`
                    : `${currency}${selectedProject.hourlyRate}/h`}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase text-slate-400">Eff. Rate</p>
                <p className="text-sm font-bold text-emerald-700">
                  {currency}
                  {effectiveRate.toFixed(0)}/h
                </p>
              </div>
            </div>

            <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full"
                style={{ width: `${pct}%`, backgroundColor: selectedProject.color }}
              />
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Project Tasks ({tasks.length})
              </h3>
              <button
                onClick={() => onAddTaskForProject(selectedProject.id)}
                className="text-xs font-semibold text-indigo-600"
              >
                + Add Task
              </button>
            </div>

            <div className="space-y-2">
              {tasks.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-slate-500">
                  No tasks under this project yet.
                </div>
              ) : (
                tasks.map((task) => {
                  const st = getStatusMeta(task.status);
                  return (
                    <button
                      key={task.id}
                      onClick={() => onEditTask(task)}
                      className="flex w-full items-center justify-between rounded-xl border border-slate-200 bg-white p-3.5 text-left transition hover:border-indigo-200"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">{task.title}</p>
                        <p className="text-[11px] text-slate-500">
                          Due {formatShortDate(task.dueDate)} · {task.category}
                        </p>
                      </div>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${st.bg} ${st.text}`}>
                        {st.label}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 pb-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-slate-900 lg:text-xl lg:font-extrabold">Projects</h2>
          <p className="text-xs text-slate-500">Scope tracking &amp; effective hourly rates</p>
        </div>
        <button
          onClick={onAddProject}
          className="flex items-center gap-1 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 active:scale-[0.98]"
        >
          <Plus className="h-3.5 w-3.5" />
          New Project
        </button>
      </div>

      {snapshot.projects.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <Briefcase className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-2 text-sm font-semibold text-slate-700">No projects yet</p>
          <p className="text-xs text-slate-500">Create a project to store tasks and logs locally.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {snapshot.projects.map((p) => {
            const hrs = projectHours(p.id);
            const pct = p.estimatedHours ? Math.min(100, Math.round((hrs / p.estimatedHours) * 100)) : 0;
            const openTasks = snapshot.tasks.filter((t) => t.projectId === p.id && t.status !== "done").length;
            const effRate = p.billingType === "fixed" && hrs > 0 ? p.fixedFee / hrs : p.hourlyRate;

            return (
              <button
                key={p.id}
                onClick={() => setSelectedId(p.id)}
                className="flex h-full w-full flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left transition hover:border-indigo-200 hover:shadow-sm active:scale-[0.99]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: p.color }} />
                      <h3 className="truncate text-sm font-bold text-slate-900">{p.name}</h3>
                    </div>
                    <p className="text-xs text-slate-500">{p.client}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                    {openTasks} open
                  </span>
                </div>

                <div className="mt-4">
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span>
                      <strong className="text-slate-900">{hrs.toFixed(1)}h</strong> / {p.estimatedHours}h scope
                    </span>
                    <span className="font-semibold text-emerald-700">
                      {currency}
                      {effRate.toFixed(0)}/hr eff.
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${pct >= 95 ? "bg-rose-500" : ""}`}
                      style={{
                        width: `${pct}%`,
                        backgroundColor: pct >= 95 ? undefined : p.color,
                      }}
                    />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
