---
name: API codegen timeout
description: Why api-spec codegen appears to fail under a 120s shell timeout but actually succeeds.
---

`pnpm --filter @workspace/api-spec run codegen` runs Orval and then chains a
typecheck, which routinely pushes total runtime past the 120s bash tool ceiling.

**Why:** the command does real work (generate hooks + Zod schemas) and the
follow-on typecheck is slow; the timeout is an environment ceiling, not a codegen
failure.

**How to apply:** after running codegen, do not trust a 124/timeout exit code.
Verify the generated outputs exist (hooks in `@workspace/api-client`, schemas in
`@workspace/api-zod`) and run `pnpm run typecheck:libs` separately to confirm.
