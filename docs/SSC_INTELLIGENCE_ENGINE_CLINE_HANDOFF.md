# Cline implementation handoff — SIE FreeModel Autopilot and production replacement

**Canonical specification:** [SSC_INTELLIGENCE_ENGINE_AUTOPILOT_SPEC.md](SSC_INTELLIGENCE_ENGINE_AUTOPILOT_SPEC.md)  
**ChatGPT discussion partner prompt:** [SSC_INTELLIGENCE_ENGINE_CONTINUATION_PROMPT.md](SSC_INTELLIGENCE_ENGINE_CONTINUATION_PROMPT.md)  
**Repository:** https://github.com/ashini-x/parmar-ai  
The paused Arena foundation is deployed. Durable S1 dispatch and persisted attempt outcomes are next; keep Cron empty and inference disabled. See the [deployment and D1 receipt](CONTINUATION.md).

> **Final product objective:** replace Gemini/Vertex AI completely as the production student answer-generation provider. After production cutover, student requests must use only qualified FreeModel candidates. **Do not implement or retain Gemini as a production fallback.** Gemini 3.8 Flash HIGH is used as a benchmark reference in isolated staging only.

## 1. Your role and already-configured Cline environment

You are the implementation owner/coding agent for SIE in this repository. Take over the codebase task end-to-end within the staging-first and production approval boundaries below. Do not build a parallel lab: transform the existing Standard SSC Model Arena into SIE Autopilot and reuse its persistence, blind judge, Engineer and admin surface where appropriate.

**Cline is already configured by the owner to use FreeModel API 6.2 Astra with Medium effort in BOTH Plan Mode and Act Mode.** Treat these settings as confirmed and fixed. Use the existing selections; do not ask the owner to configure them again, do not spend time checking the account catalogue for the Cline coding model, and do not change or silently substitute the configured model or effort. There is no Cline model-setup task in this handoff.

This Cline coding model is separate from ParmarthAI's student-serving model registry. Do not treat Astra as a student-serving candidate merely because Cline uses it. Student-serving candidates must still be discovered and qualified through the SIE process below.

Keep Cline's configured API key private. Never print, echo, commit or expose it in logs/screenshots/docs. Do not inspect or request the key value.

## 2. Required reading — do not skip

Read fully before editing:
1. AGENTS.md and every nested AGENTS.md applicable to changed directories.
2. docs/SSC_INTELLIGENCE_ENGINE_AUTOPILOT_SPEC.md.
3. This file, docs/SSC_INTELLIGENCE_ENGINE_CLINE_HANDOFF.md.
4. docs/SSC_INTELLIGENCE_ENGINE_CONTINUATION_PROMPT.md (ChatGPT review handoff).
5. docs/SSC_INTELLIGENCE_ENGINE_PLAN_AUDIT.md as historical/read-only context only.
6. docs/STANDARD_SSC_MODEL_ARENA_ENGINEER_SPEC.md.
7. docs/STANDARD_SSC_MODEL_ARENA_STAGING_HANDOFF.md.
8. docs/STANDARD_SSC_MODEL_ARENA_CONTINUATION_PROMPT.md.
9. docs/AI_PIPELINE.md and docs/TELEGRAM_BOT_ARCHITECTURE.md.
10. Relevant TEST_PLAN.md, OPERATIONS_RUNBOOK.md, SECURITY_MODEL.md, migrations, test files, GitHub workflows and source modules.

Inspect actual current code; likely paths include:
- wrangler.jsonc and wrangler.arena-staging.jsonc
- src/index.ts and the Queue consumer
- src/core/job-store.ts and JobDedupe
- src/config/env.ts
- src/ai/freemodel.ts and src/ai/gemini.ts
- src/ai/arena.ts, src/ai/arena-persistence.ts, src/ai/arena-history.ts, src/ai/arena-engineer.ts
- src/admin/dashboard.ts
- prompts/README.md and controlled fixtures
- migrations/arena-staging/
- .github/workflows/
- existing test files.

Verify current main, open PRs/issues, branch divergence, exact staging Worker version/route/environment, staging D1 name/ID/migration ledger, production Worker configuration, existing cron triggers, current FreeModel account catalogue and capability docs. Verify secret names/existence only; never read or print secret values. Do not assume any document's dated deployment status is still live.

The branch feat/photo-doubt-support was found 960 commits behind main with no unique commits at the last comparison. Do not merge it. Re-verify before relying on this fact.

## 3. Non-negotiable product and architecture rules

1. **Staging first.** All first implementation, Cron, Workflow, KV, D1 schema, registry, benchmarks, routing simulation and Arena UI work stays on the isolated Arena staging Worker and dedicated staging resources.
2. **Production target is FreeModel-only.** After owner-authorized cutover, there is no Gemini/Vertex student answer generation and no Gemini fallback for text, photos or Fatman questions.
3. **No unqualified fallback.** Runtime model failover may use another fully qualified/healthy FreeModel model only. If all candidates/gateway fail, use bounded Queue recovery, then a controlled student-safe failure state. Do not show raw provider errors.
4. **Gemini is benchmark-only.** Keep Gemini 3.8 Flash HIGH as the staging comparison baseline. Never count Gemini-generated fallback content as a FreeModel win.
5. **4/4 smoke is not full qualification.** A 4/4 four-question smoke pass advances a candidate into full qualification only. Production requires full zero-margin parity across Quant, GS, English and Reasoning, plus applicable image, schema, reliability and latency acceptance.
6. **Text/vision are independent.** Do not route an image to a candidate that has not passed the relevant vision checks and full image qualification.
7. **Quality first.** Only fully qualified models can be serving. Rank by quality first, then latency/reliability/cost. Vendor diversity is a tiebreaker, not an exemption from quality.
8. **Do not hardcode candidate model IDs.** Discover the real authenticated account catalogue. Model names mentioned in old plans are examples/watchlist only, not proof of entitlement.
9. **Preserve existing student product scope.** Benchmark all four SSC CGL Tier-2 subjects as required but do not expand the live student's current supported subjects without separate owner approval.
10. **Silent Authority must preserve trust boundaries.** Do not expose internal retrieval narration. Keep verified application-added Fatman/BRVIN citations and source provenance where current modes require them. Never bypass project/source access controls.
11. **Preserve the per-chat Durable Object and Queue invariants exactly.** Admission, quotas, dedupe, order, claim, active lease, leaseVersion fencing, packet persistence and delivery must remain intact.
12. **No bulk staging data in production.** Do not write SIE run/evidence tables or execute tournaments against production D1/Queue/DO.
13. **No production runtime/config/secrets/traffic/deployment changes during staging phases.** Begin in Act Mode. Ordinary implementation, CI, merges and isolated staging deployment are authorized. After staging acceptance and soak, prepare and test the production integration. Only activation of the live student route requires final owner approval.
14. Do not remove Google services still used by OCR, BRVIN, Google Search, OAuth or Owner Intelligence. The target is Gemini/Vertex student answer generation only.

## 4. Four-hour staging Autopilot architecture

Implement on staging:
- Separate SIE Workers KV namespace for the compact model-serving snapshot.
- Separate SIE router-state Durable Object for atomic gateway failure/circuit state if required by final design; do not reuse JOB_DEDUPE.
- Durable SIE Workflow for discovery and benchmark steps.
- Cron expression 0 */4 * * * in wrangler.arena-staging.jsonc only. Explain UTC in UI and docs.
- Dedicated Arena staging D1 extended by a versioned migration.
- Staging FREEMODEL_API_KEY secret only.
- Authenticated, CSRF-protected Admin routes and controls.

Cron must only start/resume a durable Workflow. Never execute the model tournament inline in scheduled(). Make runs idempotent and prevent overlap/spend duplication through a D1 claim or Workflow uniqueness. Add pause/resume, manual run, budgets, bounded concurrency, cycle IDs and progress status.

Each cycle:
1. Fetch GET https://freemodel.in/v1/models with the authenticated staging key.
2. Reconcile new/changed/removed IDs into D1.
3. Re-test every currently serving text champion with the four-question smoke.
4. Re-test each serving vision champion with its lightweight vision availability check.
5. Capability-check and smoke-test newly discovered IDs within a stable bounded batch.
6. Skip ordinary weak models until their default seven-day retest_after, then re-probe.
7. Quarantine identity mismatches; do not auto-clear quarantine.
8. Save all run/check/usage evidence and publish a complete KV snapshot only after durable D1 success.
9. Preserve the last-known-good snapshot on catalogue, benchmark, D1 or KV failure.

Do not run the full parity tournament every four hours. A 4/4 smoke pass enters FULL_QUALIFICATION_PENDING. The full stratified four-subject/hidden evaluation runs under a separate explicit budget or approved schedule. Active champions receive lightweight checks every four hours; full requalification runs at its separately documented cadence and after material changes.

Use actual catalogue metadata but verify every claimed capability against real responses. Test optional reasoning_effort=high. If HTTP 400 means unsupported, retry the probe once without the field where safe and record the result. Verify exact response.model identity; mismatch => QUARANTINED.

### KV/D1 rules
- D1 is canonical qualification and audit history.
- KV is the compact low-latency environment-specific serving snapshot.
- Separate namespaces for staging and production.
- Snapshot includes schemaVersion, environment, version/hash, publishedAt, source D1 revision, model_registry, active_text_models and active_vision_models.
- The two active arrays contain only fully qualified, currently eligible models and are ordered by policy.
- Preserve prior publication; publish only after the D1 update succeeds.
- KV is eventually consistent. Test cache staleness and propagation. Use a bounded Worker isolate cache.
- If a valid cached snapshot exists, it may be used until its expiry. If a cold isolate cannot load a valid snapshot, fail closed; never choose an unqualified hardcoded model.
- Do not use per-question D1 reads.
- For the 30-second gateway circuit after three consecutive failures, do not implement a racy KV read-modify-write and call it atomic. Use a separate router-state DO for atomic failure/success transitions and publish cooldown to KV so normal requests can check cached state without a DO round trip. If you select another design, demonstrate its concurrency correctness and latency behavior in tests.

## 5. Four-question smoke and full qualification

Version and fixture the exact cases:
1. Polity multi-statement trap.
2. Four-way dishonest-dealer Quant trap.
3. Square-sum Reasoning series.
4. English inversion + subjunctive trap.

4/4 only passes smoke. Deterministic exact validators should cover final answer, key steps and option mapping. Avoid relying on keyword matching or a single LLM judge.

Full qualification needs:
- stratified representative tests for all four subjects;
- hidden holdouts not visible to Engineer/candidate generation;
- repeated paired Gemini 3.8 Flash HIGH vs FreeModel runs;
- same prompts, context, AnswerPacket contract and payloads;
- deterministic math/MCQ checks and authoritative factual references;
- independent blind evaluation where deterministic checks are insufficient;
- zero-margin non-inferiority overall and for each subject;
- no material critical-dimension regressions;
- confidence/sample count/uncertainty sufficient for a defensible pass;
- separate vision benchmark with real rights-cleared photos/diagrams/equations/handwriting;
- latency parity at first useful content and complete validated AnswerPacket, including p50 and p95;
- measured token/cost/reliability and request limits.

Do not qualify a candidate on a combined average if one subject fails. Missing evidence => INCONCLUSIVE. Gemini is a benchmark reference, not the sole judge.

## 6. Router and production requirements

Build one shared provider-neutral routing module; use it first in Arena staging and then reuse it at the production Queue generation seam.

Runtime selection:
- Read the current environment's published snapshot, with an isolate-local bounded cache.
- Select only fully qualified, healthy candidates compatible with modality and context.
- Use one primary candidate and a bounded candidate chain; never probe many unqualified models serially.
- No catalogue discovery, provider health polling or LLM selector on the request path.
- Distinguish per-model errors from gateway-wide errors.
- Apply the 30-second gateway circuit after three consecutive gateway failures/timeouts.
- Respect bounded deadlines, Retry-After and total attempts.
- Return only a complete valid AnswerPacket.
- Do not splice partial content across models.

Production must call only the FreeModel adapter/router for student text/photo/Fatman answer generation after cutover. There must be no Gemini fallback branch. On all-FreeModel failure, use a short, explicitly bounded Queue recovery policy; after the retry/age cap, persist terminal state and send one controlled non-technical message. Never send raw API errors. Don't leave a DO job stuck in processing or allow duplicate terminal delivery.

Keep the existing Queue and JobDedupe behavior:
- per-chat admission and ordering;
- claim under active lease;
- leaseVersion fencing;
- packet persistence under active lease before delivery;
- packet reuse on Queue retry;
- idempotent profile/delivery behavior;
- stale-job recovery;
- photo file IDs and downloads handled in the existing way.

The current FreeModel adapter requires an audit for streaming, image input, reasoning fields, JSON/AnswerPacket parity, usage/pricing, model identity and limits. Implement only what the live API docs/account supports; verify by real staging tests. Do not silently degrade image detail to fit limits. When no qualified FreeModel model can accept a photo, use the same bounded retry/controlled failure policy—not Gemini.

## 7. Silent Authority prompt

Use existing AnswerPacket fields where possible:
- answer starts with one decisive verdict/answer;
- explain briefly and eliminate supplied distractors explicitly where useful;
- sscTakeaway contains one exam-trap insight, without duplicating the renderer's SSC Focus heading;
- do not invent distractors, exam frequency or facts.

Provide BRVIN/AI Search/Qdrant context as trusted system context, not as visible retrieval narration. Avoid “according to your notes/sources” filler and unnecessary URLs. Preserve application-added Fatman citations, page links, source-grounded abstention, project authorization and page provenance wherever current modes require them. Do not attach retrieval context to modes that do not currently use it. Keep benchmark prompt variants versioned and compare both sides under identical prompt versions.

## 8. Execution authority

Begin in Act Mode. Ordinary implementation, CI, merges and isolated staging deployment are authorized. After staging acceptance and soak, prepare and test the production integration. Only activation of the live student route requires final owner approval.

### Act Mode
1. Continue using the already-configured FreeModel API 6.2 Astra model with Medium effort. Do not ask the owner to reconfirm or reconfigure it.
2. Implement a useful vertical slice: staging KV/D1/Workflow/Cron foundation, safe manual trigger, catalogue discovery, registry state and tests.
3. Continue through capability checks, four-question smoke, budget controls, snapshot publishing, routing, Arena UI and full qualification in focused milestones.
4. Reuse the existing Model Arena and Engineer; do not rewrite them without evidence.
5. Use bounded external provider calls. Before any full tournament, show the candidate count, question count, repeats, concurrency, projected token/request ceiling and configured spend cap. If an account limit/budget has not been configured, do not start the expensive run; finish safe code/tests and report the missing owner decision.
6. Do not ask the owner to repeat facts already in docs/current state. Ask only for a genuine owner-only action, such as adding a staging secret or approving production.
7. Do not commit secrets, raw student content or private benchmark sets.
8. Keep production paths/config/resources untouched through staging acceptance.

## 9. Build sequence

### S0 — Verify current repository and resources
- Verify main, merged baseline #431 and branch head; check recent PRs/issues.
- Read applicable AGENTS.md files.
- Inspect source and tests for exact extension seams.
- Verify staging Worker, D1 and any current deployment by read-only checks.
- Verify secret names only.
- Document differences from this handoff; do not mutate anything.

### S1 — Staging platform foundation
- Add staging KV binding and create the dedicated namespace through the approved workflow/operator process.
- Add the staging router-state DO if using the design above.
- Add the durable SIE Workflow and export/binding.
- Only after dispatcher acceptance and bounded operation, add 0 */4 * * * to wrangler.arena-staging.jsonc.
- Add D1 migration for discovery runs, model registry, capability checks, qualification results, publications and audit.
- Add manual authenticated trigger, pause/resume and status endpoints.
- Tests: staging guards, idempotency/overlap, migration and no production config change.

### S2 — Catalogue discovery and candidate lifecycle
- Normalize real /v1/models data.
- Detect additions/removals/metadata changes.
- Implement capability probes, identity validation and error classification.
- Implement status lifecycle, seven-day weak-model retest and spoof quarantine.
- Tests for malformed catalogues, absent expected IDs, auth/balance/rate limits and cooldown.

### S3 — Smoke and recurring health
- Version the four SSC smoke fixtures/validators.
- Re-test all active text champions every four hours.
- Re-test active vision champion availability separately.
- Test newly discovered candidates in stable bounded batches.
- Implement budget/usage ledger and 4/4-to-full-qualification transition.
- Tests proving smoke does not auto-promote to serving.

### S4 — Full qualification and Engineer
- Paired Gemini HIGH vs FreeModel benchmark on the same production prompt/contract/context.
- Stratified four-subject benchmark, hidden holdouts, repeats and deterministic checks.
- Independent evaluator and confidence reporting.
- Separate text/vision qualification.
- Latency, reliability, tokens and cost reporting.
- Engineer diagnoses evidence and proposes next actions but cannot approve/publish itself.

### S5 — Registry, shared router and Arena Autopilot UI
- Publish complete D1-backed KV snapshots.
- Implement model and gateway circuit behavior.
- Use Auto as default Arena path; pinning remains diagnostic only.
- Retain/reuse blind judge, history and Engineer reports.
- Run end-to-end staging tests and soak scheduled cycles.
- Do not change production student generation.

### S6 — Production migration plan only
Begin in Act Mode. Ordinary implementation, CI, merges and isolated staging deployment are authorized. After staging acceptance and soak, prepare and test the production integration. Only activation of the live student route requires final owner approval.

### S7 — Production implementation and deployment
After staging acceptance and soak:
- add distinct production KV binding/namespace;
- configure production FreeModel secret;
- connect the shared FreeModel-only router to the existing Queue generation path;
- remove Gemini/Vertex as the student generation fallback;
- keep unrelated Google services intact;
- test all invariants;
- prepare owner-reviewed FreeModel-only release/rollback;
- do not deploy until a separate explicit production deployment approval.

## 10. Tests and evidence

Required repository checks:
- npm run check
- npm test
- npm run test:node
- applicable Wrangler dry-runs and config validation
- staging migration validation
- staging deployment scope guard
- production-scope classifier proving staging-only changes cannot deploy production

Required runtime tests include discovery/lifecycle, cooldown, identity spoof, 4/4 gate, all four subject gates, hidden holdouts, vision qualification, KV stale/outage behavior, router/circuit, FreeModel-only fallback, no Gemini production call, Queue retry/terminal state, DO lease fencing, packet persistence, photo/Fatman/BRVIN provenance.

Use focused tests first, then all three required suites. Never claim deployment from a dry-run, benchmark parity from a smoke test, or production acceptance from CI.

## 11. Mandatory documentation lifecycle — no exceptions

**After every meaningful code change, commit/PR, CI result, staging deployment, scheduled-cycle success/failure, benchmark result, qualification decision, registry publication, rollback, milestone completion, production implementation/deployment/cutover or incident: update the documentation before declaring the checkpoint complete.**

At each checkpoint update:
1. docs/SSC_INTELLIGENCE_ENGINE_AUTOPILOT_SPEC.md
2. docs/SSC_INTELLIGENCE_ENGINE_CLINE_HANDOFF.md (this file)
3. docs/SSC_INTELLIGENCE_ENGINE_CONTINUATION_PROMPT.md (ChatGPT discussion handoff)
4. docs/README.md
5. affected AI pipeline, Telegram architecture, test, operations, security, Arena and release docs.

Record exact branch/PR/latest commit, source files, migration state, workflows/CI IDs, test results, staging Worker version, discovery/benchmark cycle IDs, evidence URLs, qualification status, deployment status, owner acceptance, resource/secret requirements, blockers and the one next task. Separate proposed/implemented/tested/CI-passed/staging-deployed/staging-accepted/production-deployed/owner-accepted.

**Every Cline milestone response MUST include the current direct GitHub links to both handoff prompts:**
- Cline: https://github.com/ashini-x/parmar-ai/blob/main/docs/SSC_INTELLIGENCE_ENGINE_CLINE_HANDOFF.md
- ChatGPT: https://github.com/ashini-x/parmar-ai/blob/main/docs/SSC_INTELLIGENCE_ENGINE_CONTINUATION_PROMPT.md

Link both main handoffs and the checkpoint PR.

## 12. Required final/checkpoint report format

1. Milestone name and status.
2. What changed / why.
3. Exact files and migration/resource changes.
4. Branch, PR and latest commit links.
5. CI workflow links and exact results for npm run check, npm test, npm run test:node and dry-runs.
6. Deployment evidence: exact Worker/environment/version/route, or explicitly “not deployed”.
7. Discovery/benchmark cycle IDs, candidates, counts, qualification, latency, tokens and cost—or “not run”.
8. Production impact: explicitly confirm staging-only / production untouched, or document the owner-approved production stage.
9. Blockers/owner actions and rollback state.
10. One next task.
11. Both current handoff prompt links above.

Do not state “complete” without the actual acceptance criteria and evidence. Do not ask the owner to wait for background work. Work only in the current session and report the completed partial scope honestly.

## Historical — SIE implementation checkpoint — 2026-11-28 UTC

Local only: `sie/autopilot-implementation` from `8a98a33`. Canonical handoffs synced from unchanged PR #422 (`ceb5c66`) at `03db928`; cycle admission implemented at `f0c1eeb`. The Arena-only 0002 migration starts paused; transactionally claimed cycles have stable IDs, one active slot and a 15-minute deadline. It is not yet dispatched by a Workflow. No remote migration, registry, Cron, PR, benchmark or production change. Inference: zero calls/tokens/spend.

Read-only evidence: persistent Arena login HTTP 200; staging Worker `ce187391-2011-4768-9f57-b6e3c1fbf050` at 100%, no Cron, DB bound to dedicated staging database with only `0001_arena_engineer.sql` in the ledger. FreeModel key binding present by name. Production has a separate D1, JOB_DEDUPE and QUESTION_QUEUE; student generation calls generateGeminiAnswer, not the isolated Arena handlers. Exact staging database target matches the deployment guard.

Local gates: check passed; Worker suite 589/589; Node suite 67/67; Wrangler staging dry-run passed. No branch CI or live acceptance. On main the release classifier treats new SIE source paths as production changes. The Cloudflare Git integration built PR #422 against the production Worker preview system; trigger settings read returned 401. Do not push until production Worker build exclusion is verified. Do not merge on the current classifier. Next: verify build isolation, then wire the durable dispatcher, budget reservations and authenticated controls; keep inference disabled until spend is bounded.

## Historical — Release isolation and cycle recovery — 2026-11-28 (local only)

The 15-minute deadline is now an inspection threshold, not eviction. `4c71995` retains a slot through running, queued, waiting, paused, rollback and unknown states, including a status outage. Recovery requires a terminal status from the exact Workflow instance and an update conditional on the same active cycle ID. Never restart a retired Workflow ID. The dispatcher and funded inference steps are not yet connected.

`d07cf2c` integrates the separately prepared, base-revision release classifier. Install the policy-only local branch `sie/release-policy-bootstrap` (`49398cea8c0f986c1c6507b13d7eb216642ad966`) separately before integrating implementation. Unknown/mixed ownership fails closed. Shared production sources are not staging exemptions. The bootstrap-to-implementation tree diff classified as `arena`; this is a local result, not a GitHub deployment decision. After bootstrap lands, merge the accepted main revision into the implementation branch without dropping work and validate the real PR range.

Checks: TypeScript passed, Worker tests 589/589, Node suite 67/67, release scope tests 19/19, staging dry-run passed. No push, CI, infrastructure provisioning, live migration, deployment, inference or spend. S1 remains incomplete. PR #422 remains independent.

Read-only GitHub evidence: main reported `protected:false`; production environment reported `protection_rules:[]` and `deployment_branch_policy:null`. Cloudflare trigger list returned 401. Do not publish until owner confirms branch isolation. Before merge ensure production Git integration cannot deploy main outside Actions, and verify main protection, environment approvals and credential isolation (see Operations Runbook).

## Historical — Current publication checkpoint (supersedes earlier prerequisites)

Branch previews are authorized; new rulesets or Environment approvals are not prerequisites for staging. Bootstrap `a4a6de35147f860eafab68751542365923373b94` preserves the existing main-push release path and secret names. Scope, main ref, event type and SHA must match. The dedicated Arena D1 migration is no longer skippable by commit message. All 21 local release-policy tests passed. GitHub rejected both authenticated push attempts with HTTP 403. No bootstrap PR, CI, deployment, model calls or spend. Restore session write access for contents, workflow updates and PR creation in this repository, then publish the policy-only branch first. Verify persistent Arena behavior separately after the implementation merge.

## Historical — Publication update

The Codespaces Git publishing blocker is resolved. Policy-only [PR #423](https://github.com/ashini-x/parmar-ai/pull/423) uses head `fabc425`; its npm configuration matches CI lockfile resolution. No production or persistent Arena deployment. S1 cycle admission and recovery are local-tested; Workflow dispatch, budget reservation and runtime acceptance remain open.

## Historical — S1 reservation ledger — implemented and tested, not deployed

[Implementation commit](https://github.com/ashini-x/parmar-ai/commit/b43806fea8e410d5d9e2ee1cc2458950dc7dd519) on [PR #424](https://github.com/ashini-x/parmar-ai/pull/424); [policy #423](https://github.com/ashini-x/parmar-ai/pull/423) at `818160e` passed [release validation](https://github.com/ashini-x/parmar-ai/actions/runs/46117350258). Staging migration 0003 pins approved limits when a cycle is admitted. A single conditional D1 insert checks active state, pause, deadline, request/model counts, concurrency and worst-case tokens/micro-USD per cycle and model. Replay cannot authorize another call; releasing a slot does not refund its budget. No policy is seeded. This ledger is not yet connected to a provider. Never reserve estimated average usage in place of a verified worst-case bound.

Tests: tsc passed, Worker 589/589, Node 70/70, scope 21/21, staging dry-run passed. Disposable local Wrangler D1 applied 0001–0003: paused=1, approved policies=0. Persistent Arena D1 read-only ledger has 0001 only. No workflow run, snapshot, qualification or inference; spend $0. Production build trigger lookup returned 401, so Actions classification alone does not establish main-push isolation. No merge or persistent deployment. Next: wire reservation to the durable staging dispatcher with a trusted price ceiling, provider timeout and persisted attempt result.

## Historical — Arena foundation release — main-targeted CI

PR #423 (release policy) and #422 (canonical baseline) merged in order. The owner verified that the production main build uses `wrangler versions upload` (inactive artifact, not a live deployment); it is not a release blocker. Do not exercise production Version URLs. PR #424 now targets main; its Arena-only migrations leave the scheduler paused with no budget. Verify the dedicated deploy workflow and ledger after merge. No qualification or inference claimed.

## Historical — Arena foundation deployment receipt

PRs #423, #422 and #424 merged in order. [Main-targeted CI](https://github.com/ashini-x/parmar-ai/actions/runs/46119905288) passed; [push release validation](https://github.com/ashini-x/parmar-ai/actions/runs/46120209067) passed at `40627791`.

[Dedicated Arena deployment](https://github.com/ashini-x/parmar-ai/actions/runs/46120209066) failed at remote D1 migration, Cloudflare 7403. Worker deploy and smoke test were not reached. Independent read-only query of Arena D1 `30df9bf6-e852-4f15-8fd7-43bd96cb1cdf` found only `0001_arena_engineer.sql`; `sie_control` does not exist. The SIE foundation is merged, not live. No inference or student cutover.

- [ ] Restore the Arena Actions environment’s authorized D1 migration access; rerun failed jobs on run 46120209066. Verify migrations 0001–0003, paused=1, zero approved policies, staging Worker deployment and login smoke before claiming foundation acceptance. Do not skip migrations.

Arena deployment recovery: a main-only preflight dispatch verifies the environment credential against the dedicated database identity and a zero-row write. It cannot migrate or deploy. Rerun the failed deployment only after this check passes; require the original exact target guard and independently verify paused state.

[Preflight 46123105776](https://github.com/ashini-x/parmar-ai/actions/runs/46123105776) verified the expected account, staging D1 identity and zero-change write. The original run cannot be rerun with the fine-grained PAT. Recovery uses the unchanged Arena deployment workflow on a new Arena-only push explicitly declaring no Cron schedules. Do not activate or claim deployment until the migration ledger, pause state and login smoke are verified.

## Historical — Persistent Arena foundation verified (scheduler paused)

[Credential preflight](https://github.com/ashini-x/parmar-ai/actions/runs/46123105776) verified account and dedicated D1 identity and edit access with zero rows changed. [Recovery PR #429](https://github.com/ashini-x/parmar-ai/pull/429) left Cron schedules empty. The [guarded deployment](https://github.com/ashini-x/parmar-ai/actions/runs/46123746331) at `8c4a023` applied the migrations, deployed only `parmar-ai-arena-staging`, and passed the admin login smoke test. Independent D1 read: 0001, 0002, 0003 applied; paused=1, approved budget policies=0, cycles=0, reservations=0. Production deployment ID and version split unchanged. This accepts the foundation, not S1 dispatch or the full autopilot.

PR #433 merged the exact-ID dispatch helper. The guarded Arena deployment and login smoke passed; no Workflow binding, inference or Cron was enabled. See the [live receipt and next S1 gate](CONTINUATION.md).

S1 control-only Workflow: Arena config binds `SIE_WORKFLOW` to `parmar-ai-arena-staging-sie`. Its inspection step closes only an admitted exact-ID cycle; a completed Workflow may return a failed cycle. It neither calls a provider nor qualifies a model. See [current runtime evidence](CONTINUATION.md).
