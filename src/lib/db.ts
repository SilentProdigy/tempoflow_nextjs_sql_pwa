"use client";

import type { Database, SqlJsStatic, SqlValue } from "sql.js";

declare global {
  interface Window {
    initSqlJs?: (config: { locateFile: (file: string) => string }) => Promise<SqlJsStatic>;
  }
}

let sqlJsPromise: Promise<SqlJsStatic> | null = null;

function loadSqlJs(): Promise<SqlJsStatic> {
  if (sqlJsPromise) return sqlJsPromise;
  sqlJsPromise = new Promise((resolve, reject) => {
    const boot = () => {
      if (typeof window.initSqlJs !== "function") {
        reject(new Error("initSqlJs not loaded from /wasm/sql-wasm.js"));
        return;
      }
      window
        .initSqlJs({ locateFile: () => "/wasm/sql-wasm.wasm" })
        .then(resolve)
        .catch(reject);
    };

    if (typeof window.initSqlJs === "function") {
      boot();
      return;
    }

    const existing = document.querySelector('script[data-sqljs="true"]');
    if (existing) {
      existing.addEventListener("load", boot, { once: true });
      existing.addEventListener("error", () => reject(new Error("Failed to load /wasm/sql-wasm.js")), { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = "/wasm/sql-wasm.js";
    script.async = true;
    script.dataset.sqljs = "true";
    script.onload = boot;
    script.onerror = () => reject(new Error("Failed to load /wasm/sql-wasm.js"));
    document.head.appendChild(script);
  });
  return sqlJsPromise;
}
import {
  ActiveTimer,
  AppSettings,
  FocusBlock,
  Project,
  SubtaskItem,
  TaskItem,
  TimeLog,
  WorkspaceSnapshot,
} from "@/types/models";
import { addDaysISO, todayISO, uid } from "./utils";

const IDB_NAME = "tempoflow_local_sql_v1";
const IDB_STORE = "sqlite_file";
let activeUserId = "default";
let dbPromise: Promise<Database> | null = null;
let dbInstance: Database | null = null;

function currentDbKey(): string {
  return `tempoflow_local_${activeUserId}.db`;
}

export function setActiveDbUser(userId: string) {
  if (activeUserId === userId && dbInstance) return;
  if (dbInstance) {
    try {
      dbInstance.close();
    } catch {}
    dbInstance = null;
  }
  dbPromise = null;
  activeUserId = userId;
}

function openIdb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(IDB_STORE)) {
        req.result.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function readDbBytes(): Promise<Uint8Array | null> {
  try {
    const idb = await openIdb();
    return new Promise((resolve, reject) => {
      const tx = idb.transaction(IDB_STORE, "readonly");
      const req = tx.objectStore(IDB_STORE).get(currentDbKey());
      req.onsuccess = () => resolve(req.result ? new Uint8Array(req.result) : null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

async function writeDbBytes(bytes: Uint8Array): Promise<void> {
  const idb = await openIdb();
  return new Promise((resolve, reject) => {
    const tx = idb.transaction(IDB_STORE, "readwrite");
    const req = tx.objectStore(IDB_STORE).put(bytes, currentDbKey());
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

function createSchema(db: Database) {
  db.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      daily_capacity_hours REAL NOT NULL DEFAULT 6.0,
      default_hourly_rate REAL NOT NULL DEFAULT 65.0,
      currency_symbol TEXT NOT NULL DEFAULT '$',
      auto_move_in_progress INTEGER NOT NULL DEFAULT 1,
      auto_stop_on_done INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      client TEXT NOT NULL,
      color TEXT NOT NULL DEFAULT '#4F46E5',
      billing_type TEXT NOT NULL DEFAULT 'hourly',
      hourly_rate REAL NOT NULL DEFAULT 65.0,
      fixed_fee REAL NOT NULL DEFAULT 0.0,
      estimated_hours REAL NOT NULL DEFAULT 10.0,
      status TEXT NOT NULL DEFAULT 'active',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'Dev',
      status TEXT NOT NULL DEFAULT 'todo',
      priority TEXT NOT NULL DEFAULT 'medium',
      estimated_hours REAL NOT NULL DEFAULT 1.0,
      start_date TEXT NOT NULL,
      due_date TEXT NOT NULL,
      waiting_since TEXT,
      waiting_reason TEXT NOT NULL DEFAULT '',
      is_scope_creep INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS subtasks (
      id TEXT PRIMARY KEY,
      task_id TEXT NOT NULL,
      title TEXT NOT NULL,
      is_done INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS time_logs (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      task_id TEXT,
      started_at TEXT NOT NULL,
      ended_at TEXT NOT NULL,
      duration_seconds INTEGER NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      is_billable INTEGER NOT NULL DEFAULT 1,
      is_billed INTEGER NOT NULL DEFAULT 0,
      is_manual INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS focus_blocks (
      id TEXT PRIMARY KEY,
      task_id TEXT,
      title TEXT NOT NULL,
      date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL DEFAULT 60,
      completed INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS active_timer (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      task_id TEXT NOT NULL,
      project_id TEXT NOT NULL,
      started_at TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      focus_mode_minutes INTEGER,
      FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_tasks_project ON tasks(project_id);
    CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
    CREATE INDEX IF NOT EXISTS idx_subtasks_task ON subtasks(task_id);
    CREATE INDEX IF NOT EXISTS idx_logs_project ON time_logs(project_id);
    CREATE INDEX IF NOT EXISTS idx_logs_started ON time_logs(started_at);
    CREATE INDEX IF NOT EXISTS idx_blocks_date ON focus_blocks(date);
  `);
}

function seedDemoData(db: Database) {
  const today = todayISO();
  const nowIso = new Date().toISOString();

  db.exec("BEGIN TRANSACTION;");
  try {
    db.run(
      `INSERT OR REPLACE INTO settings
        (id, daily_capacity_hours, default_hourly_rate, currency_symbol, auto_move_in_progress, auto_stop_on_done)
       VALUES (1, 6.0, 65.0, '$', 1, 1)`
    );

    const projects = [
      ["p_vouxr", "Vouxr Loyalty PWA", "Mr. Hebrews Cafe", "#4F46E5", "fixed", 65, 2400, 32, "active", "Digital stamp card & rewards dashboard.", nowIso],
      ["p_bright", "BrightLeaf SEO Sprint", "BrightLeaf Studio", "#059669", "hourly", 70, 0, 18, "active", "Technical audit, schema, and landing page copy.", nowIso],
      ["p_nova", "Nova Portfolio Redesign", "Nova Labs", "#D97706", "hourly", 85, 0, 14, "active", "Minimalist case study pages & mobile nav.", nowIso],
    ];
    for (const p of projects) {
      db.run(
        `INSERT INTO projects (id, name, client, color, billing_type, hourly_rate, fixed_fee, estimated_hours, status, notes, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        p
      );
    }

    const tasks = [
      ["t_1", "p_vouxr", "Build offline stamp sync queue", "Queue rewards scans locally and sync cleanly.", "Dev", "in_progress", "high", 4.0, addDaysISO(today, -2), addDaysISO(today, 2), null, "", 0, nowIso],
      ["t_2", "p_vouxr", "Client feedback on reward tiers", "Waiting on final coffee perk tier names from owner.", "Strategy", "waiting", "medium", 1.5, addDaysISO(today, -5), addDaysISO(today, 1), addDaysISO(today, -4), "Waiting for client approval on Tier 2 reward copy", 0, nowIso],
      ["t_3", "p_vouxr", "Add extra QR promo banner", "Requested outside original MVP brief.", "Design", "todo", "low", 3.0, today, addDaysISO(today, 4), null, "", 1, nowIso],
      ["t_4", "p_bright", "Core Web Vitals mobile pass", "Compress hero assets and defer non-critical scripts.", "SEO", "in_review", "urgent", 3.0, addDaysISO(today, -3), today, null, "", 0, nowIso],
      ["t_5", "p_bright", "Write 3 local landing page drafts", "Focus on cafe & bakery search intent keywords.", "Content", "todo", "high", 4.5, addDaysISO(today, 1), addDaysISO(today, 5), null, "", 0, nowIso],
      ["t_6", "p_nova", "Case study grid & mobile menu", "Responsive cards with crisp typography.", "Design", "in_progress", "medium", 3.5, addDaysISO(today, -1), addDaysISO(today, 3), null, "", 0, nowIso],
      ["t_7", "p_nova", "Export final invoice & handoff", "Bundle assets and send final walkthrough.", "Admin", "done", "low", 1.0, addDaysISO(today, -6), addDaysISO(today, -2), null, "", 0, nowIso],
    ];
    for (const t of tasks) {
      db.run(
        `INSERT INTO tasks (id, project_id, title, description, category, status, priority, estimated_hours, start_date, due_date, waiting_since, waiting_reason, is_scope_creep, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        t
      );
    }

    const subtasks = [
      ["st_1", "t_1", "Design IndexedDB queue table", 1, 0],
      ["st_2", "t_1", "Add retry backoff handler", 0, 1],
      ["st_3", "t_1", "Verify offline reload test", 0, 2],
      ["st_4", "t_4", "Audit LCP element on mobile", 1, 0],
      ["st_5", "t_4", "Convert banner images to WebP", 1, 1],
      ["st_6", "t_4", "Re-run Lighthouse check", 0, 2],
      ["st_7", "t_6", "Wire bottom drawer menu", 1, 0],
      ["st_8", "t_6", "Tighten card spacing on 375px", 0, 1],
    ];
    for (const st of subtasks) {
      db.run(
        `INSERT INTO subtasks (id, task_id, title, is_done, sort_order) VALUES (?, ?, ?, ?, ?)`,
        st
      );
    }

    const timeLogs = [
      ["l_1", "p_vouxr", "t_1", `${today}T09:00:00`, `${today}T10:45:00`, 6300, "Built local queue schema & reducers", 1, 0, 0],
      ["l_2", "p_bright", "t_4", `${today}T11:15:00`, `${today}T12:30:00`, 4500, "Image compression & CSS cleanup", 1, 0, 1],
      ["l_3", "p_vouxr", "t_2", `${addDaysISO(today, -1)}T14:00:00`, `${addDaysISO(today, -1)}T15:30:00`, 5400, "Drafted tier options for client call", 1, 0, 1],
      ["l_4", "p_nova", "t_6", `${addDaysISO(today, -2)}T10:00:00`, `${addDaysISO(today, -2)}T12:30:00`, 9000, "Responsive case study layout", 1, 1, 0],
      ["l_5", "p_bright", "t_5", `${addDaysISO(today, -3)}T15:00:00`, `${addDaysISO(today, -3)}T17:00:00`, 7200, "Keyword outline & competitor scan", 1, 0, 1],
      ["l_6", "p_vouxr", "t_1", `${addDaysISO(today, -4)}T09:30:00`, `${addDaysISO(today, -4)}T13:00:00`, 12600, "PWA shell & service worker caching", 1, 1, 0],
    ];
    for (const l of timeLogs) {
      db.run(
        `INSERT INTO time_logs (id, project_id, task_id, started_at, ended_at, duration_seconds, note, is_billable, is_billed, is_manual)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        l
      );
    }

    const focusBlocks = [
      ["b_1", "t_1", "Deep work: offline sync queue", today, "09:00", 90, 1],
      ["b_2", "t_4", "Review CWV report & send fixes", today, "13:30", 60, 0],
      ["b_3", "t_6", "Nova mobile menu polish", today, "15:30", 60, 0],
    ];
    for (const b of focusBlocks) {
      db.run(
        `INSERT INTO focus_blocks (id, task_id, title, date, start_time, duration_minutes, completed)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        b
      );
    }

    db.exec("COMMIT;");
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }
}

function queryObjects<T = Record<string, SqlValue>>(
  db: Database,
  sql: string,
  params: SqlValue[] = []
): T[] {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows: T[] = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject() as unknown as T);
  }
  stmt.free();
  return rows;
}

export async function getDb(): Promise<Database> {
  if (dbInstance) return dbInstance;
  if (!dbPromise) {
    dbPromise = (async () => {
      const SQL = await loadSqlJs();

      const saved = await readDbBytes();
      const db = saved && saved.length > 0 ? new SQL.Database(saved) : new SQL.Database();
      db.exec("PRAGMA foreign_keys = ON;");
      createSchema(db);

      const countRes = queryObjects<{ cnt: number }>(db, "SELECT COUNT(*) AS cnt FROM settings");
      if (!countRes[0] || Number(countRes[0].cnt) === 0) {
        db.run(
          `INSERT OR REPLACE INTO settings
            (id, daily_capacity_hours, default_hourly_rate, currency_symbol, auto_move_in_progress, auto_stop_on_done)
           VALUES (1, 6.0, 65.0, '$', 1, 1)`
        );
        await writeDbBytes(db.export());
      }

      dbInstance = db;
      return db;
    })();
  }
  return dbPromise;
}

async function persist(db: Database): Promise<void> {
  await writeDbBytes(db.export());
}

export async function loadSnapshot(): Promise<WorkspaceSnapshot> {
  const db = await getDb();

  const settingsRow = queryObjects<Record<string, SqlValue>>(db, "SELECT * FROM settings WHERE id = 1")[0];
  const settings: AppSettings = settingsRow
    ? {
        id: Number(settingsRow.id),
        dailyCapacityHours: Number(settingsRow.daily_capacity_hours),
        defaultHourlyRate: Number(settingsRow.default_hourly_rate),
        currencySymbol: String(settingsRow.currency_symbol),
        autoMoveInProgress: Number(settingsRow.auto_move_in_progress) === 1,
        autoStopOnDone: Number(settingsRow.auto_stop_on_done) === 1,
      }
    : {
        id: 1,
        dailyCapacityHours: 6,
        defaultHourlyRate: 65,
        currencySymbol: "$",
        autoMoveInProgress: true,
        autoStopOnDone: true,
      };

  const projects: Project[] = queryObjects<Record<string, SqlValue>>(
    db,
    "SELECT * FROM projects ORDER BY created_at DESC"
  ).map((r) => ({
    id: String(r.id),
    name: String(r.name),
    client: String(r.client),
    color: String(r.color),
    billingType: String(r.billing_type) as Project["billingType"],
    hourlyRate: Number(r.hourly_rate),
    fixedFee: Number(r.fixed_fee),
    estimatedHours: Number(r.estimated_hours),
    status: String(r.status) as Project["status"],
    notes: String(r.notes),
    createdAt: String(r.created_at),
  }));

  const subtasksAll: SubtaskItem[] = queryObjects<Record<string, SqlValue>>(
    db,
    "SELECT * FROM subtasks ORDER BY sort_order ASC"
  ).map((r) => ({
    id: String(r.id),
    taskId: String(r.task_id),
    title: String(r.title),
    isDone: Number(r.is_done) === 1,
    sortOrder: Number(r.sort_order),
  }));

  const subtasksByTask = new Map<string, SubtaskItem[]>();
  for (const st of subtasksAll) {
    const arr = subtasksByTask.get(st.taskId) ?? [];
    arr.push(st);
    subtasksByTask.set(st.taskId, arr);
  }

  const tasks: TaskItem[] = queryObjects<Record<string, SqlValue>>(
    db,
    "SELECT * FROM tasks ORDER BY due_date ASC, created_at DESC"
  ).map((r) => ({
    id: String(r.id),
    projectId: String(r.project_id),
    title: String(r.title),
    description: String(r.description),
    category: String(r.category),
    status: String(r.status) as TaskItem["status"],
    priority: String(r.priority) as TaskItem["priority"],
    estimatedHours: Number(r.estimated_hours),
    startDate: String(r.start_date),
    dueDate: String(r.due_date),
    waitingSince: r.waiting_since ? String(r.waiting_since) : null,
    waitingReason: String(r.waiting_reason ?? ""),
    isScopeCreep: Number(r.is_scope_creep) === 1,
    subtasks: subtasksByTask.get(String(r.id)) ?? [],
    createdAt: String(r.created_at),
  }));

  const timeLogs: TimeLog[] = queryObjects<Record<string, SqlValue>>(
    db,
    "SELECT * FROM time_logs ORDER BY started_at DESC"
  ).map((r) => ({
    id: String(r.id),
    projectId: String(r.project_id),
    taskId: r.task_id ? String(r.task_id) : null,
    startedAt: String(r.started_at),
    endedAt: String(r.ended_at),
    durationSeconds: Number(r.duration_seconds),
    note: String(r.note),
    isBillable: Number(r.is_billable) === 1,
    isBilled: Number(r.is_billed) === 1,
    isManual: Number(r.is_manual) === 1,
  }));

  const focusBlocks: FocusBlock[] = queryObjects<Record<string, SqlValue>>(
    db,
    "SELECT * FROM focus_blocks ORDER BY date ASC, start_time ASC"
  ).map((r) => ({
    id: String(r.id),
    taskId: r.task_id ? String(r.task_id) : null,
    title: String(r.title),
    date: String(r.date),
    startTime: String(r.start_time),
    durationMinutes: Number(r.duration_minutes),
    completed: Number(r.completed) === 1,
  }));

  const timerRow = queryObjects<Record<string, SqlValue>>(db, "SELECT * FROM active_timer WHERE id = 1")[0];
  const activeTimer: ActiveTimer | null = timerRow
    ? {
        taskId: String(timerRow.task_id),
        projectId: String(timerRow.project_id),
        startedAt: String(timerRow.started_at),
        note: String(timerRow.note ?? ""),
        focusModeMinutes:
          timerRow.focus_mode_minutes !== null && timerRow.focus_mode_minutes !== undefined
            ? Number(timerRow.focus_mode_minutes)
            : null,
      }
    : null;

  return { settings, projects, tasks, timeLogs, focusBlocks, activeTimer };
}

export async function updateSettingsDb(settings: AppSettings): Promise<WorkspaceSnapshot> {
  const db = await getDb();
  db.run(
    `UPDATE settings
       SET daily_capacity_hours = ?, default_hourly_rate = ?, currency_symbol = ?,
           auto_move_in_progress = ?, auto_stop_on_done = ?
     WHERE id = 1`,
    [
      settings.dailyCapacityHours,
      settings.defaultHourlyRate,
      settings.currencySymbol,
      settings.autoMoveInProgress ? 1 : 0,
      settings.autoStopOnDone ? 1 : 0,
    ]
  );
  await persist(db);
  return loadSnapshot();
}

export async function upsertProjectDb(project: Project): Promise<WorkspaceSnapshot> {
  const db = await getDb();
  db.run(
    `INSERT OR REPLACE INTO projects
      (id, name, client, color, billing_type, hourly_rate, fixed_fee, estimated_hours, status, notes, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      project.id,
      project.name,
      project.client,
      project.color,
      project.billingType,
      project.hourlyRate,
      project.fixedFee,
      project.estimatedHours,
      project.status,
      project.notes,
      project.createdAt,
    ]
  );
  await persist(db);
  return loadSnapshot();
}

export async function deleteProjectDb(projectId: string): Promise<WorkspaceSnapshot> {
  const db = await getDb();
  db.run("DELETE FROM projects WHERE id = ?", [projectId]);
  await persist(db);
  return loadSnapshot();
}

export async function upsertTaskDb(task: TaskItem): Promise<WorkspaceSnapshot> {
  const db = await getDb();
  db.exec("BEGIN TRANSACTION;");
  try {
    db.run(
      `INSERT OR REPLACE INTO tasks
        (id, project_id, title, description, category, status, priority, estimated_hours,
         start_date, due_date, waiting_since, waiting_reason, is_scope_creep, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        task.id,
        task.projectId,
        task.title,
        task.description,
        task.category,
        task.status,
        task.priority,
        task.estimatedHours,
        task.startDate,
        task.dueDate,
        task.status === "waiting" ? task.waitingSince ?? todayISO() : null,
        task.status === "waiting" ? task.waitingReason : "",
        task.isScopeCreep ? 1 : 0,
        task.createdAt,
      ]
    );

    db.run("DELETE FROM subtasks WHERE task_id = ?", [task.id]);
    task.subtasks.forEach((st, idx) => {
      db.run(
        `INSERT INTO subtasks (id, task_id, title, is_done, sort_order) VALUES (?, ?, ?, ?, ?)`,
        [st.id || uid("st"), task.id, st.title, st.isDone ? 1 : 0, idx]
      );
    });
    db.exec("COMMIT;");
  } catch (err) {
    db.exec("ROLLBACK;");
    throw err;
  }
  await persist(db);
  return loadSnapshot();
}

export async function updateTaskStatusDb(taskId: string, status: TaskItem["status"]): Promise<WorkspaceSnapshot> {
  const db = await getDb();
  const waitingSince = status === "waiting" ? todayISO() : null;
  db.run("UPDATE tasks SET status = ?, waiting_since = ? WHERE id = ?", [status, waitingSince, taskId]);
  await persist(db);
  return loadSnapshot();
}

export async function toggleSubtaskDb(subtaskId: string, isDone: boolean): Promise<WorkspaceSnapshot> {
  const db = await getDb();
  db.run("UPDATE subtasks SET is_done = ? WHERE id = ?", [isDone ? 1 : 0, subtaskId]);
  await persist(db);
  return loadSnapshot();
}

export async function deleteTaskDb(taskId: string): Promise<WorkspaceSnapshot> {
  const db = await getDb();
  db.run("DELETE FROM tasks WHERE id = ?", [taskId]);
  await persist(db);
  return loadSnapshot();
}

export async function upsertTimeLogDb(log: TimeLog): Promise<WorkspaceSnapshot> {
  const db = await getDb();
  db.run(
    `INSERT OR REPLACE INTO time_logs
      (id, project_id, task_id, started_at, ended_at, duration_seconds, note, is_billable, is_billed, is_manual)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      log.id,
      log.projectId,
      log.taskId,
      log.startedAt,
      log.endedAt,
      log.durationSeconds,
      log.note,
      log.isBillable ? 1 : 0,
      log.isBilled ? 1 : 0,
      log.isManual ? 1 : 0,
    ]
  );
  await persist(db);
  return loadSnapshot();
}

export async function deleteTimeLogDb(logId: string): Promise<WorkspaceSnapshot> {
  const db = await getDb();
  db.run("DELETE FROM time_logs WHERE id = ?", [logId]);
  await persist(db);
  return loadSnapshot();
}

export async function markAllLogsBilledDb(): Promise<WorkspaceSnapshot> {
  const db = await getDb();
  db.run("UPDATE time_logs SET is_billed = 1 WHERE is_billable = 1");
  await persist(db);
  return loadSnapshot();
}

export async function upsertFocusBlockDb(block: FocusBlock): Promise<WorkspaceSnapshot> {
  const db = await getDb();
  db.run(
    `INSERT OR REPLACE INTO focus_blocks (id, task_id, title, date, start_time, duration_minutes, completed)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [block.id, block.taskId, block.title, block.date, block.startTime, block.durationMinutes, block.completed ? 1 : 0]
  );
  await persist(db);
  return loadSnapshot();
}

export async function toggleFocusBlockDb(blockId: string, completed: boolean): Promise<WorkspaceSnapshot> {
  const db = await getDb();
  db.run("UPDATE focus_blocks SET completed = ? WHERE id = ?", [completed ? 1 : 0, blockId]);
  await persist(db);
  return loadSnapshot();
}

export async function deleteFocusBlockDb(blockId: string): Promise<WorkspaceSnapshot> {
  const db = await getDb();
  db.run("DELETE FROM focus_blocks WHERE id = ?", [blockId]);
  await persist(db);
  return loadSnapshot();
}

export async function setActiveTimerDb(timer: ActiveTimer | null): Promise<WorkspaceSnapshot> {
  const db = await getDb();
  if (!timer) {
    db.run("DELETE FROM active_timer WHERE id = 1");
  } else {
    db.run(
      `INSERT OR REPLACE INTO active_timer (id, task_id, project_id, started_at, note, focus_mode_minutes)
       VALUES (1, ?, ?, ?, ?, ?)`,
      [timer.taskId, timer.projectId, timer.startedAt, timer.note, timer.focusModeMinutes]
    );
  }
  await persist(db);
  return loadSnapshot();
}

export async function exportSqliteBytes(): Promise<Uint8Array> {
  const db = await getDb();
  return db.export();
}

export async function importSqliteBytes(bytes: Uint8Array): Promise<WorkspaceSnapshot> {
  const SQL = await loadSqlJs();
  const nextDb = new SQL.Database(bytes);
  nextDb.exec("PRAGMA foreign_keys = ON;");
  createSchema(nextDb);
  // Sanity check that tables exist
  queryObjects(nextDb, "SELECT COUNT(*) AS cnt FROM projects");
  if (dbInstance) {
    dbInstance.close();
  }
  dbInstance = nextDb;
  await persist(nextDb);
  return loadSnapshot();
}

export async function resetAllToDemoDb(): Promise<WorkspaceSnapshot> {
  const db = await getDb();
  db.exec(`
    PRAGMA foreign_keys = OFF;
    DELETE FROM active_timer;
    DELETE FROM focus_blocks;
    DELETE FROM time_logs;
    DELETE FROM subtasks;
    DELETE FROM tasks;
    DELETE FROM projects;
    DELETE FROM settings;
    PRAGMA foreign_keys = ON;
  `);
  seedDemoData(db);
  await persist(db);
  return loadSnapshot();
}

export async function clearAllDataDb(): Promise<WorkspaceSnapshot> {
  const db = await getDb();
  db.exec(`
    PRAGMA foreign_keys = OFF;
    DELETE FROM active_timer;
    DELETE FROM focus_blocks;
    DELETE FROM time_logs;
    DELETE FROM subtasks;
    DELETE FROM tasks;
    DELETE FROM projects;
    DELETE FROM settings;
    PRAGMA foreign_keys = ON;
  `);
  db.run(
    `INSERT OR REPLACE INTO settings
      (id, daily_capacity_hours, default_hourly_rate, currency_symbol, auto_move_in_progress, auto_stop_on_done)
     VALUES (1, 6.0, 65.0, '$', 1, 1)`
  );
  await persist(db);
  return loadSnapshot();
}

export function getDbTableCounts(snapshot: WorkspaceSnapshot) {
  const subtasksCount = snapshot.tasks.reduce((acc, t) => acc + t.subtasks.length, 0);
  return {
    projects: snapshot.projects.length,
    tasks: snapshot.tasks.length,
    subtasks: subtasksCount,
    timeLogs: snapshot.timeLogs.length,
    focusBlocks: snapshot.focusBlocks.length,
  };
}
