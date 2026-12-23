"use client";

import { useState } from "react";
import { Download, FileText, Plus, Trash2 } from "lucide-react";
import { Project, TaskItem, TimeLog, WorkspaceSnapshot } from "@/types/models";
import { formatDuration, formatShortDate } from "@/lib/utils";

interface LogsViewProps {
  snapshot: WorkspaceSnapshot;
  onAddManualTime: () => void;
  onEditLog: (log: TimeLog) => void;
  onDeleteLog: (logId: string) => void;
  onExportCsv: () => void;
  onOpenInvoice: () => void;
}

export default function LogsView({
  snapshot,
  onAddManualTime,
  onEditLog,
  onDeleteLog,
  onExportCsv,
  onOpenInvoice,
}: LogsViewProps) {
  const [filter, setFilter] = useState<"all" | "unbilled" | "billed">("all");
  const currency = snapshot.settings.currencySymbol || "$";

  const projectMap = new Map<string, Project>(snapshot.projects.map((p) => [p.id, p]));
  const taskMap = new Map<string, TaskItem>(snapshot.tasks.map((t) => [t.id, t]));

  const filteredLogs = snapshot.timeLogs.filter((l) => {
    if (filter === "unbilled") return l.isBillable && !l.isBilled;
    if (filter === "billed") return l.isBilled;
    return true;
  });

  const totalSeconds = snapshot.timeLogs.reduce((acc, l) => acc + l.durationSeconds, 0);
  const unbilledSeconds = snapshot.timeLogs
    .filter((l) => l.isBillable && !l.isBilled)
    .reduce((acc, l) => acc + l.durationSeconds, 0);
  const billableValue = snapshot.timeLogs
    .filter((l) => l.isBillable && !l.isBilled)
    .reduce((acc, l) => {
      const p = projectMap.get(l.projectId);
      const rate = p && p.billingType === "hourly" ? p.hourlyRate : snapshot.settings.defaultHourlyRate;
      return acc + (l.durationSeconds / 3600) * rate;
    }, 0);

  const chartData = snapshot.projects
    .map((p) => ({
      project: p,
      hours:
        snapshot.timeLogs
          .filter((l) => l.projectId === p.id)
          .reduce((acc, l) => acc + l.durationSeconds, 0) / 3600,
    }))
    .sort((a, b) => b.hours - a.hours);
  const maxHours = Math.max(1, ...chartData.map((d) => d.hours));

  return (
    <div className="space-y-4 pb-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900 lg:text-xl lg:font-extrabold">
            Time Logs &amp; Analytics
          </h2>
          <p className="hidden text-xs text-slate-500 lg:block">
            Track billable hours, export CSVs, and build invoice summaries offline
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={onAddManualTime}
            className="flex items-center justify-center gap-1 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 active:scale-[0.98]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Time
          </button>
          <button
            onClick={onExportCsv}
            className="flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            CSV
          </button>
          <button
            onClick={onOpenInvoice}
            className="flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <FileText className="h-3.5 w-3.5" />
            Invoice
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-3 gap-2.5 lg:gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[10px] font-semibold uppercase text-slate-400">Total Logged</p>
          <p className="mt-0.5 text-xl font-bold text-slate-900">{(totalSeconds / 3600).toFixed(1)}h</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[10px] font-semibold uppercase text-slate-400">Unbilled Hours</p>
          <p className="mt-0.5 text-xl font-bold text-amber-600">{(unbilledSeconds / 3600).toFixed(1)}h</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[10px] font-semibold uppercase text-slate-400">Est. Due</p>
          <p className="mt-0.5 text-xl font-bold text-emerald-700">
            {currency}
            {billableValue.toFixed(0)}
          </p>
        </div>
      </div>

      {/* Desktop Split: Chart + Logs */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <section className="h-fit rounded-2xl border border-slate-200 bg-white p-4 lg:col-span-5">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Hours by Project
          </h3>
          <div className="mt-3 space-y-3">
            {chartData.map(({ project, hours }) => (
              <div key={project.id}>
                <div className="flex items-center justify-between text-xs">
                  <span className="truncate font-semibold text-slate-800">{project.name}</span>
                  <span className="text-slate-500">{hours.toFixed(1)}h</span>
                </div>
                <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${Math.max(4, (hours / maxHours) * 100)}%`,
                      backgroundColor: project.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-3 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div className="flex gap-1.5">
              {(["all", "unbilled", "billed"] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
                    filter === f
                      ? "bg-slate-900 text-white"
                      : "border border-slate-200 bg-white text-slate-600"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
            <span className="text-[11px] text-slate-400">{filteredLogs.length} entries</span>
          </div>

          <div className="space-y-2">
            {filteredLogs.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-xs text-slate-500">
                No time logs in this filter.
              </div>
            ) : (
              filteredLogs.map((log) => {
                const project = projectMap.get(log.projectId);
                const task = log.taskId ? taskMap.get(log.taskId) : undefined;
                return (
                  <div
                    key={log.id}
                    className="flex items-start justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3.5 transition hover:border-indigo-200"
                  >
                    <button
                      onClick={() => onEditLog(log)}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: project?.color ?? "#4F46E5" }}
                        />
                        <span className="text-xs font-bold text-slate-900">
                          {project?.name ?? "Project"}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            log.isBilled
                              ? "bg-emerald-50 text-emerald-700"
                              : log.isBillable
                              ? "bg-amber-50 text-amber-700"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {log.isBilled ? "Billed" : log.isBillable ? "Unbilled" : "Non-billable"}
                        </span>
                        {log.isManual && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                            Manual
                          </span>
                        )}
                      </div>
                      {task && <p className="mt-0.5 truncate text-xs text-slate-700">{task.title}</p>}
                      {log.note && <p className="mt-0.5 truncate text-[11px] text-slate-500">{log.note}</p>}
                      <p className="mt-1 text-[10px] text-slate-400">
                        {formatShortDate(log.startedAt)} · {log.startedAt.slice(11, 16)}–{log.endedAt.slice(11, 16)}
                      </p>
                    </button>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <span className="text-sm font-bold text-slate-900">
                        {formatDuration(log.durationSeconds)}
                      </span>
                      <button
                        onClick={() => {
                          if (confirm("Delete this time log from SQLite?")) onDeleteLog(log.id);
                        }}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        title="Delete log"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
