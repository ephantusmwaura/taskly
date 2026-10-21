# DevFlow

A personal developer task tracker for organizing projects, tracking task status and priority, and reviewing work from a responsive dashboard.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm --filter @workspace/devflow run typecheck` — typecheck the DevFlow frontend
- `pnpm --filter @workspace/devflow run test` — run task-logic unit tests
- `PORT=20922 BASE_PATH=/ pnpm --filter @workspace/devflow run build` — build DevFlow for production
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/devflow/src/App.tsx` — dashboard, task/project UI, and workspace interactions
- `artifacts/devflow/src/lib/tasks.js` — task creation, status changes, filtering, sample data, and computed dashboard metrics
- `artifacts/devflow/src/components/dashboard/MetricCard.tsx` and `artifacts/devflow/src/components/tasks/TaskRow.tsx` — reusable dashboard and task-list components
- `artifacts/devflow/src/lib/storage.ts` — localStorage persistence for workspace data and theme
- `artifacts/devflow/src/index.css` — light/dark theme tokens and responsive styling
- `artifacts/devflow/src/lib/tasks.test.mjs` — task logic tests
- `artifacts/devflow/.replit-artifact/artifact.toml` — managed web workflow and preview routing

## Architecture decisions

- Workspace state is stored in browser localStorage; no account, server API, external service, or database is required for this personal tracker.
- Dashboard numbers are derived from task and project records rather than stored separately.
- Task rules and persistence are kept in small modules separate from the React dashboard.

## Product

DevFlow supports project-grouped task creation, editing, completion, deletion, priority/status management, search, filtering, sorting, theme selection, and sample-data reset/removal. The daily completed-task history view is intentionally deferred to a later stage.

## User preferences

- Minimal Apple-inspired design, responsive on iPhone and desktop, with both dark and light themes.

## Gotchas

- The Vite config requires both `PORT` and `BASE_PATH` for direct build commands; the managed workflow supplies them automatically.
- localStorage data is specific to the current browser and device.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
