# New-chat continuation prompt — Standard SSC Model Arena / Arena Engineer

Continue implementation and acceptance in `ashini-x/parmar-ai`. The approved Arena Engineer design is complete; E1–E5 implementation is in PR #409 and CI is green. The remaining immediate sequence is ready/merge with the staging-only release marker, verify the automatic isolated Arena staging migration/deployment, and complete authenticated acceptance as far as the available secure access permits.

## Required source reading

Read these files completely before making further changes:
1. `AGENTS.md`
2. `docs/STANDARD_SSC_MODEL_ARENA_ENGINEER_SPEC.md` — authoritative requirements.
3. `docs/STANDARD_SSC_MODEL_ARENA_STAGING_HANDOFF.md` — exact current state and qualifications.
4. This continuation prompt.
5. `docs/README.md`.

Recheck latest main, PR state, branch head, workflow runs, changed paths, release-scope allowlist and live Cloudflare Worker/D1. Do not trust the historical version snapshot without rechecking. Never retrieve, print or expose Cloudflare secret values.

## Current checkpoint — 2026-11-22 IST

- Main E0 baseline: `12ed70ddbfd69837b2d3de9b13e43f11786cd181` (PR #408 merged).
- Implementation branch: `feat/arena-engineer-e0-e6`.
- Current pre-handoff branch head: `aa540cb72864b676b5177c99fdbeb8d79a2a1de0`.
- PR #409: https://github.com/ashini-x/parmar-ai/pull/409 — open, mergeable, currently awaiting ready/merge.
- Release validation: run `44940307726` passed.
- M14 staging compatibility: run `44940307789` passed.
- Cloudflare preview build: `9bdc996d-beca-4481-8a27-b9c04118349c` passed.
- Checks include TypeScript, complete Vitest suite, Node tests, private BRVIN bundle dry-run, production Worker dry-run, Arena Core Worker dry-run, BRɅIN web Worker dry-run, and M14/M15 regression test suite.
- Production deploy jobs were skipped on the PR event.
- Live E0 staging snapshot (must recheck before relying on it): Worker `parmar-ai-arena-staging`, version 14 at 100%; dedicated D1 `parmar-ai-arena-staging`, ID `30df9bf6-e852-4f15-8fd7-43bd96cb1cdf`, with 33 pre-existing tables and no Arena tables. Cloudflare read-back at E0 reported `previews_enabled=true`.
- Runtime secret names were present at E0, including ADMIN_DASHBOARD_PASSWORD, ADMIN_SESSION_SECRET, GCP_CLIENT_EMAIL, GCP_PRIVATE_KEY, GCP_PRIVATE_KEY_ID and FREEMODEL_API_KEY. Values were not read.
- Engineer uses a separate configuration and invocation. Until a distinct stronger Gemini model is verified for the staging Vertex project/location, it defaults to `gemini-3.8-flash` like the existing judge. Do not claim it uses another model.

## E1–E5 implementation present in PR #409

- Dedicated Arena-only D1 migration: `migrations/arena-staging/0001_arena_engineer.sql`, creating `arena_runs` and `arena_engineer_reports`.
- Staging Wrangler config binds only D1 `30df9bf6-e852-4f15-8fd7-43bd96cb1cdf` and sets `migrations_dir: migrations/arena-staging`.
- Deployment workflow validates exact Worker name, `ENVIRONMENT=staging`, D1 name/ID and migration path before applying the remote migration; it dry-runs, migrates, deploys only the Arena Worker and smoke-tests login.
- Run generation stores both candidate outcomes before returning an opaque run ID. Failed D1 writes do not return a canonical browser-only run.
- Blind judge accepts only `runId`, reloads question/context/AnswerPackets from D1, retains randomized A/B, Gemini 3.8 Flash/HIGH, 8,192 output tokens, the 30/20/15/15/10/10 rubric and 4-point tie rule, then persists the scorecard before returning saved state.
- Engineer eligibility is calculated server-side from persisted provider mapping/scores. Vertex/Left must win by more than 4 points, or Vertex must have a valid AnswerPacket while FreeModel/Right has a saved generation failure and judge mode is availability-only.
- Separate on-demand Gemini Engineer accepts only a saved run ID, reloads canonical D1 evidence, treats all benchmark text as untrusted, returns validated structured diagnosis plus a complete coding-agent prompt, and saves both before success.
- Report/history/detail/delete APIs, 90-day bounded retention, responsive report UI and copyable/reopenable prompts are implemented.
- Tests cover canonical run/judge persistence flow, forged browser fields ignored by judging, blind mapping, eligibility win/loss/tie/availability cases, production-environment DB refusal, D1 run-write failure, D1 scorecard-write failure, admin auth, CSRF and staging-only route guards.
- Engineer is advisory-only. It never reads the repository through GitHub, runs commands, edits code, creates PRs or deploys.

## Production safety — mandatory

PR #409 changes shared Worker source files but only adds staging-guarded Arena routes and strips the Arena UI/HTML/CSS/JS from non-staging admin dashboard responses. No production D1, secrets, queues, Durable Objects, prompt, Telegram/student behavior or production route configuration is changed.

The release workflow has a reviewed `[staging-only]` path allowlist that covers every path in PR #409. The GitHub compare check reported zero unexpected paths. **Squash merge must use a commit subject beginning exactly with `[staging-only] `**. This prefix is critical: the production scope classifier re-enables normal production deployment if the prefix is absent or any unallowlisted file is included.

The merge must therefore use a custom squash commit title similar to:
`[staging-only] Implement persisted Standard SSC Model Arena Engineer`

Do not merge with an ordinary commit title. The main-branch Arena workflow will independently trigger from the Arena file paths and may deploy only `parmar-ai-arena-staging`.

## Next execution — do autonomously

1. Re-fetch PR #409 and verify the head is still `aa540cb72864b676b5177c99fdbeb8d79a2a1de0`, mergeable and all required checks remain green.
2. Mark PR #409 ready for review.
3. Squash-merge using the exact `[staging-only] ` commit title prefix shown above. Use expected head SHA to avoid merging a moved branch.
4. Inspect the new main commit and compare its changed paths with the release-policy allowlist.
5. Monitor the main-branch Release validation and Arena staging deployment runs. Confirm production-scope classifier output is false and both production Worker deployment jobs are skipped.
6. Confirm the Arena workflow validates the dedicated staging D1 target, successfully applies migration `0001_arena_engineer.sql`, deploys only `parmar-ai-arena-staging`, and passes login-page smoke.
7. Re-read Cloudflare live Worker version/traffic/settings and D1 tables. Verify exactly the two Arena tables exist and the dedicated D1 binding remains unchanged. Confirm no production resources changed.
8. Complete authenticated acceptance: generation → saved run → blind judge → saved scorecard → eligibility → Engineer → saved diagnosis/prompt → reload/reopen → copy prompt → delete. Do not bypass admin auth or retrieve secret values. A login-page smoke is not an authenticated feature acceptance.
9. If approved authenticated session access cannot be used securely with the available tools, state exactly which acceptance stage remains blocked; do not fake a model call or infer success from secret names.
10. Update the spec, handoff, continuation prompt and README after merge/deployment/acceptance with the exact merge SHA, workflow IDs, Worker version, D1 schema and remaining gaps.

## Acceptance policy

Do not mark E6 complete on merge alone. Report these independently:
- CI and preview build.
- Main merge and exact `[staging-only]` commit subject.
- Production scope decision and skipped production deployment jobs.
- Arena D1 migration result.
- Arena staging deployment and login smoke.
- Live Worker/D1 verification.
- Authenticated real generation, judge and Engineer/report acceptance.

The owner authorized autonomous implementation, testing, PR creation, merging and staging-only deployment. Do not ask the owner to run routine GitHub workflows. Do not make any production deployment or production resource changes.
