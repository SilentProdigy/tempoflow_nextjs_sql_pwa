export type TaskStatus = "todo" | "in_progress" | "in_review" | "waiting" | "done";
export type TaskPriority = "low" | "medium" | "high" | "urgent";
export type ProjectStatus = "active" | "completed" | "archived";
export type BillingType = "hourly" | "fixed";
export type TasksViewMode = "list" | "board" | "timeline";
export type NavTab = "today" | "projects" | "tasks" | "logs";

export const TASK_STATUSES: { id: TaskStatus; label: string; color: string; bg: string; text: string }[] = [
  { id: "todo", label: "To do", color: "#64748B", bg: "bg-slate-100", text: "text-slate-700" },
  { id: "in_progress", label: "In progress", color: "#4F46E5", bg: "bg-indigo-50", text: "text-indigo-700" },
  { id: "in_review", label: "In review", color: "#D97706", bg: "bg-amber-50", text: "text-amber-700" },
  { id: "waiting", label: "Waiting", color: "#EA580C", bg: "bg-orange-50", text: "text-orange-700" },
  { id: "done", label: "Done", color: "#059669", bg: "bg-emerald-50", text: "text-emerald-700" },
];

export const TASK_PRIORITIES: { id: TaskPriority; label: string; bg: string; text: string }[] = [
  { id: "low", label: "Low", bg: "bg-slate-100", text: "text-slate-600" },
  { id: "medium", label: "Medium", bg: "bg-blue-50", text: "text-blue-700" },
  { id: "high", label: "High", bg: "bg-amber-50", text: "text-amber-700" },
  { id: "urgent", label: "Urgent", bg: "bg-rose-50", text: "text-rose-700" },
];

export const CATEGORIES = ["Dev", "Design", "SEO", "Content", "Strategy", "Admin", "Research"] as const;
export type TaskCategory = (typeof CATEGORIES)[number];

export const CATEGORY_STYLES: Record<string, { bg: string; text: string; dot: string }> = {
  Dev: { bg: "bg-indigo-50", text: "text-indigo-700", dot: "#4F46E5" },
  Design: { bg: "bg-pink-50", text: "text-pink-700", dot: "#DB2777" },
  SEO: { bg: "bg-emerald-50", text: "text-emerald-700", dot: "#059669" },
  Content: { bg: "bg-amber-50", text: "text-amber-700", dot: "#D97706" },
  Strategy: { bg: "bg-violet-50", text: "text-violet-700", dot: "#7C3AED" },
  Admin: { bg: "bg-slate-100", text: "text-slate-700", dot: "#64748B" },
  Research: { bg: "bg-cyan-50", text: "text-cyan-700", dot: "#0891B2" },
};

export interface AppSettings {
  id: number;
  dailyCapacityHours: number;
  defaultHourlyRate: number;
  currencySymbol: string;
  autoMoveInProgress: boolean;
  autoStopOnDone: boolean;
}

export interface Project {
  id: string;
  name: string;
  client: string;
  color: string;
  billingType: BillingType;
  hourlyRate: number;
  fixedFee: number;
  estimatedHours: number;
  status: ProjectStatus;
  notes: string;
  createdAt: string;
}

export interface SubtaskItem {
  id: string;
  taskId: string;
  title: string;
  isDone: boolean;
  sortOrder: number;
}

export interface TaskItem {
  id: string;
  projectId: string;
  title: string;
  description: string;
  category: string;
  status: TaskStatus;
  priority: TaskPriority;
  estimatedHours: number;
  startDate: string; // YYYY-MM-DD
  dueDate: string;   // YYYY-MM-DD
  waitingSince: string | null;
  waitingReason: string;
  isScopeCreep: boolean;
  subtasks: SubtaskItem[];
  createdAt: string;
}

export interface TimeLog {
  id: string;
  projectId: string;
  taskId: string | null;
  startedAt: string;
  endedAt: string;
  durationSeconds: number;
  note: string;
  isBillable: boolean;
  isBilled: boolean;
  isManual: boolean;
}

export interface FocusBlock {
  id: string;
  taskId: string | null;
  title: string;
  date: string;      // YYYY-MM-DD
  startTime: string; // HH:mm
  durationMinutes: number;
  completed: boolean;
}

export interface ActiveTimer {
  taskId: string;
  projectId: string;
  startedAt: string;
  note: string;
  focusModeMinutes: number | null; // null = stopwatch, 25/50 = focus countdown
}

export interface WorkspaceSnapshot {
  settings: AppSettings;
  projects: Project[];
  tasks: TaskItem[];
  timeLogs: TimeLog[];
  focusBlocks: FocusBlock[];
  activeTimer: ActiveTimer | null;
}

export function getStatusMeta(status: TaskStatus) {
  return TASK_STATUSES.find((s) => s.id === status) ?? TASK_STATUSES[0];
}

export function getPriorityMeta(priority: TaskPriority) {
  return TASK_PRIORITIES.find((p) => p.id === priority) ?? TASK_PRIORITIES[1];
}

export function getCategoryStyle(category: string) {
  return CATEGORY_STYLES[category] ?? { bg: "bg-slate-100", text: "text-slate-700", dot: "#64748B" };
}
