import { Project, TaskItem, TimeLog, WorkspaceSnapshot } from "@/types/models";

export function uid(prefix = "id"): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function addDaysISO(baseISO: string, days: number): string {
  const [y, m, d] = baseISO.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
}

export function daysBetweenISO(a: string, b: string): number {
  const [ay, am, ad] = a.split("-").map(Number);
  const [by, bm, bd] = b.split("-").map(Number);
  const da = new Date(ay, am - 1, ad).getTime();
  const db = new Date(by, bm - 1, bd).getTime();
  return Math.round((db - da) / 86400000);
}

export function formatShortDate(iso: string): string {
  if (!iso) return "";
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return [h, m, s].map((v) => String(v).padStart(2, "0")).join(":");
}

export function formatHours(hours: number): string {
  return `${hours.toFixed(1)}h`;
}

export function escapeCsv(value: unknown): string {
  const str = String(value ?? "");
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildLogsCsv(snapshot: WorkspaceSnapshot): string {
  const projectMap = new Map<string, Project>(snapshot.projects.map((p) => [p.id, p]));
  const taskMap = new Map<string, TaskItem>(snapshot.tasks.map((t) => [t.id, t]));

  const headers = [
    "Log ID",
    "Date",
    "Start",
    "End",
    "Hours",
    "Project",
    "Client",
    "Task",
    "Category",
    "Billable",
    "Billed",
    "Entry Type",
    "Note",
  ];

  const rows = snapshot.timeLogs.map((log: TimeLog) => {
    const project = projectMap.get(log.projectId);
    const task = log.taskId ? taskMap.get(log.taskId) : undefined;
    const hours = (log.durationSeconds / 3600).toFixed(2);
    return [
      log.id,
      log.startedAt.slice(0, 10),
      log.startedAt.slice(11, 16),
      log.endedAt.slice(11, 16),
      hours,
      project?.name ?? "Unknown",
      project?.client ?? "",
      task?.title ?? "",
      task?.category ?? "",
      log.isBillable ? "Yes" : "No",
      log.isBilled ? "Billed" : "Unbilled",
      log.isManual ? "Manual" : "Timer",
      log.note,
    ]
      .map(escapeCsv)
      .join(",");
  });

  return [headers.join(","), ...rows].join("\n");
}

export function buildInvoiceSummary(snapshot: WorkspaceSnapshot): string {
  const currency = snapshot.settings.currencySymbol || "$";
  const unbilled = snapshot.timeLogs.filter((l) => l.isBillable && !l.isBilled);
  const byProject = new Map<string, { project: Project; seconds: number; amount: number }>();

  for (const log of unbilled) {
    const project = snapshot.projects.find((p) => p.id === log.projectId);
    if (!project) continue;
    const cur = byProject.get(project.id) ?? { project, seconds: 0, amount: 0 };
    cur.seconds += log.durationSeconds;
    const rate = project.billingType === "hourly" ? project.hourlyRate : snapshot.settings.defaultHourlyRate;
    cur.amount += (log.durationSeconds / 3600) * rate;
    byProject.set(project.id, cur);
  }

  if (byProject.size === 0) {
    return "All billable time logs are already marked as billed.";
  }

  const lines: string[] = [
    `TempoFlow Unbilled Invoice Summary (${todayISO()})`,
    "==========================================",
  ];
  let totalSeconds = 0;
  let totalAmount = 0;

  byProject.forEach(({ project, seconds, amount }) => {
    totalSeconds += seconds;
    totalAmount += amount;
    const hrs = (seconds / 3600).toFixed(2);
    const rateLabel =
      project.billingType === "hourly"
        ? `${currency}${project.hourlyRate.toFixed(0)}/hr`
        : `fixed (${currency}${project.fixedFee.toFixed(0)})`;
    lines.push(`${project.name} — ${project.client}`);
    lines.push(`  ${hrs} hrs @ ${rateLabel} = ${currency}${amount.toFixed(2)}`);
  });

  lines.push("------------------------------------------");
  lines.push(`TOTAL: ${(totalSeconds / 3600).toFixed(2)} hrs | ${currency}${totalAmount.toFixed(2)}`);
  return lines.join("\n");
}

export function downloadBlob(content: BlobPart, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
