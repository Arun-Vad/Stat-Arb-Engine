---
name: Full typecheck timeout
description: Root typecheck can time out on the runner; how to verify types reliably.
---

`pnpm run typecheck` (build libs, then typecheck every leaf package) can exceed the
120s shell ceiling on this runner, especially when multiple workflows are rebuilding
concurrently.

**Why:** it is a full cold-cache pass across all packages plus a Vite/React app;
the timeout is a resource/environment limit, not a type error.

**How to apply:** verify the package you changed with
`pnpm --filter @workspace/<pkg> run typecheck`. Treat a green per-package check as
authoritative over a timed-out root run.
