# TempoFlow — Next.js + Local SQLite Offline PWA

A personal, installable, mobile-first Progressive Web App for freelancers built with **Next.js (App Router, static export)**, **TypeScript**, **Tailwind CSS**, and **local SQLite (`sql.js` WebAssembly persisted to IndexedDB)**.

- **100% offline-first:** Service Worker caches the app shell, icons, and local `/wasm/sql-wasm.wasm` binary (no runtime CDN requests).
- **Zero authentication:** No login screens, no user accounts, no backend server required.
- **Real SQLite database:** Export and import the actual `.sqlite` file anytime from Settings.

## Local SQLite Schema (`tempoflow_local.db`)

All tables run with `PRAGMA foreign_keys = ON` and auto-persist to IndexedDB (`tempoflow_local_sql_v1`):

| Table | Purpose |
| --- | --- |
| `settings` | Daily hour cap, default rate, currency, timer automations |
| `projects` | Client projects, hourly/fixed billing, scope hours |
| `tasks` | Tasks, categories, status, priority, start/due dates, scope-creep flag |
| `subtasks` | Ordered checklist items (`ON DELETE CASCADE` from `tasks`) |
| `time_logs` | Manual & timer logs, billable/billed state |
| `focus_blocks` | Planned daily deep-work time blocks |
| `active_timer` | Single-row persisted live stopwatch or 25m focus session |

## Quick Start

```bash
npm install        # also runs scripts/copy-sql-wasm.mjs to place sql-wasm.wasm in public/wasm/
npm run dev        # local development server at http://localhost:3000
```

## Production Static Build (Offline PWA)

```bash
npm run build      # exports static site into out/
npx serve out      # test installable PWA + offline Service Worker locally
```

You can deploy the generated `out/` folder to any static host (Vercel, Netlify, Cloudflare Pages, or GitHub Pages). Because `sql.js` runs directly in the browser via WebAssembly and persists to IndexedDB, no server database is needed.

## Included Features

- **Today & Time Management:** Daily time budget card, quick actions (`Add Time`, `25m Focus`, `Plan Block`), Bottleneck Radar (`Overdue`, `Waiting`, `Scope Creep`, `Unbilled`), Time Blocks, and Focus Queue.
- **Tasks (`List` | `Board` | `Timeline`):** Swipeable Kanban board (`To do`, `In progress`, `In review`, `Waiting`, `Done`), inline subtask checklists, category pills (`Dev`, `Design`, `SEO`, `Content`, `Strategy`, `Admin`, `Research`), and a 14-day horizontally scrollable Timeline/Gantt view.
- **Manual Time Entry & Automations:** Dual-mode logging (Duration or Start–End), persistent live timer bar, auto-move `To do` → `In progress` on timer start, and auto-stop & save when marking a task `Done`.
- **Backup & Portability:** Binary `.sqlite` export/import, CSV time logs download, JSON backup, invoice summary generator, and demo reset.
