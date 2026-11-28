# New-chat continuation prompt — Build SIE Autopilot for ParmarthAI

**Canonical specification:** docs/SSC_INTELLIGENCE_ENGINE_AUTOPILOT_SPEC.md  
**Current handoff:** this file. It must be refreshed after every SIE implementation PR.

**Current checkpoint (2026-11-28):** documentation PR [#422](https://github.com/ashini-x/parmar-ai/pull/422) is open from branch `docs/sie-autopilot-parity-build`, based on current `main`; read the live PR/branch head from GitHub before starting; this prompt intentionally avoids pinning a stale SHA. PR #422 is documentation-only; no SIE code or runtime integration has been implemented yet. Older plan-only PR #419 was closed as superseded (not merged). The latest completed validation checkpoint was workflow run 46088141209 on branch head 0e58d338d5d66840d9b859cd01a9b1fb44397f84: dependency installation, npm run check, npm test, npm run test:node and all four no-deploy Worker bundle dry-runs passed; production-runtime and website-scope classifiers passed. The workflow completed successfully, with no deployment performed and release packaging skipped because this is documentation-only. This handoff update itself changes documentation only; at the start of the next session, re-read the live PR head and checks. The next task is Phase 0 verification followed by the Phase 1 Autopilot MVP.

---

## Mission

Build SIE Autopilot in ashini-x/parmar-ai. The owner's goal is to get a useful, end-to-end autonomous laboratory working in this build session—not to spend days manually checking model names or producing another planning-only report.

Reuse the existing Standard SSC Model Arena, FreeModel adapter and Gemini Engineer foundations wherever suitable. Do not create a parallel competitor framework without proving reuse impossible.

**Mandatory SIE-CORE-001:** no FreeModel-powered candidate may be considered a replacement unless it is at least as strong as Gemini 3.8 Flash HIGH overall and separately in Quant, GS, English and Reasoning. A combined average cannot hide a weak subject. A FreeModel-only ensemble is allowed. Gemini remains the benchmark and emergency runtime fallback, but Gemini fallback answers do not count as FreeModel candidate wins. If no candidate passes, keep Gemini as production.

**Latency is protected:** never discover models or ask an AI router which model is active during a student's request. Use a pre-qualified cached registry, one primary model, measured fast Gemini fallback and carefully bounded conditional hedging. Qualify text and image separately.

## Required reading and current-state verification

Read fully before implementation:

1. AGENTS.md and every nested AGENTS.md applicable to changed paths.
2. docs/SSC_INTELLIGENCE_ENGINE_AUTOPILOT_SPEC.md.
3. docs/SSC_INTELLIGENCE_ENGINE_CONTINUATION_PROMPT.md.
4. docs/SSC_INTELLIGENCE_ENGINE_PLAN_AUDIT.md if present; it is the historical read-only audit, not current implementation authority.
5. docs/STANDARD_SSC_MODEL_ARENA_ENGINEER_SPEC.md.
6. docs/STANDARD_SSC_MODEL_ARENA_STAGING_HANDOFF.md.
7. docs/STANDARD_SSC_MODEL_ARENA_CONTINUATION_PROMPT.md.
8. docs/AI_PIPELINE.md and docs/TELEGRAM_BOT_ARCHITECTURE.md.
9. Relevant TEST_PLAN.md, OPERATIONS_RUNBOOK.md, SECURITY_MODEL.md, workflows and source modules.

Verify current main, recent commits, relevant open PRs/issues, branch divergence, Arena Worker/D1 deployment, production Gemini HIGH route, FreeModel account catalogue and existing workflow credentials. Verify secret names/existence only; never read or display values. Dated documentation is not proof of current deployment.

Likely starting paths include src/ai/gemini.ts, src/ai/freemodel.ts, Arena handlers/UI/tests, wrangler.arena-staging.jsonc and Arena/GitHub Actions workflows. Discover actual current paths instead of assuming.

## Work method — no endless audit

1. Use Cline's configured **Opus 4.8 through the existing FreeModel API connection** as the coding/engineering model, if that model is still available to this account. This is the Cline coding agent, not a required student-facing contestant. Never expose the API key. If it is unavailable, use the strongest coding model already configured and record that fact.
2. Start in Plan Mode. Perform focused current-state inspection, not an exhaustive manual review of every model. Produce a concise build sequence, files to change and genuine blockers.
3. The owner will switch Cline to Act Mode after reviewing the concise plan. Once in Act Mode, continue the approved sequence without repeatedly restarting discovery or requesting confirmation for routine, reversible staging-only work.
4. Build the smallest real end-to-end vertical slice first. Do not spend the whole session on architecture debate, dashboard polish or theoretical comparisons.
5. Reuse existing Arena code and workflows. Enforce request, token, concurrency, wall-time and explicit spend ceilings.
6. If Fable-family or Sonnet 5.5 is absent from the owner's actual account, record it as unavailable and continue with models actually returned by the catalogue. Never hardcode assumed IDs.
7. If credentials, permissions or trusted benchmark data are missing, finish safe code/tests/dry-runs and report the exact blocker. Never invent a successful run.

## First deliverable — working Autopilot MVP

Implement a manually triggerable GitHub Actions workflow, with a low-cost discovery-only schedule if appropriate, that:

1. Discovers the actual authenticated FreeModel catalogue using existing secret mechanisms without exposing keys.
2. Normalizes candidate metadata and verifies actual capabilities.
3. Selects a small bounded set of available candidates; does not hardcode unavailable names.
4. Runs a small paired smoke benchmark against Gemini 3.8 Flash HIGH using the current production prompt builder and AnswerPacket contract.
5. Covers Quant, GS, English and Reasoning; explicitly separates text and photo evidence.
6. Uses deterministic checks and blind independent evaluation where available. Gemini must not be the sole judge of itself versus FreeModel.
7. Reports subject results, overall result, sample counts, confidence/uncertainty, first-useful and complete-answer latency, p50/p90/p95 when statistically meaningful, errors/fallback, tokens and cost.
8. Emits QUALIFIED / NOT QUALIFIED / INCONCLUSIVE with the reason for each gate.
9. Generates an Engineer diagnosis and next-experiment recommendation.
10. Emits a downloadable artifact and concise workflow summary.
11. Enforces hard caps on candidates, questions, repeats, concurrency, tokens, wall time and spend.
12. Adds tests proving no production impact and no synchronous catalogue/health/AI-router call on the student hot path.
13. Updates all SIE docs and the continuation prompt in the same PR.

The first smoke suite proves only that the pipeline works. It will normally be INCONCLUSIVE for full parity. That is acceptable. Do not declare a champion unless the full zero-regression benchmark and hidden examination pass.

## Runtime and production safety

- Preserve existing Telegram admission, Queue, Durable Object dedupe/lease, context, BRVIN/Fatman boundaries, AnswerPacket, persistence and delivery.
- No FreeModel catalogue, provider-health endpoint or AI model-selection LLM call on the student request path.
- No bulk benchmark execution or history writes against production Cloudflare Worker, Queue, DO or D1. Use GitHub Actions and isolated artifacts/storage; reuse Arena staging only after verifying the exact target.
- Runtime routing reads only a pre-qualified last-known-good snapshot. Cold isolates use a safe embedded/default route or Gemini while refresh occurs asynchronously.
- Never send a photo to a non-vision/unverified candidate. Preserve Vertex vision fallback for unsupported or oversized input.
- Avoid serial model probing. Detect in-stream errors after HTTP 200. Never splice partial output from different models.
- Hedging only after a measured slow threshold, before useful content is delivered, and under strict concurrency/spend ceilings.
- No production routing update, production deploy, secret/config/traffic/IAM/quota change, production D1 write or shared production prompt change. Production needs separate explicit owner approval.
- Never claim quality/latency improvement without paired measurements.

## Required implementation sequence

A. Focused repository/live-state verification.  
B. Concise plan and genuine blockers.  
C. Implement MVP workflow, runner, evaluator/report and tests.  
D. Run typecheck, focused tests, full tests, Node tests, Worker dry-runs and production-scope classifier as relevant.  
E. Run a safe bounded external benchmark only when credentials and its configured spend ceiling are available.  
F. Inspect the report; insufficient samples stay INCONCLUSIVE.  
G. Update spec, this prompt, README and any affected source-of-truth docs.  
H. Open a focused PR with exact validation evidence. Do not merge or deploy production. Use the existing staging-only workflow/marker conventions only when justified and permitted.  
I. Report precisely what is implemented, tested, deployed, owner-accepted, pending and the single next task.

## Documentation lifecycle

In the same PR as every SIE behavior change:

- Update docs/SSC_INTELLIGENCE_ENGINE_AUTOPILOT_SPEC.md status, acceptance ledger and dated change log.
- Refresh this prompt with exact branch/PR/commit, completed work, CI/test/staging evidence, blockers and the one next task.
- Update docs/README.md and AI_PIPELINE/TELEGRAM_BOT_ARCHITECTURE/TEST_PLAN/OPERATIONS_RUNBOOK/SECURITY_MODEL/Arena docs when their facts change.
- Keep proposed, implemented, tested, deployed and owner-accepted states distinct.
- Keep secrets and private student data out of docs, commits and workflow logs.

## Owner success criteria

- New FreeModel models are discovered automatically without adding student latency.
- Text and vision candidates are tested against Gemini 3.8 Flash HIGH.
- No candidate passes unless all four subjects meet the mandatory parity gate.
- First-useful and complete-validated-answer latency are measured.
- Bulk experimentation does not consume production Cloudflare Free resources.
- The Engineer produces useful diagnoses and next experiments.
- Production remains protected.

**Build the bounded, evidence-producing MVP in this session. The goal is a working laboratory—not a promise that an untested candidate will beat Gemini today.**
