# New-chat continuation prompt — Standard SSC Model Arena / Arena Engineer

Continue acceptance of the Standard SSC Model Arena in ashini-x/parmar-ai. PR #418 is merged at main commit 1269e3bcbc4c9b4ed422a110747900c3ddfbce71. Engineer v2 and the staging-only Auto-Router budget/telemetry change are deployed to isolated Arena Worker v18 at 100%. CI, exact staging target guard, Worker dry-run, E1 migration recovery confirmation and admin login smoke passed. The remaining tasks are repeated representative same-condition Arena comparisons and authenticated Engineer v2 stale-run/report acceptance. Do not claim measured latency or quality improvement until repeated runs support it.

## Required source reading

Read completely before further repository changes:
1. `AGENTS.md`
2. `docs/STANDARD_SSC_MODEL_ARENA_ENGINEER_SPEC.md`
3. `docs/STANDARD_SSC_MODEL_ARENA_STAGING_HANDOFF.md`
4. This continuation prompt.
5. `docs/README.md`

Recheck latest main, PRs, workflows, Cloudflare Worker version, D1 ledger/tables, routes and bindings before acting. Never retrieve, print or expose Cloudflare secret values.

## Current verified checkpoint — 2026-11-22 IST

- Main after PR #409: `b88dbff3d76e7007034a6c653d287d0bfd5227d1`.
- Main after PR #410: `72ffe1c50b2969d319fba8f3b873f9bf8c926dcb`.
- PR #409, PR #410 and PR #412 are merged.
- PR #409 Release validation `44941608109`, M14 compatibility `44941608045`, and Cloudflare preview build `7b79bb2c-d6ce-44cb-830d-a5c0d89835ad` passed.
- PR #410 Release validation `44942662102` and Cloudflare preview build `38c5df3d-6a4d-4102-b0e5-712cc23858ef` passed.
- First Arena deploy attempt failed at D1 migration with code 7403 because the GitHub Actions token lacked access to the D1 query endpoint. No partial migration occurred.
- The exact migration was applied through the connected Cloudflare account to only the dedicated Arena staging D1, then independently verified in the Wrangler migration ledger.
- PR #410 merged with subject `[staging-only] [arena-migration-applied] Deploy Arena Engineer Worker after D1 schema verification`. Recovery marker skipped only the already-applied migration step; exact target guard and dry-run still ran.
- Initial Arena staging deploy: https://github.com/ashini-x/parmar-ai/actions/runs/44942783069.
- PR #412 progress/retry deployment: https://github.com/ashini-x/parmar-ai/actions/runs/44955722690 (success).
- Main Release validation after PR #412: https://github.com/ashini-x/parmar-ai/actions/runs/44955722706 (success).
- Live Arena Worker: `parmar-ai-arena-staging`, version 16, ID `99c6e756-25f9-4a81-8799-3a59c218a52b`, 100% traffic.
- Admin login smoke passed: HTTP 200 with expected login page content.
- Live runtime config: `ENVIRONMENT=staging`, `APP_VERSION=arena-staging-1`, `ARENA_ENGINEER_MODEL=gemini-3.8-flash`, `ARENA_ENGINEER_TIMEOUT_MS=90000`, `ARENA_ENGINEER_MAX_OUTPUT_TOKENS=8192`, `GEMINI_LOCATION=global`, `GEMINI_MODEL=gemini-3.8-flash`.
- Live D1: `parmar-ai-arena-staging`, ID `30df9bf6-e852-4f15-8fd7-43bd96cb1cdf`; ledger records `0001_arena_engineer.sql`; tables `arena_runs` and `arena_engineer_reports` are present.
- Runtime secret binding names were present in earlier settings reads, but no values were retrieved. No secret values were exposed.
- The GitHub Actions Cloudflare token needs D1 Read/Write (D1 Edit) for future normal migration applies. The recovery marker is only for an already-applied and independently verified migration; do not reuse it for future migrations without that verification.

## Merged UX correction — PR #412

The owner reported that clicking Engineer appeared unresponsive. The current call is synchronous in the same browser tab; it is not a detached background job. PR #412 adds a prominent in-panel spinner and live progress text, tells the owner to keep the tab open, provides saved-run refresh for a reopened `running` state, and shows the failure reason with a retry action. It also adds a UI regression test and updates the staging-only validation allowlist. PR CI, merge, Arena staging deployment and login smoke have passed. The fix is deployed in Worker v16.

## Merged implementation

- Saved benchmark runs before returning an opaque run ID.
- Blind judge accepts only the saved run ID, reloads canonical D1 evidence, preserves randomized anonymous A/B, judge model/thinking, rubric and tie rule, and persists the full scorecard.
- Engineer reads only saved D1 evidence, rechecks eligibility on the backend, uses a separate on-demand Gemini request, validates structured diagnosis, and saves the full report plus coding-agent prompt.
- Engineer is advisory and read-only; it cannot inspect/edit the repository, create PRs or deploy.
- Saved history, report reopening, responsive report UI, prompt copy and delete are deployed.
- Tests cover canonical persistence, forged browser judge data ignored, tie/win/loss/availability eligibility, D1 write failures, auth/CSRF and staging-only boundary.

## Production boundary

No production Worker deployment, production D1 migration, production secrets/Queues/DOs, Telegram/student-facing behavior, production prompts or quotas were changed. PR #409 and PR #410 used the `[staging-only]` prefix. The production deployment jobs were excluded.

## Next task — repeated benchmark comparison and authenticated Engineer v2 acceptance

1. PR #415 Engineer v2, PR #412 progress/retry UX and PR #418 bounded staging Auto-Router/telemetry are merged and deployed in Worker v18. PR #418 validation/deployment and main Release validation passed; production deployment jobs were skipped.
2. Use the approved authenticated owner/admin session at `https://parmar-ai-arena-staging.thenewtongs.workers.dev/admin/login`. The live Worker v18 ID is `9faabc81-f914-4294-aac1-9507c296199e` at 100% traffic.
3. Verify the Model Arena UI loads and mobile layout is usable. Confirm the Engineer panel and progress-state styling are responsive.
4. First open saved run `34cd4b8d-648d-4990-93db-558023f123c9`. It is an eligible blind Vertex win (99–88), and its v1 Engineer report `21924655-79fc-4517-ac7d-78623ffcd20f` remains marked running from before the recovery threshold. The v18 UI should show **Retry stale Engineer request** plus **Refresh saved run**. Click stale retry once.
5. Verify the old v1 running report becomes `engineer_stale_recovered`, a new v2 report row completes, the structured diagnosis/roadmap and full server-built coding-agent prompt are persisted, the report reopens after refresh and Copy complete prompt works.
6. Generate a fresh Vertex/FreeModel comparison, then run the blind judge and verify the saved scorecard and provider-side remapping.
7. Verify Engineer is disabled for unjudged, failed, tied, FreeModel-winning or unsaved results; confirm it is enabled only for the eligible saved Vertex win (or valid Vertex/FreeModel-availability-failure case).
8. Click Engineer once on a fresh eligible run and verify the progress state, no-double-submit behavior, completion/error feedback and v2 report.
9. Reload, reopen the saved report, copy the prompt, then delete the run and confirm its report is gone.
10. Record real run/report IDs, prompt version, result status and any error. Login-page smoke is not authenticated feature acceptance.
10. If no secure tool can use an already-authenticated owner browser session without exposing passwords/session secrets, leave this stage explicitly pending rather than retrieving secret values or weakening authentication.

The owner already authorized implementation, tests, PRs, merges and staging-only deployment. Do not repeat those completed tasks or ask the owner to run routine workflows. The current remaining gate is the real authenticated Arena → Judge → Engineer acceptance. PR #415's v2 fix and PR #412's progress/retry UI are deployed in Worker v17.

## Historical checkpoint — PR #415 merged, v2 deployment recovery pending at that time

- Main merge commit: `bc25eab53568763ad12e8fe6003ea82b4d775c38` (`[staging-only] Improve Arena Engineer output and stale recovery`).
- PR #415 Release validation `44957681009` passed TypeScript, full Vitest, Node tests and four Worker dry-runs; Cloudflare preview build `a47b4260-1a1f-4a33-b42c-21e11ece6b46` passed. Production deploy jobs were skipped.
- First post-merge Arena deploy `44957815295` failed only at Wrangler D1 migration with API code `7403`; target guard and staging Worker dry-run passed, upload/login smoke were skipped. The E1 schema remains already applied and verified in `d1_migrations`.
- Create/merge the prepared docs/workflow-marker PR with squash subject beginning `[staging-only] [arena-migration-applied]` to trigger the path-filtered Arena workflow. It must skip only the exact already-applied E1 migration, then pass target validation, dry-run, recovery confirmation, Worker upload and login smoke. Do not use the marker to skip any future migration until separately applied and ledger-verified.
- After deploy, recheck Worker version/100% traffic/settings and dedicated D1 ledger/table names.
- Engineer v2 now returns a concise diagnosis/roadmap from Gemini and builds the full coding-agent prompt on the server from canonical D1 evidence. It records safe output-failure categories and failed-call telemetry. Stale eligible claims older than 15 minutes can be atomically reclaimed; abandoned reports are marked `engineer_stale_recovered`.
- Pre-v2 live D1 metadata: five judged runs (two eligible Vertex wins, two ties ineligible, one availability-only FreeModel/Right win ineligible); two Engineer attempts, one old output-validation failure (~56.7 sec) and one stale running; no completed report existed. Raw Gemini output was not stored or read.
- Do not claim v2 success until a new completed report row is persisted and reopened through the authenticated UI. Owner-authenticated end-to-end acceptance remains separate.


## Latest checkpoint — PR #416 merged and Engineer v2 deployed (2026-11-22)

- Latest main: `aecfb57007c77b6c08eae4bba38b3e92964a19e1`.
- PR #416 Release validation `44958173519` passed. Arena staging deployment `44959792484` passed.
- Live Worker v17 ID: `d76d6ceb-db9c-4b6e-92e3-b0aa8c794038`, 100% traffic. Login HTTP smoke passed.
- The deployment's ordinary D1 migration step was skipped only through `[arena-migration-applied]`; the E1 migration row `0001_arena_engineer.sql` was already independently ledger-verified. D1 remains 36 tables and its Arena tables are present.
- Engineer v2 uses the concise Gemini diagnosis/roadmap output contract, server-generated complete coding-agent prompt, specific output failure categories, persisted safe failure telemetry and atomic 15-minute stale-claim recovery.
- Existing acceptance target: run `34cd4b8d-648d-4990-93db-558023f123c9`, eligible blind Vertex win 99–88; stale v1 report `21924655-79fc-4517-ac7d-78623ffcd20f`. Use the v18 **Retry stale Engineer request** control once. Verify a new completed v2 report and reopen/copy/delete behavior.
- Current D1 metadata still shows 5 runs and 2 v1 reports; no v2 report success is verified yet.
- No owner-authenticated browser is attached to this assistant session. Never retrieve passwords/cookies or weaken auth to simulate acceptance.
 

## Historical implementation checkpoint — bounded staging Auto-Router (pre-merge; superseded by the v18 checkpoint below)

- Branch: feat/arena-aut-router-budget-telemetry; base main: 00e2b2bfa97336bba3950345bb98ea766c7a2a3d.
- Source change: staging Arena Auto mode receives a 15,000 ms cumulative wall-clock budget starting before catalogue lookup. Each candidate attempt is capped at 8,000 ms or the remaining budget, whichever is lower. Production Auto mode and all pinned-model calls ignore these options and retain the existing 15,000 ms per-model timeout.
- Per-attempt FreeModel telemetry records model ID, result, duration, effective timeout, safe error code and status. Vertex Arena telemetry records authentication and request/response validation time by attempt; router time remains null for Vertex.
- Shared production prompt builder, system instruction, AnswerPacket schema/sanitizer, blind judge and D1 contract remain unchanged. Study-plan prompt/metadata changes are deliberately deferred because they would change production student behavior and the single run is not a sufficient quality sample.
- At this pre-merge checkpoint, PR #418 was open at initial head 5189a14b4084d98fc88111df9928e5a602224de3. Release validation 44965637628 and M14 compatibility 44965637634 passed. The PR has since merged and deployed as recorded in the current v18 checkpoint below.
- Authenticated Engineer v2 acceptance for stale run 34cd4b8d-648d-4990-93db-558023f123c9 remains a separate open gate; this implementation does not substitute for that acceptance.


## Historical PR #418 validation checkpoint — pre-merge (2026-11-22)

- PR #418: https://github.com/ashini-x/parmar-ai/pull/418, open and mergeable at head `5189a14b4084d98fc88111df9928e5a602224de3` when checked.
- Release validation `44965637628`: passed `npm run check`, full Vitest, Node tests and four Worker dry-runs. Production classifier passed; production deploy was excluded.
- M14 staging operator `44965637634`: passed typecheck, targeted tests, versioned settings verification and dry-run.
- No merge or staging deployment was completed at this checkpoint. Do not call v18 deployed until the isolated Arena deployment run succeeds and Cloudflare shows the new version at 100%.
- Repeated benchmarks remain necessary; configured timeout budget is not measured speedup. Authenticated v2 Engineer stale-run/report acceptance remains open independently.


## PR #418 merge and staging deployment checkpoint (2026-11-22)

- Main merge: `1269e3bcbc4c9b4ed422a110747900c3ddfbce71`.
- PR validation: Release `44965842953` and M14 `44965842963` passed.
- Main Release validation: `44965979217` passed; production deployment jobs were skipped.
- Arena staging deployment: `44965979224` passed exact target guard, Worker dry-run, already-applied E1 migration recovery confirmation, Worker deploy and admin login HTTP smoke.
- Live Arena Worker v18 ID: `9faabc81-f914-4294-aac1-9507c296199e`, deployment `c7898d86-470d-47f5-9d3a-afffec36e684`, 100% traffic. Dedicated D1 remains `30df9bf6-e852-4f15-8fd7-43bd96cb1cdf`, 36 tables, migration ledger unchanged.
- Auto mode on the Arena staging path has a 15,000 ms total budget including catalogue lookup and per-attempt timeout <=8,000 ms. Pinned requests and non-staging calls retain 15,000 ms per model. Production prompt and AnswerPacket contract are unchanged.
- Next: run a representative repeated benchmark matrix under matched prompt/profile/candidate/judge settings, record actual per-attempt and Vertex authentication/inference latency metrics, and compare quality/cost without overclaiming. Separately complete authenticated saved stale-run retry and new v2 report completion/reopen/copy/delete. No owner-authenticated browser is attached to this chat; never retrieve credentials/cookies or weaken authentication. Leave those gates pending until authenticated evidence is supplied.
