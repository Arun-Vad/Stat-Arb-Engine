# Options Stat-Arb Engine

A real-time automated options statistical-arbitrage trading system: a live strategy engine that ingests an options market feed, detects mispricings (put-call parity violations and implied-vs-realized volatility mean reversion), auto-executes trades in paper-trading mode, and surfaces signals, positions, and P&L on a live trading dashboard.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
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

- API contract (source of truth): `lib/api-spec/openapi.yaml` — regenerate hooks/schemas with codegen after edits
- Trading engine core: `artifacts/api-server/src/engine/tradingEngine.ts` (singleton, in-memory state + tick loop)
- Black-Scholes pricing & greeks: `artifacts/api-server/src/engine/blackScholes.ts`
- API routes: `artifacts/api-server/src/routes/trading.ts`
- Frontend dashboard: `artifacts/stat-arb/src/` (single-page React + Vite, polls API on ~1.5s interval)

## Architecture decisions

- The engine state is held entirely in-memory in a single `TradingEngine` instance inside the API-server process. A `setInterval` tick loop (default 1500ms) drives the market simulator, strategy, execution, and mark-to-market. No database — state is ephemeral by design for a live simulation.
- Execution runs in `paper` mode (simulated fills against a live-updating Black-Scholes market feed). A `live` execution mode exists in the config enum but is intentionally NOT wired to any real broker; doing so requires a broker options API, the user's own funded account + credentials, and explicit user approval.
- The market feed is a GBM underlying + Black-Scholes option chain with a volatility smile. Parity signals come from transient per-strike "dislocations" that decay over ticks (so positions mean-revert and realize P&L); vol mean-reversion signals come from a mean-reverting implied-vol process tracked by z-score.
- Two strategies: put-call parity arbitrage and implied-vs-realized volatility mean reversion, selectable via `config.strategy` (`parity` | `vol_meanrev` | `both`).

## Product

A real-time options statistical-arbitrage trading cockpit. Users start/stop/reset an automated strategy engine, tune its parameters (z-score thresholds, parity edge, sizing, max concurrent positions, starting capital, tick interval, execution mode), and watch it trade live: equity curve, underlying + volatility charts, a live option chain with mispricing highlights, a signals feed, a trades blotter, and an open-positions table with mark-to-market P&L.

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

_Populate as you build — sharp edges, "always run X before Y" rules._

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
