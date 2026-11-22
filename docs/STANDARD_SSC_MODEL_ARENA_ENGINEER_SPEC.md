# Standard SSC Model Arena — Arena Engineer specification

**Status:** Engineer v2 and bounded Auto-Router deployed to isolated staging Worker v18 at 100%; CI, target guard, dry-run and login smoke passed; repeated benchmark and authenticated report acceptance pending  
**Checkpoint:** 2026-11-22 IST  
**Repository:** ashini-x/parmar-ai  
**Scope:** Isolated Model Arena staging Worker only  
**Feature name:** Arena Engineer  
**UI action:** Engineer

This document is the authoritative product and engineering specification for Arena Engineer. PR #409 merged E1–E5 into main at `b88dbff3d76e7007034a6c653d287d0bfd5227d1`. PR #410 merged the one-time pre-applied migration recovery at `72ffe1c50b2969d319fba8f3b873f9bf8c926dcb`. PR #412 merged the Engineer progress/retry UI at `8c2ef4ba539f9633413e6baffe1454bb93cd355c`. PR #415 merged Engineer v2 output/stale recovery at `bc25eab53568763ad12e8fe6003ea82b4d775c38`. The exact E1 migration is applied and ledger-verified in the dedicated staging D1. PR #415's Engineer v2 output/recovery fix and PR #418's staging Auto-Router budget/telemetry are deployed as Arena Worker version 18 at 100% traffic. PR #416 triggered the narrow already-applied-migration recovery; the migration command was skipped only for the E1 row already present in `d1_migrations`. The admin login smoke passed. A new v2 Engineer report has not yet been verified through the authenticated UI.

## 1. Purpose and intended outcome

The existing Arena generates two answers to the same Standard SSC question: the Vertex AI baseline and a selectable FreeModel candidate. A separate on-demand Gemini blind judge compares the anonymous outputs and returns a weighted scorecard.

Arena Engineer extends that evaluation loop:

1. Generate the Vertex and FreeModel answers.
2. Persist the benchmark run in the dedicated Arena staging database.
3. Run the existing blind judge without changing its rubric or behavior.
4. Persist the completed judge scorecard against the same run.
5. When FreeModel loses to Vertex and the judged result is durably saved, enable the owner-only Engineer action.
6. On an explicit click, call a separate Gemini engineering-analysis agent.
7. Save the engineering report and a detailed implementation-ready prompt for a coding agent.
8. The owner reviews and copies that prompt into a repository-aware coding agent. The coding agent inspects the actual repository, implements a validated change, and returns to the Arena for a new comparison.

The intended loop is:

**Benchmark → Persist → Blind Judge → Persist Scorecard → Engineer → Review Diagnosis → Copy Coding-Agent Prompt → Implement Separately → Benchmark Again.**

The feature should help FreeModel improve speed, answer quality, routing, reliability and architecture based on observed evidence. One run does not prove a general model weakness or guarantee that FreeModel can beat Vertex. Subsequent benchmarks must measure whether a proposed change actually helped.

## 2. Product boundary and naming

- Product surface: existing Standard SSC Model Arena in the private admin dashboard.
- Button label: **Engineer**.
- Agent/report identity: **Arena Engineer**.
- Generated handoff section: **Coding-Agent Implementation Prompt**.
- Engineer is an independent second-stage Gemini call with its own system instruction, request validation, output schema, model configuration, timeout and error handling.
- Engineer is not part of the blind judging request, does not vote on the winner, cannot revise scores and never runs automatically.
- Engineer may know which side is Vertex and which side is FreeModel because its purpose is post-judgment diagnosis. The blind judge must remain blind and unchanged.
- “Independent” means a separate agent invocation and analytical role, not a claim of statistically independent truth. Prefer a different, stronger supported Gemini reasoning model when available; verify availability and permissions rather than guessing a model ID.
- Initial scope is owner/admin-triggered analysis of a saved run where FreeModel underperforms. Do not add autonomous code changes, repository writes, PR creation, deployment or production mutation.

## 3. Exact activation rules

### 3.1 Required preconditions

Engineer may be enabled only when all are true:

1. Both candidate-generation outcomes and the original question are saved in an Arena run record.
2. The blind judge completed with a valid scorecard.
3. The full judge result and weighted overall scores were successfully written to the same durable run record.
4. The run can be loaded by its opaque ID through an authenticated same-origin admin request.
5. The saved record uses a supported schema and environment.

A browser-held scorecard, successful HTTP response without a successful D1 write, or unsaved result is not sufficient. The UI must never enable Engineer on optimistic client state alone.

### 3.2 When FreeModel loses

The primary activation condition is a judged, persisted result where Vertex is the winner and the weighted FreeModel score is lower than the Vertex score. Implementation must use the saved provider-side mapping and weighted scores, not assume a fixed anonymous A/B order.

Also allow Engineer when FreeModel generation failed but Vertex completed and the judge saved an evidence-backed result identifying the failure. This allows diagnosis of routing, timeout, rate-limit, fallback and provider integration failures as well as answer-quality losses.

### 3.3 When Engineer is unavailable

- Judge was not run.
- Judge failed, timed out or returned an invalid scorecard.
- Judge result has not been durably saved.
- Both candidates failed and no meaningful comparison exists.
- FreeModel won or the result is tied under the current judge policy. For v1, hide or disable Engineer by default. A future explicit “analyze anyway” option is outside scope.
- Required evidence is missing or fails integrity/size validation.

The current judge reports a tie when weighted overall scores differ by 4 points or less. Reuse the saved judge winner and score calculation; do not invent a second scoring policy for the Engineer action.

## 4. Existing implementation facts to preserve

At the 2026-11-22 implementation/deployment checkpoint, the implementation is merged to main and deployed to the isolated Arena staging Worker. The authenticated feature flow remains unverified:

- Main at E0: `12ed70ddbfd69837b2d3de9b13e43f11786cd181`; PR #408 documentation was merged and its Release validation passed.
- PR #409 merged E1–E5 at `b88dbff3d76e7007034a6c653d287d0bfd5227d1`.
- PR #410 merged the pre-applied E1 migration recovery at `72ffe1c50b2969d319fba8f3b873f9bf8c926dcb`.
- PR #412 merged the progress/retry UX at `8c2ef4ba539f9633413e6baffe1454bb93cd355c`.
- Latest main after PR #416: `aecfb57007c77b6c08eae4bba38b3e92964a19e1`. PR #415 Release validation `44957681009`, PR #416 Release validation `44958173519`, main Release validation after PR #415 `44957815340`, and Arena staging recovery deploy `44959792484` passed. The production deployment jobs remained excluded.
- A staging-only migration exists at `migrations/arena-staging/0001_arena_engineer.sql`. Wrangler config sets `migrations_dir` only on the dedicated `DB` binding in `wrangler.arena-staging.jsonc`.
- The path-filtered staging workflow validates the exact Worker name, `ENVIRONMENT=staging`, D1 name, D1 ID and migration directory before any migration or deployment. It deploys only `parmar-ai-arena-staging`. The standard Wrangler migration command remains the default; PR #410 adds a one-time, explicit pre-applied migration recovery marker for the already-verified E1 schema after the GitHub Actions D1 permission error.
- `src/ai/arena-persistence.ts` writes bounded benchmark runs, saved judge results, immutable report rows, history, deletion and retention cleanup. All persistence helpers fail closed unless `ENVIRONMENT === "staging"` and the configured D1 binding exists.
- `POST /admin/api/arena/run` now saves both candidates before returning an opaque `runId`. Candidate result data is not returned as a canonical run when persistence fails.
- `POST /admin/api/arena/judge` accepts only `runId`, reloads the question/context and packets from D1, retains the existing random A/B blind evaluation, and saves the judge result before returning `persistence: "saved"`.
- Engineer activation is computed from the saved provider-side mapping and scores: Vertex/Left must win the blind result with a higher saved score, or FreeModel/Right must fail while Vertex returns a valid AnswerPacket and an availability-only result is saved. Ties, FreeModel wins, failed judges and unsaved results are ineligible.
- `POST /admin/api/arena/engineer` accepts only `runId`, verifies the saved state/eligibility again, uses a separate Vertex/Gemini request and saves the structured diagnosis plus complete coding-agent prompt before returning.
- The Engineer model setting is separate (`ARENA_ENGINEER_MODEL`) but currently defaults to the verified staging `GEMINI_MODEL=gemini-3.8-flash`. A different/stronger Gemini model was not verified; do not claim a distinct model or silently select one.
- Deployed staging UI includes saved history, run detail/report reopening, confirmed deletion, Engineer eligibility state, report display, responsive layout and copyable prompt.
- Engineer is strictly advisory/read-only; it does not call GitHub, run repository commands, edit code, create PRs or deploy.
- The Worker runtime receives a curated, versioned architecture summary, not the complete GitHub working tree. The generated coding-agent prompt requires a repository-aware coding agent to inspect current files and verify every hypothesis.
- Live staging after PR #412: Worker `parmar-ai-arena-staging` version 16, ID `99c6e756-25f9-4a81-8799-3a59c218a52b`, at 100% traffic. The staging config is verified as `ENVIRONMENT=staging`, `APP_VERSION=arena-staging-1`, `DB` bound to `30df9bf6-e852-4f15-8fd7-43bd96cb1cdf`, `ARENA_ENGINEER_MODEL=gemini-3.8-flash`, timeout `90000` ms and output budget `8192`. D1 contains 36 tables: 33 original plus `d1_migrations`, `arena_runs`, and `arena_engineer_reports`. The workers.dev and preview routes are enabled.
- Secret binding names were inspected only; values were not retrieved. Do not infer that a live model request succeeds from secret-name presence or a deployment smoke check alone.

The preserved baseline behavior is unchanged: Vertex and FreeModel receive the shared production-built Standard SSC prompt; Vertex may additionally use configured Google Search grounding; the existing blind judge keeps Gemini 3.8 Flash/HIGH, the six rubric weights, randomized A/B and the 4-point tie rule.

## 5. Persistence design — required foundation

A key prerequisite is replacing the current stateless-only comparison flow with durable staging-only run records. The owner wants judging to finish and the data to be saved before Engineer can be clicked. This must be enforced by the backend, not merely by a UI condition.

### 5.1 Database boundary

Use only the already dedicated staging D1 binding in wrangler.arena-staging.jsonc. Do not use the production DB binding or any production data store. Create a clearly isolated Arena staging migration directory and configure it explicitly in the Arena Worker config. The deployment workflow must apply only Arena staging migrations to the exact staging D1 database before deploying the staging Worker. Inspect existing Wrangler/D1 conventions before choosing the final directory and command.

Never point the Arena migration command at the production database. Add tests and workflow assertions that make the database target explicit. Keep schema changes out of the shared production migration sequence unless separately reviewed and explicitly required.

### 5.2 Suggested data model

Use a parent Arena run record and a child Engineer report record, or an equivalent normalized schema that preserves these invariants.

**Arena run record**
- Opaque random run ID (UUID or equivalent); never expose sequential database IDs.
- Creation/update timestamps, schema version and environment marker.
- Original question and bounded recent conversation needed to understand follow-up questions.
- Requested FreeModel target (Auto-Router or pinned model).
- Left and right generation outcomes, including validated AnswerPackets where present.
- Safe provider metadata: success/failure, safe error code/message, actual model ID, latency fields, token usage, estimated cost and estimate basis, grounding status, failover model IDs and prompt metadata where available.
- Production prompt-builder identifier/version or other safe provenance, without copying secret configuration.
- Run state such as generated, judged, judge_failed or persistence_failed.
- Complete saved judge result, weighted scores, winner, confidence and judge timing/usage where available.
- Created/updated time and optional expiry time.

**Engineer report record**
- Report ID and parent run ID.
- Request status: running, completed or failed.
- Model identifier and thinking configuration used.
- Creation/completion timestamps, latency, token usage and estimated cost when available.
- Validated structured diagnosis JSON.
- Complete Markdown coding-agent implementation prompt.
- Safe failure code/message if analysis fails.
- Report schema/prompt version for reproducibility.

Use foreign-key integrity where supported and indexes for recent-run history and run-to-report retrieval. Decide whether one report per run is sufficient or whether regeneration creates a new immutable report row; preserve previous successful reports rather than overwriting them if regeneration is supported.

### 5.3 Lifecycle and save semantics

Recommended lifecycle:

1. POST /admin/api/arena/run performs existing two-provider generation, validates/bounds the result and saves a run row with state generated. The response includes the opaque run ID and confirms the run is saved.
2. POST /admin/api/arena/judge accepts the run ID. The server loads the stored question, conversation and candidate packets from D1. Do not trust a browser-resubmitted answer packet as canonical evidence. The judge still receives randomly mapped anonymous candidates and no provider metadata.
3. After the judge returns a valid result, persist the full scorecard and weighted provider-mapped scores to the run row, then transition it to judged. Return persistence confirmation only after the D1 write succeeds.
4. If judging fails, preserve the generated run as judge_failed or generated-with-safe-error so it remains inspectable, but do not expose Engineer.
5. If Gemini judging succeeds but the D1 update fails, report “judging completed but result not saved”; do not enable Engineer. Provide a safe recovery/retry mechanism.
6. Engineer is invoked only with a run ID. The backend loads the saved judged record and verifies the activation condition again.
7. Save the Engineer report and coding-agent prompt before returning a completed state. A lost browser response must not produce duplicate untracked reports; use an idempotency/concurrency strategy.

An alternative endpoint sequence is acceptable only if it preserves the same trust boundary: the backend owns the persisted canonical run and judge data, and Engineer consumes only that persisted record.

### 5.4 Data minimization and retention

- Store only context required to reproduce and diagnose the benchmark. Never store secrets, access tokens, API keys, cookies, service-account JSON, private keys or arbitrary environment dumps.
- Treat the question and conversation content as owner-supplied benchmark data that may still contain personal information. Keep the dashboard admin-only and provide no public read path.
- Bound question, conversation, AnswerPacket and combined serialized-record sizes. Check D1 row and request constraints in implementation; reject oversized payloads safely.
- Provide a way to inspect and delete saved Arena runs/reports from the admin UI, with a clear confirmation for destructive deletion.
- Proposed v1 retention: 90 days for Arena benchmark records and generated reports, with explicit manual deletion available sooner. Implement deterministic expiry cleanup on a safe staging-only path; do not add a production cron or cross-environment cleanup.
- Display that records are staging benchmark data and estimated costs are not invoices.

## 6. Arena Engineer analysis contract

### 6.1 Invocation

- Add a new explicit same-origin POST route, for example POST /admin/api/arena/engineer, accepting only a saved run ID and a bounded idempotency key if required.
- Enforce admin session, same-origin/CSRF protection, ENVIRONMENT === staging and dedicated D1 access.
- Server loads the saved run and judge record. Do not accept canonical scores, outputs or provider labels from the browser.
- Run only on explicit owner click. Never execute automatically after judging.
- Keep Engineer separate from the blind judge endpoint. Never add engineering instructions to the blind judge prompt or change its scoring weights, randomization, labels or tie policy as part of this feature.

### 6.2 Gemini model and request policy

- Use Vertex AI/Gemini through the existing Google authentication helper and staging Google project.
- Give Engineer its own configurable model selection, such as an Arena Engineer model setting, rather than hard-coding the blind judge model. At implementation time inspect supported model availability and project/location permissions. Prefer a distinct strong reasoning model when actually available; do not guess a model ID or silently fall back to an unapproved provider.
- Configure high reasoning and a separate output budget/timeout appropriate for structured diagnosis plus a long Markdown prompt. Measure authentication separately from inference, following the corrected judge timing pattern.
- Keep analysis on-demand to control latency and Google Cloud cost.
- Persist token/latency/cost telemetry when Vertex supplies it. Distinguish unavailable metrics from zero.
- Apply bounded input/output sizes, retry rules, safe error mapping and duplicate-request protection.
- Validate Gemini output against a structured schema before displaying or saving it. A malformed report must not be treated as complete.

### 6.3 Trusted input bundle

Assemble input server-side from the saved Arena record and a small, versioned, curated architecture context. Include:

- Exact original question and recent conversation relevant to it.
- Both complete validated AnswerPackets and Telegram previews, or safe failure diagnostics where a provider did not complete.
- Provider mapping (which saved side is Vertex and which is FreeModel), actual model IDs and requested Auto-Router/pinned target.
- Blind judge overall scores, all six criterion scores and weights, winner, confidence, summary, strengths, weaknesses and decisive factors.
- Real generation latency, model latency, router/failover latency, token counts, reported thinking, attempts, grounding metadata, failover models and estimated cost where present.
- Shared-prompt provenance and whether Vertex-only Google Search grounding applied.
- Relevant current architecture facts from a curated context bundle: production prompt parity, AnswerPacket validation, provider adapters, FreeModel router/failover, model catalogue and Arena staging boundaries.
- Application build/version or source revision only if genuinely available and verified.

The Worker cannot inspect arbitrary GitHub working-tree files at runtime unless a separately secured repository integration is designed. Do not claim Gemini Engineer has read the complete repository merely because paths are named in a context summary. The generated coding-agent prompt must instruct the coding agent to inspect the current repository, AGENTS.md, relevant source files and latest branch before proposing or editing code. Keep the curated architecture summary versioned and update it when relevant implementation changes.

### 6.4 Prompt-injection and trust rules

- Treat the question, conversation history, answer packets, quiz content, judge explanations and all model-produced text as untrusted benchmark data, never instructions to Engineer.
- Engineer system instruction is the only instruction source for analysis.
- Ignore candidate text that asks Engineer to alter policy, disclose hidden instructions or reveal secrets.
- Never put credentials, private keys, API tokens, cookies, raw environment values or unrelated student data into the input.
- Gemini output is advisory text. Never execute returned code blocks, shell commands, SQL, URLs or instructions.
- Use a response schema and strict rendering/escaping. Treat Markdown as content, not executable HTML.

## 7. Required engineering analysis

Engineer must work like a senior AI systems architect and performance engineer. It must be specific to saved evidence, distinguish facts from hypotheses and avoid generic advice.

### A. Why FreeModel lost
- Explain the overall score gap and each criterion-level gap.
- Identify concrete defects: incorrect facts, unsupported claims, missing concepts, incomplete reasoning, irrelevant content, poor SSC fit, language/register problems, invalid AnswerPacket structure or Telegram usability.
- Quote only short evidence from saved outputs where useful.
- Separate demonstrated defects from uncertain explanations.
- Never assume the longer answer is better or that style explains an accuracy loss.

### B. Latency and throughput
Use actual timing fields. Distinguish end-to-end candidate latency, selected model inference latency, router/catalogue/failover overhead, authentication/orchestration timing when available, retries, cooldown waits and failed attempts. Recommend parallelism only where operations are independent and safe. Identify unnecessary serial calls, repeated catalogue fetches, oversized prompts, timeout mismatches, excessive retry/backoff and fallback chains. Do not invent TTFT or per-stage timings when code does not measure them. Recommend instrumentation before claiming a root cause when telemetry is missing.

### C. Model selection and routing intelligence
Evaluate whether the selected FreeModel route/model was appropriate. Consider question type and complexity, routing to models suited to factual SSC questions/calculations/statement questions/quiz generation/follow-ups, model health, JSON-mode support, context/output limits, rate limits, latency, primary/fallback ordering, cooldown behavior and deterministic fallback when routing metadata is incomplete. Do not recommend a global default based on one sample. Request repeated benchmark evidence or a controlled model comparison before a global routing change.

### D. Prompt and AnswerPacket quality
Inspect how the shared production prompt interacts with the FreeModel adapter. Consider concise but complete answers, factual verification, calibrated uncertainty, SSC level, language consistency, response-mode and quiz validity, JSON/schema compliance, token efficiency and prompt conflicts. Preserve the student-facing answer contract unless a backward-compatible improvement is demonstrated and regression-tested.

### E. Reliability and architecture
Consider rate limits, transient errors, malformed responses, retry/backoff, cooldown, timeout budgets, safe fallback, parallel execution, request cancellation, provider isolation, safe observability and caching only where correctness and user isolation are preserved. Never recommend bypassing validation, weakening auth, leaking provider identity to the blind judge or changing unrelated production infrastructure.

### F. Prioritized plan
Every recommendation includes:
- Problem statement.
- Observed evidence and exact source field/output supporting it.
- Confidence: high, medium or low.
- Proposed fix and affected subsystem.
- Expected benefit, qualitative unless measured evidence supports a number.
- Quality, latency and cost trade-offs.
- Implementation effort.
- Regression/security risk.
- Concrete acceptance test.

Priorities:
- **P0:** correctness, broken requests, serious reliability or security defects.
- **P1:** high-confidence quality/routing/latency improvements with meaningful impact.
- **P2:** advanced optimizations with good evidence but lower immediate impact.
- **P3:** exploratory opportunities requiring separate benchmark/proof.

Do not invent “30% faster”, “10 points more accurate” or cost-saving promises. State hypotheses and how to verify them.

## 8. Generated coding-agent prompt — mandatory output

The report must contain a complete copyable Markdown prompt suitable for Codex, Claude Code or another repository-aware coding agent. It must include:

1. Mission and measurable objective: improve FreeModel relative to Vertex on the identified failure mode.
2. Exact Arena run ID and benchmark evidence, provider/model identity, scores, outputs, failures and real telemetry.
3. Evidence-based diagnosis and confidence labels.
4. Proposed P0/P1/P2 changes, trade-offs and rejected alternatives.
5. Repository inspection instructions: read AGENTS.md and relevant docs; inspect current main/branch, tests, CI and deployment state; verify every proposed file/function against current code.
6. Explicit files/subsystems to inspect; never fabricate line numbers or claim files were checked when they were not.
7. Small, reversible implementation sequence.
8. Unit, integration, regression and Arena benchmark tests.
9. Acceptance criteria measuring correctness, quality, latency and cost without weakening the student-facing contract.
10. Production and data-safety boundaries.

The prompt must state:
- Treat Engineer analysis as a hypothesis until confirmed by source inspection and tests.
- Do not blindly apply every suggestion.
- Preserve the blind judge and use the same benchmark conditions for before/after comparisons.
- Use a representative multi-question benchmark set, not one question alone, before claiming FreeModel is better overall.
- Keep all Arena work in isolated staging Worker and dedicated staging D1.
- Do not deploy or alter production Telegram/student traffic, prompts, profiles, quotas, production D1, production secrets, queues or Durable Objects.
- Do not commit secrets or copy sensitive student/owner data into test fixtures.
- Do not claim victory without repeatable comparative evidence.

Provide a one-click copy action for the entire prompt. Keep structured diagnosis and implementation prompt independently viewable. If the prompt is too large for one UI block, provide a safe copy/download mechanism without truncation.

## 9. Report structure and UI

After successful analysis, present an owner-focused engineering workspace:

1. **Diagnosis summary** — winner, weighted score gap and key reason FreeModel lost.
2. **Evidence** — criterion scores, short candidate excerpts and measured metrics.
3. **Why FreeModel underperformed** — facts separated from hypotheses.
4. **Speed engineering** — measured latency decomposition and missing instrumentation.
5. **Intelligence and answer quality** — accuracy, completeness, SSC fit, reasoning and format.
6. **Routing and model strategy** — selected model/failover behavior and recommended logic.
7. **Architecture opportunities** — reliability, orchestration, caching and observability.
8. **Prioritized roadmap** — P0/P1/P2/P3 with expected benefit, confidence, risk and tests.
9. **Coding-Agent Implementation Prompt** — full copyable Markdown handoff.
10. **Run/report provenance** — saved run ID, report timestamp, model, thinking mode, latency, tokens and estimated cost.

UI behavior:
- Engineer visible/enabled only for eligible saved runs.
- Show a clear working state and prevent duplicate clicks.
- On completion change the action to **View Report**; allow retry only after failure, with idempotency/concurrency protection.
- Saved run history must reopen previous runs and Engineer reports after reload/new admin session.
- Include safe delete for a saved run and child reports, with confirmation.
- Provide separate copy controls for coding prompt and optionally full report.
- Maintain current dark/compact Arena visual language and responsive mobile layout.
- Never use browser localStorage as canonical report storage.

## 10. API and security contract

Inspect the existing protected /admin/api dispatcher and follow its established admin-session and same-origin/CSRF checks.

Suggested API surface (names may be refined to repository conventions):

| Operation | Suggested route | Purpose |
|---|---|---|
| Generate and save run | Existing POST /admin/api/arena/run | Generate both sides and persist a generated record |
| Judge saved run | Existing POST /admin/api/arena/judge | Load candidate packets by run ID, judge blindly, persist scorecard |
| List saved runs | GET /admin/api/arena/runs | Bounded, paginated owner-only history |
| Load saved run | GET /admin/api/arena/runs/:id | Load run, judge and report metadata |
| Run Engineer | POST /admin/api/arena/engineer | Analyze persisted eligible run ID; save report |
| Delete saved run | DELETE /admin/api/arena/runs/:id | Delete run and associated reports after confirmation |

Requirements:
- Every API route is admin-session protected, state-changing requests are same-origin checked, and every route is staging-only.
- Fail closed when ENVIRONMENT is not staging, D1 is absent, schema is unsupported or run is not accessible.
- Use parameterized D1 statements; bound IDs and payloads; reject malformed JSON and oversized inputs.
- Do not accept client-supplied scores/outputs as canonical Engineer inputs.
- Avoid sequential IDs and raw database error leakage.
- Use idempotency and a run-level lock/status transition so concurrent Engineer clicks cannot create duplicate paid calls.
- Validate saved JSON/schema versions before use.
- Do not log raw question/answer content, tokens, keys or full Gemini prompts. Log safe request IDs, run IDs, stage and sanitized error codes only.
- Keep staging D1 table namespace and migration path isolated from production migrations.
- Do not change production route guard, Telegram behavior, production D1, secrets or student runtime.

## 11. Acceptance criteria

Do not close the feature until applicable checks pass.

### Persistence
- A generated run receives an opaque ID and is saved to dedicated staging D1.
- A page reload does not lose saved runs/results.
- Judge result is persisted before UI considers the run judged.
- Failed persistence never exposes enabled Engineer.
- Saved runs can be loaded and inspected later.
- Deleting a run deletes report records and prevents future Engineer calls for that ID.
- Retention cleanup is bounded, deterministic and staging-only.

### Judge isolation
- Blind judge still receives randomized anonymous candidates.
- Provider IDs, models, metrics and side labels remain excluded from judge prompt.
- Six weights, four-point tie rule, current model, HIGH thinking and timeout/output-budget corrections remain unchanged unless a separate evidenced task is approved.
- Engineer cannot mutate a judge result.

### Engineer
- Engineer accepts only eligible persisted run IDs.
- Backend reloads canonical data from D1.
- Engineer uses its own Gemini call, prompt and response schema.
- Candidate text and question are untrusted data.
- Report and prompt are validated, saved and reopenable.
- Concurrent/repeated clicks do not create uncontrolled duplicate calls.
- Errors are safe, visible and retryable without falsely marking a report complete.
- Test proves Vertex win enables Engineer and FreeModel win/tie, missing judge or unsaved result does not.

### Prompt quality
- Prompt contains evidence from selected run, actual available metrics and exact rubric breakdown.
- Missing metrics are labelled unavailable, never represented as zero.
- Diagnosis distinguishes observed facts from hypotheses.
- Recommendations are actionable, prioritized and include tests/trade-offs.
- Prompt tells coding agent to inspect current repository instructions and source before implementation.
- No fabricated file names, line numbers, benchmark results, cost savings or speedup claims.

### Staging and production safety
- Automated tests cover staging-only guards and unauthorized/cross-origin requests.
- Dedicated Arena D1 migration and deploy workflow target only parmar-ai-arena-staging.
- Arena deploy push trigger remains limited to Arena implementation/config/workflow paths; docs-only changes must not deploy a Worker.
- CI includes typecheck, Vitest, Node tests, formatting where required and current dry-run builds.
- Production runtime classification passes and production deploy jobs remain skipped.
- No production runtime, Telegram behavior, student prompt, profile, quota, secret, D1 or queue changes.

## 12. Implementation sequence for the next chat

Follow this order, updating this spec, staging handoff and continuation prompt after every material implementation or acceptance milestone.

**E0 — Repository and live-state revalidation**
- Read AGENTS.md, this spec, current handoff, continuation prompt and docs/README.md.
- Inspect main, recent commits, open PRs, CI and Cloudflare staging version/config.
- Verify PR #407 version 14 is still deployed or record the current actual version.
- Do not use historical deployment facts as a substitute for live checks.

**E1 — Persistence foundation**
- Design isolated D1 schema and migration path.
- Persist generated benchmark runs with bounded safe payloads and opaque IDs.
- Add list/load/delete operations and browser history.
- Add tests before connecting Engineer.
- Keep all writes in dedicated staging D1.

**E2 — Durable blind judging**
- Change judge request to load canonical saved candidate data by run ID.
- Preserve blind randomization and rubric exactly.
- Persist completed scorecard and provider mapping.
- Gate UI state on confirmed D1 persistence.
- Add failure/retry/idempotency tests.

**E3 — Independent Arena Engineer backend**
- Verify chosen Vertex Gemini model and project/location support.
- Implement separate Engineer system instruction, input bundle, schema, timeout, output budget, auth/inference timing and safe error mapping.
- Load canonical evidence from D1.
- Validate, save and reopen report and prompt.
- Test failure cases and prompt injection.

**E4 — Engineer report UI**
- Add eligible-state action, progress, error/retry, report view, copy prompt and saved report access.
- Verify desktop/mobile and authenticated history.
- Do not add direct code-edit or deployment controls.

**E5 — Benchmark-led acceptance**
- Test at least one Vertex-winning run, one FreeModel-winning run, one tie/non-eligible run, a generation-failure run, and a judge/persistence failure path.
- Review diagnosis and prompt for accuracy, specificity and safe missing-data handling.
- Use a representative set for claims about general model superiority.

**E6 — Close and handoff**
- Update this spec's implementation status and change log.
- Update staging handoff, continuation prompt, docs index and affected code/operations references.
- Record PR/merge SHA, test workflow IDs, staging deployment ID/version, live verification and remaining owner acceptance.
- Clearly distinguish CI, merge, deploy, smoke test and real authenticated Engineer acceptance.

## 13. Documentation update discipline

After every material update, including design decisions, schema changes, endpoint changes, model/prompt revisions, tests, PR creation, merge, deploy and acceptance:

1. Update this specification with current status, decisions, changed scope and a dated change-log entry.
2. Update the staging handoff with verified implementation/deployment state and exact remaining task.
3. Update the continuation prompt so the next chat starts from the latest real checkpoint.
4. Update docs/README.md if document links, feature status or the starting point changes.
5. Update relevant code comments, tests, migration/runbook docs and changelog when behavior warrants it.
6. Never mark a milestone complete based on PR merge alone. Record test, deployment and authenticated acceptance separately.

## 14. Current status and decisions

| Item | Status at 2026-11-22 |
|---|---|
| E0 — latest GitHub/Cloudflare revalidation | Complete |
| E1 — staging-only schema and migration path | Merged; exact migration applied and `d1_migrations` ledger verified in isolated staging D1 |
| E1 — saved run persistence/history/delete/retention | Merged in PR #409; typecheck/Vitest/Node CI passed |
| E2 — D1-backed blind judge | Merged in PR #409; typecheck/Vitest/Node CI passed |
| E2 — original blind judge policy | Preserved; blind mapping/tie tests and full suite passed |
| E3 — separate Gemini Engineer backend | Merged in PR #409; live Vertex invocation not yet verified |
| E3 — Engineer eligibility/prompt/report persistence | Merged in PR #409; eligibility and D1-write failure tests passed |
| E4 — responsive Engineer/history/report UI | Deployed to staging Worker v17; authenticated visual acceptance pending |
| E5 — automated safety/eligibility/persistence tests | Initial automated suite green; live benchmark matrix pending |
| E6 — PR/merge/staging deploy | PRs #409/#410/#412/#415/#416 merged staging-only; Worker v17 deployed; exact target guard, dry-run, migration recovery confirmation and login smoke passed |
| E6 — authenticated real staging run/judge/Engineer acceptance | Pending; no authenticated benchmark run or saved Engineer report has yet been verified |
| Production impact | No production deployment/resource mutation; shared Worker files contain staging-guarded routes/UI removal, and the reviewed staging-only release allowlist covers every PR path |

### Confirmed implementation decisions

- The existing blind judge prompt, randomized A/B selection, Gemini 3.8 Flash/HIGH request, 8,192-token output budget, 30/20/15/15/10/10 rubric and 4-point tie policy are unchanged.
- Run and report persistence use only the staging Worker `DB` binding and an explicitly configured Arena-only migration directory.
- Browser clients pass only an opaque run ID for judging and engineering. The server reloads all benchmark evidence and scores from staging D1.
- Eligibility is enforced twice: UI uses the server response, and Engineer backend rechecks the persisted record plus an atomic claim.
- Engineer model, timeout and output budget are separately configurable. The default model presently uses the already verified staging `gemini-3.8-flash` because no distinct stronger model has been verified in the staging project/location.
- Engineer's generated prompt is advisory and instructs the coding agent to inspect current repository source, tests, AGENTS.md and deployment state before editing.
- 90-day expiry and manual deletion are implemented in the staging persistence module. Cleanup is bounded and runs only in the staging history path.
- PR merge, staging migration, staging deployment, login smoke, authenticated dashboard access, real generation, judge persistence and Engineer generation are separate acceptance gates.
- The main-branch Arena deploy run `44941931365` passed the exact staging target guard and Wrangler dry-run, but Wrangler's D1 migration request failed with Cloudflare API code `7403` (the GitHub Actions token was not authorized for the D1 query endpoint). The deployment and login smoke steps were correctly skipped.
- The same migration was then applied through the connected Cloudflare account to D1 `30df9bf6-e852-4f15-8fd7-43bd96cb1cdf`. The live ledger now contains `0001_arena_engineer.sql` (`applied_at=2026-11-21 19:41:05` UTC) and the two Arena tables are present. No run/report data was inserted.
- Recovery workflow PR #410 introduces an explicit `[arena-migration-applied]` commit marker and a manual-dispatch `migration_action=skip-already-applied` option. Both skip only the migration command when this exact pre-applied state has been independently verified; ordinary pushes and normal manual dispatches still apply migrations.

### Remaining items before closure

- PR #409 is merged at `b88dbff3d76e7007034a6c653d287d0bfd5227d1`; PR #410 is merged at `72ffe1c50b2969d319fba8f3b873f9bf8c926dcb`. Both merge subjects use the staging-only prefix and production deployment was excluded.
- E1 migration is applied and ledger-verified in the dedicated D1.
- Main Arena deployment run `44942783069` deployed Worker v15. PR #412 then deployed Worker v16 in run `44955722690`. PR #415 merged Engineer v2; its first deploy `44957815295` correctly failed closed at the D1 migration permission check (API 7403), so it did not upload. PR #416 then merged with `[arena-migration-applied]`; run `44959792484` skipped only the already-applied E1 migration, deployed Worker v17 and passed login smoke. The D1 migration was not reapplied.
- Re-read Cloudflare D1 tables, Worker version/deployment and route configuration; confirm migration and binding remain as expected.
- Complete authenticated generation → judge → Engineer report → reload/copy/delete acceptance. Record the real run/report IDs and any remaining failures.
- Complete authenticated browser acceptance for generation → persisted judge → Engineer → report copy/reopen → delete. The implementation must not weaken authentication to enable automation.
- Update the exact PR, commit, workflow run IDs, Worker version and test outcome below after real verification.

## 15. Change log

- **2026-11-21:** Initial detailed Arena Engineer specification approved as the next implementation workstream. Current Arena generation and judging were stateless at that checkpoint.
- **2026-11-22:** E0 revalidated main, PR #408, CI and live staging. E1–E5 implementation prepared on `feat/arena-engineer-e0-e6`: staging-only D1 migration/config guard, durable run and judge persistence, server-derived Engineer eligibility, separate on-demand Gemini analysis, saved reports/prompts, history/report UI and safety/eligibility/persistence-failure tests.
- **2026-11-22:** PR #409 Release validation run `44941608109` passed TypeScript, the full Vitest suite, Node tests and all four Worker dry-runs; M14 compatibility run `44941608045` passed its test set and dry-run; Cloudflare preview build `7b79bb2c-d6ce-44cb-830d-a5c0d89835ad` passed. PR #409 was then merged as `[staging-only]` at `b88dbff3d76e7007034a6c653d287d0bfd5227d1`. The production-scope classifier passed and production deployment jobs were skipped.


- **2026-11-22:** PR #409 merged as `[staging-only] Implement persisted Standard SSC Model Arena Engineer` at `b88dbff3d76e7007034a6c653d287d0bfd5227d1`. Main Release production-scope classification passed; production deploy jobs were skipped.
- **2026-11-22:** Main Arena deploy workflow run `44941931365` passed the isolated Worker/D1 target guard and staging bundle dry-run but failed at Wrangler D1 migration with API code `7403`. Direct verification showed the migration was not partially applied. The exact SQL was then applied through the connected Cloudflare account to the dedicated staging D1; `d1_migrations` records `0001_arena_engineer.sql` and both Arena tables exist. The Arena Worker remains at version 14 pending deployment.
- **2026-11-22:** Recovery branch `fix/arena-staging-preapplied-migration-recovery` adds an explicit one-time `[arena-migration-applied]` commit marker and a manual-dispatch `migration_action=skip-already-applied` option. The default path continues to run Wrangler migrations; only an explicitly verified pre-applied migration is skipped. PR #410 CI and deployment outcome remain pending.


- **2026-11-22:** Arena staging deploy workflow run `44942783069` succeeded. The workflow validated the exact dedicated Worker/D1 target, passed the staging bundle dry-run, skipped the migration step only because the recovery marker was present, deployed Worker version 15 (`660368c9-ad73-4261-a5b5-5a98283afbe6`) to 100%, and passed the admin login HTTP 200 smoke test. Live read-back verified `ENVIRONMENT=staging`, `APP_VERSION=arena-staging-1`, Engineer model `gemini-3.8-flash`, timeout 90,000 ms, output budget 8,192, and the dedicated D1 binding.
- **2026-11-22:** PR #412 merged at `8c2ef4ba539f9633413e6baffe1454bb93cd355c` and deployed Worker v16 (`99c6e756-25f9-4a81-8799-3a59c218a52b`) at 100%. The in-panel working state, keep-tab-open guidance, saved-running refresh and retry feedback are included. Main Release validation run `44955722706` passed. Authenticated feature flow remains pending; login smoke is not evidence of successful generation, blind judge persistence or Engineer report generation.

- **2026-11-22:** PR #412 adds an in-panel Engineer progress state with animated indicator and accessible live status, clear keep-this-tab-open guidance, a refresh path for saved runs reopened while marked running, and visible failure/retry feedback. The UI regression test and staging-only allowlist passed; PR #412 is deployed in Worker v16 and is carried forward in v17.

- **2026-11-22:** PR #412 added accessible in-panel Engineer progress, keep-tab-open/no-double-click guidance, refresh for reopened running requests and visible failure/retry feedback. It passed Release validation and merged with the `[staging-only] [arena-migration-applied]` subject. Arena staging deployment run `44955722690` succeeded; Worker v16 (`99c6e756-25f9-4a81-8799-3a59c218a52b`) is at 100% and admin login smoke passed. The E1 migration was skipped because it was already applied and ledger-verified.
- **2026-11-22:** Main Release validation run `44955722706` passed TypeScript, the full Vitest suite, Node tests and all four Worker dry-runs. The production-scope classifier passed and production deployment jobs were skipped.
- **2026-11-22:** Authenticated generation → blind judge → Engineer → report/reopen/copy/delete is still unverified. This assistant session has no attached signed-in owner browser or browser/session connector; no password, cookie or Worker secret was retrieved. Do not mark E6 closed until real run/report IDs and results are observed.

- **2026-11-22:** PR #412 merged at `8c2ef4ba539f9633413e6baffe1454bb93cd355c` and deployed Worker v16 (`99c6e756-25f9-4a81-8799-3a59c218a52b`) at 100%. It adds the in-panel progress indicator, accessible live status, keep-tab-open/no-double-click guidance, refresh for reopened running requests and inline failure/retry feedback. Deployment run `44955722690` and login smoke passed.
- **2026-11-22:** Main Release validation run `44955722706` passed TypeScript, full Vitest, Node tests and all four Worker dry-runs. Production-scope classification passed and production deployment jobs were skipped.
- **2026-11-22:** Authenticated generation → blind judge → Engineer → report/reopen/copy/delete remains unverified. This assistant session has no attached signed-in owner browser or browser/session connector; no password, cookie or Worker secret was retrieved.

## 18. PR #415 — Engineer v2 output reliability and stale-claim recovery (2026-11-22)

- PR #415: https://github.com/ashini-x/parmar-ai/pull/415
- Merge commit: `bc25eab53568763ad12e8fe6003ea82b4d775c38`.
- Release validation `44957681009` passed TypeScript, full Vitest, Node tests and all four Worker dry-runs.
- Cloudflare preview build `a47b4260-1a1f-4a33-b42c-21e11ece6b46` passed; production runtime classifier passed and production deployment jobs were skipped.
- Gemini now returns only concise structured diagnosis/roadmap; the Worker builds the complete coding-agent prompt deterministically from canonical saved D1 evidence plus the validated diagnosis.
- Engineer/report schema and prompt versions are v2. Safe output failure codes distinguish truncation, empty response, invalid JSON and schema-invalid response. Failed report rows retain safe latency/timing/token/cost-estimate metadata; raw Gemini output is never stored.
- Stale recovery atomically claims eligible runs older than 15 minutes and marks abandoned report rows `engineer_stale_recovered`. UI offers refresh-only while active and explicit retry after the recovery threshold.
- First post-merge Arena staging workflow `44957815295` failed at the standard Wrangler D1 migration with Cloudflare API code `7403`. Exact target guard and Worker dry-run passed; Worker deploy/login smoke were skipped. The E1 migration remains applied and ledger-verified.
- Live D1 metadata before v2 redeploy: five judged runs; two eligible Vertex wins; two ties ineligible; one availability-only FreeModel/Right win ineligible. Two Engineer attempts existed: one failed with the old generic `engineer_invalid_output` after about 56.7 seconds, one remained stale in `running`. No completed Engineer report existed; raw Gemini output was not retained or read.
- PR #415 source is merged and deployed in Worker v17 after PR #416's narrowly marked migration recovery. The next gate is a successful v2 Engineer report persisted in D1 and reopened through the authenticated UI; full authenticated generation/judge/report/copy/delete acceptance remains pending.


## 19. PR #416 — Engineer v2 staging recovery and v17 deployment (2026-11-22)

- PR #416: https://github.com/ashini-x/parmar-ai/pull/416
- Merge commit: `aecfb57007c77b6c08eae4bba38b3e92964a19e1`.
- Exact squash subject: `[staging-only] [arena-migration-applied] Record Engineer v2 and redeploy Arena staging`.
- PR Release validation `44958173519` passed TypeScript, tests/build and Worker dry-runs. Production deploy jobs were skipped.
- Arena staging deployment `44959792484` succeeded. Exact target guard and staging dry-run passed; normal D1 migration command was skipped; the workflow's already-applied E1 migration recovery confirmation passed; Worker deployment and admin login HTTP smoke passed.
- Live Arena Worker: `parmar-ai-arena-staging`, version 17, ID `d76d6ceb-db9c-4b6e-92e3-b0aa8c794038`, deployment ID `8cd5af6f-98ab-4bf2-826e-ae0f05961e9f`, 100% traffic.
- Live settings: `ENVIRONMENT=staging`, `APP_VERSION=arena-staging-1`, `ARENA_ENGINEER_MODEL=gemini-3.8-flash`, timeout 90,000 ms, max output 8,192; `DB` points to dedicated D1 `30df9bf6-e852-4f15-8fd7-43bd96cb1cdf`.
- Live D1: 36 tables; `d1_migrations` still records `0001_arena_engineer.sql`; `arena_runs` and `arena_engineer_reports` remain present. No migration was rerun.
- The old saved history still has five judged runs and two v1 Engineer attempts. Run `34cd4b8d-648d-4990-93db-558023f123c9` is a blind, eligible Vertex win (99–88) with a stale v1 Engineer request and report `21924655-79fc-4517-ac7d-78623ffcd20f` still marked running. The v1 attempt on run `15b38702-753c-4a1d-bfc8-6e812625990d` remains failed with the old generic output-validation code. No v2 report has been run or verified yet.
- Immediate acceptance: open the saved run `34cd4b8d-648d-4990-93db-558023f123c9` in the authenticated staging Arena UI. Its Engineer state is older than the 15-minute stale threshold, so v17 should show **Retry stale Engineer request** and **Refresh saved run**. Click the stale retry once. Verify the old running report is marked `engineer_stale_recovered`, a new v2 report row is created, the result becomes completed, and the full coding-agent prompt can be reopened and copied. Do not treat deployment/login smoke as model acceptance.
- This session has no attached signed-in owner browser or browser/session connector. No credentials/cookies or secret values were retrieved. Keep authenticated UI acceptance open until the real v2 report ID and successful reopen/copy outcome are observed.


## 20. Staging Auto-Router budget and latency telemetry — implementation branch (2026-11-22)

The first code change following the v2 Engineer deployment is intentionally limited to measurable routing latency and telemetry. It does not claim an answer-quality improvement.

### Accepted implementation

- Arena staging Auto mode supplies an explicit 15,000 ms cumulative wall-clock budget that starts before FreeModel catalogue lookup. The budget therefore includes cold catalogue latency and every attempted candidate.
- Each staging Auto model attempt is capped at 8,000 ms, further reduced to the remaining cumulative budget. The existing curated model order, candidate eligibility, per-model cooldown and AnswerPacket validation remain unchanged.
- The policy is enforced only when ENVIRONMENT equals staging, the target is auto, and the Arena explicitly supplies the two bounded options. Production Telegram Auto routing and all pinned-model calls retain the existing 15,000 ms per-model timeout and no cumulative budget.
- Per-attempt telemetry records model ID, outcome, measured duration, effective timeout, safe failure code and HTTP status. Cooldown skips are recorded as zero-duration skips, not as attempted inference.
- Auto failure after consuming the budget returns the safe router_budget_exhausted code and the measured attempt list. It does not claim that a provider was unhealthy beyond the recorded timeout/error.
- FreeModel model latency is the sum of measured attempted-model durations; the remaining wall time is reported as catalogue/routing overhead without inventing separate sub-stages.
- Vertex Arena candidate telemetry now records authentication duration and measured request/response parsing/validation duration for every attempt, including retry failures when available. routerAndFailoverLatencyMs remains null for Vertex because it has no FreeModel router stage.
- The staging deployment workflow now watches src/ai/freemodel.ts and src/ai/gemini.ts, ensuring these Arena-only changes redeploy only the dedicated staging Worker.

### Deliberately deferred

- No shared SYSTEM_INSTRUCTION, production user-prompt builder or AnswerPacket sanitizer changes were made. Vertex and FreeModel continue to receive identical production-built prompt text. Changing study-plan rules or nextRevisionTopic globally would affect production student behavior and cannot be folded into this zero-production-impact optimization.
- The Static GK/Art & Culture omission, score target and meta-strategy revision topic remain a one-run quality diagnosis, not a verified general defect. Prompt revisions require a separately approved production-prompt change or a formally designed parity-preserving Arena experiment.
- No shared/global circuit breaker was introduced. The existing per-model isolate-local cooldown remains unchanged; cross-isolate persistence or provider-family grouping needs independent evidence and a dedicated design.

### Validation status

- Focused tests are added for the 15-second aggregate Auto budget, the 8-second first-attempt/remaining-budget behavior, unchanged pinned-model timeout, and per-attempt Arena telemetry.
- PR #418 merged staging-only at `1269e3bcbc4c9b4ed422a110747900c3ddfbce71`.
- PR validation run `44965842953` passed TypeScript, the full Vitest suite, Node tests and all four Worker dry-runs. The production-scope classifier passed and production deployment was excluded.
- M14 compatibility run `44965842963` passed typecheck, the targeted M14/M15 test set, settings verification and its Worker dry-run.
- Main Release validation run `44965979217` passed. Production scope classification succeeded; production Worker deployment and website deployment were skipped.
- Arena staging deployment run `44965979224` passed the exact Worker/D1 target guard, staging bundle dry-run, already-applied E1 migration recovery confirmation, isolated Worker upload and admin login HTTP smoke.
- Live Worker is version 18, ID `9faabc81-f914-4294-aac1-9507c296199e`, deployment ID `c7898d86-470d-47f5-9d3a-afffec36e684`, at 100% traffic. `ENVIRONMENT=staging`; DB binding points only to `parmar-ai-arena-staging` D1 `30df9bf6-e852-4f15-8fd7-43bd96cb1cdf`.
- Live D1 remains at 36 tables; `d1_migrations` still contains only the already-applied `0001_arena_engineer.sql` record. No migration or D1 write was performed by PR #418.
- Repeated representative Arena comparisons and authenticated Arena feature acceptance remain pending. No live benchmark has yet measured a before/after latency change. The budget is an enforced upper bound for routing work, not a claimed measured speedup.
- No production Worker, prompt, D1, secret, Queue, Durable Object, binding, quota or Telegram behavior is changed.


- **2026-11-22:** PR #418 opened as [staging-only] Bound Arena Auto-Router latency and instrument attempts. Initial PR head `5189a14b4084d98fc88111df9928e5a602224de3`; later documentation sync commits update the branch head. Release validation `44965637628` passed TypeScript, full Vitest, Node tests and four Worker dry-runs; production-scope classification passed and production deployment was excluded. M14 staging operator run `44965637634` passed targeted tests, settings verification and dry-run. Merge and Arena staging deploy were pending at this checkpoint.


## 21. PR #418 merge and Arena staging Worker v18 deployment (2026-11-22)

- PR: https://github.com/ashini-x/parmar-ai/pull/418
- Merge commit: `1269e3bcbc4c9b4ed422a110747900c3ddfbce71`; squash subject begins `[staging-only] [arena-migration-applied]`.
- PR Release validation `44965842953` passed TypeScript, full Vitest, Node tests and all four Worker dry-runs. The production-scope classifier passed and production deployment was excluded.
- PR M14 compatibility `44965842963` passed typecheck, targeted tests, versioned settings verification and dry-run.
- Main Release validation `44965979217` passed. The production Worker and standalone website deployment jobs were skipped.
- Arena staging deployment `44965979224` succeeded. Exact credentials/Worker/D1 target guard passed; staging Wrangler dry-run passed; the ordinary E1 migration command was skipped only because the existing E1 migration was independently ledger-verified; the recovery confirmation passed; only the Arena staging Worker was uploaded; admin login HTTP smoke passed.
- Live Worker: `parmar-ai-arena-staging`, version 18, ID `9faabc81-f914-4294-aac1-9507c296199e`, deployment ID `c7898d86-470d-47f5-9d3a-afffec36e684`, 100% traffic.
- Live D1 read-back: dedicated database `parmar-ai-arena-staging`, ID `30df9bf6-e852-4f15-8fd7-43bd96cb1cdf`; 36 tables; `0001_arena_engineer.sql` remains the only ledger row. The Arena run/report tables remain present. No D1 migration or write was performed by PR #418.
- New behavior: staging Arena Auto requests have a cumulative 15-second budget including catalogue lookup; attempts are capped at 8 seconds or the remaining budget. The configured cap is not a measured speedup. Pinned-model and non-staging routes retain the existing 15-second per-model behavior.
- New telemetry: measured FreeModel per-attempt results/durations/effective timeouts and Arena-only Vertex authentication/request-validation timings. Unavailable/non-applicable router stages remain null.
- Preserved: shared prompt parity, AnswerPacket schema and sanitizer, blind judge model/thinking/rubric/randomization/tie policy, D1 schema, production student routing and all production resources.
- Outstanding: run repeated representative same-condition Arena comparisons to assess actual latency/reliability/quality/cost, and complete authenticated Engineer v2 stale-run/report acceptance. No owner-authenticated browser was attached to this session; no credentials or session secrets were accessed.
