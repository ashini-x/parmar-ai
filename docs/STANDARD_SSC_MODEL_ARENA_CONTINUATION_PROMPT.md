# New-chat continuation prompt — Standard SSC Model Arena + Arena Engineer

Continue the implementation and acceptance of Arena Engineer in `ashini-x/parmar-ai`. This is no longer a design-only task: the E0 baseline has been revalidated and an implementation branch contains the E1–E5 code. Continue from the real current GitHub/Cloudflare state; do not repeat completed work or rely on historical deployment numbers.

## Mandatory source-of-truth reading

Read in full before editing:
1. `AGENTS.md`
2. `docs/STANDARD_SSC_MODEL_ARENA_ENGINEER_SPEC.md` (authoritative requirements)
3. `docs/STANDARD_SSC_MODEL_ARENA_STAGING_HANDOFF.md` (current state/credentials qualification)
4. `docs/STANDARD_SSC_MODEL_ARENA_CONTINUATION_PROMPT.md` (this file)
5. `docs/README.md`

Reinspect the latest main, PRs, branch head, CI/workflows, Arena source/tests and live Cloudflare staging Worker/D1. Verify all version/commit IDs again. Never retrieve Cloudflare secret values.

## Latest verified implementation checkpoint — 2026-11-22 IST

- E0 main SHA: `12ed70ddbfd69837b2d3de9b13e43f11786cd181`, with PR #408 merged.
- Implementation branch: `feat/arena-engineer-e0-e6`.
- Branch code/test checkpoint before this documentation update: `6b4d830d9ef53beedf837f3a203b4a0ecb979591`.
- PR creation/CI/merge/staging deployment have not yet been completed at this checkpoint.
- Live Worker before the branch deployment: `parmar-ai-arena-staging`, version 14, 100% traffic.
- Dedicated D1: `parmar-ai-arena-staging`, ID `30df9bf6-e852-4f15-8fd7-43bd96cb1cdf`; 33 existing tables and no Arena tables at E0.
- Live workers.dev enabled; live `previews_enabled=true` (older handoff had a stale false value).
- Six runtime secret binding names present; no values read: ADMIN_DASHBOARD_PASSWORD, ADMIN_SESSION_SECRET, GCP_CLIENT_EMAIL, GCP_PRIVATE_KEY, GCP_PRIVATE_KEY_ID, FREEMODEL_API_KEY.
- Engineer model defaults to `gemini-3.8-flash` through the new separate `ARENA_ENGINEER_MODEL` setting. It has its own prompt/invocation/output budget/timeout but is not a different Gemini model until a supported alternative is verified.

## Implementation already on the branch

- Staging-only D1 migration at `migrations/arena-staging/0001_arena_engineer.sql`; staging Wrangler DB binding points to that migrations directory.
- Deployment guard checks exact Worker name, staging environment, D1 name and ID, and migration path before running the remote migration.
- Persisted run records with bounded question/history/provider outputs, random opaque IDs and 90-day expiry.
- Run creation saves candidate outcomes before returning a run ID; save failures fail closed.
- Judge now accepts only `runId`, reloads candidate packets/question/context from D1, keeps the current blind A/B randomization, rubric, Gemini 3.8 Flash/HIGH, 8,192 output budget and tie rule, and persists the result.
- Server-derived eligibility permits Engineer only for a saved Vertex/Left win with higher saved weighted score, or saved availability-only result where Vertex succeeds and FreeModel fails.
- Separate on-demand Engineer backend: D1-only input, prompt-injection safeguards, schema validation, telemetry, safe error states, persistent diagnosis and full coding-agent prompt.
- History/detail/delete APIs and responsive saved-history/report UI with copyable prompt.
- Initial tests for saved generation, forged browser input exclusion, judge behavior, eligibility cases, staging-only DB guard and auth/CSRF.
- Engineer does not read GitHub files or access GitHub APIs, cannot edit files, run commands, create branches/commits/PRs or deploy. The coding-agent prompt requires a separate repository-aware coding agent to inspect the actual source.

These facts are branch-level implementation, not deployed acceptance.

## Critical production/staging boundary

Never change:
- Production Telegram or student-facing request/answer behavior.
- Production D1, secrets, Queues, Durable Objects, routes, bindings, quotas, prompts or deployments.
- The blind judge prompt, A/B randomization, rubric weights or tie rule as part of Engineer.
- Admin authentication or CSRF checks to make acceptance easier.

All new persistence must remain on staging D1 ID `30df9bf6-e852-4f15-8fd7-43bd96cb1cdf`. The staging config must never add production D1, queues, Durable Objects or production service bindings. The deployment workflow runs only for explicit Arena paths on main and must migrate/deploy only `parmar-ai-arena-staging`.

## Remaining execution — continue autonomously

1. Verify latest branch head/source and search for all test callers affected by the new D1 requirement.
2. Run the implementation PR validation; fix TypeScript, Vitest, Node, formatting and Worker dry-run failures.
3. Review the PR diff for production scope and data-boundary issues. Add/fix tests for persistence failure, duplicate/concurrent judging/Engineer claims, corrupted/oversized records, failed Gemini Engineer output/auth/timeout/report persistence and cascade deletion where practical.
4. Create/maintain the PR; merge only after all required checks pass.
5. Confirm the merge triggers only the Arena staging workflow. Verify target guard, migration application, config dry-run, staging deployment and login smoke. Check live Cloudflare Worker version/traffic and D1 schema afterward.
6. Confirm there are exactly the intended Arena tables and no production resource changes.
7. Complete authenticated staging acceptance for generation → saved run → blind judge → saved scorecard → eligibility → Engineer → saved report/prompt → reload/reopen → copy prompt → delete. Do not expose or retrieve secret values or weaken auth.
8. Distinguish login-page smoke from authenticated feature acceptance. If the only available credentials are protected Cloudflare secrets that cannot be used through the approved secure execution path, leave authenticated acceptance explicitly pending rather than fabricating it.
9. Update this spec, staging handoff, continuation prompt and README after every material update with exact branch/PR/merge/CI/deploy/live evidence.

## Acceptance conditions

- Run response includes an opaque saved ID and cannot expose unsaved candidate results as canonical.
- Blind judge consumes D1 canonical evidence, not browser-supplied packet/question/scores; blind identity and score policy remain unchanged.
- Engineer disabled for unjudged, failed, unsaved, tie, FreeModel win, malformed or missing evidence; enabled only for eligible saved Vertex win or saved FreeModel availability failure with usable Vertex output.
- Engineer accepts only a saved run ID and always loads canonical record in D1.
- Engineer report and coding-agent prompt are stored before success; retries/repeated requests do not generate uncontrolled duplicate reports.
- Prompt injection in candidate text is treated as untrusted evidence.
- All history/delete/report paths are admin-only, same-origin for mutations and staging-only.
- Mobile layout is usable; copy prompt works or presents safe manual fallback.
- CI green; staging-only migration/deployment verified; no production changes.
- Report content differentiates observed facts and hypotheses and never invents performance metrics.

## Working instructions

The owner has authorized autonomous repository implementation, test, PR creation, merge and staging-only deployment. Do not ask the owner to run routine GitHub workflows or provide already-present context. Do not provide terminal instructions. Keep the PR scoped and reversible. Use GitHub and Cloudflare connected tools for app operations; no production change is authorized.

First inspect the current branch and continue with tests/PR.