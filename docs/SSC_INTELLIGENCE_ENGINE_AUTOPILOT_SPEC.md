# SSC Intelligence Engine (SIE) — Autopilot Implementation Specification

**Status:** Approved product direction; implementation target  
**Owner:** ParmarthAI project owner  
**Last updated:** 2026-11-28  
**Current handoff:** [SSC_INTELLIGENCE_ENGINE_CONTINUATION_PROMPT.md](SSC_INTELLIGENCE_ENGINE_CONTINUATION_PROMPT.md)

> [!IMPORTANT]
> **SIE-CORE-001 is mandatory:** no FreeModel-powered configuration may replace the student-facing baseline unless it matches or exceeds Gemini 3.8 Flash HIGH overall and separately in Quantitative Aptitude, General Studies, English and Reasoning. A weighted average cannot hide a weak subject. If no configuration passes, Gemini remains production.

## 1. Mission

Build an autonomous, bounded-cost laboratory that discovers models actually available to the owner's FreeModel account, tests them against ParmarthAI's production SSC answer contract, evaluates quality and latency, diagnoses weaknesses, creates better candidate configurations and produces evidence-backed recommendations.

The objective is not to find the most impressive model name. It is to build the strongest complete SSC answering system from models the owner's account can actually use.

Separate two planes:

- **Student runtime:** responds immediately using a previously qualified, cached routing decision. It never waits for model discovery, catalogue refresh, AI routing, or an experiment.
- **SIE Autopilot:** performs model discovery, capability checks, benchmark competitions, judging, Engineer analysis and candidate preparation outside the student request path.

This improves the engine around provider models: model selection, routing, prompts, streaming, error recovery, answer validation, factual verification and vision capability. It does not retrain provider model weights.

### Definition of success

1. The owner can trigger a bounded Autopilot cycle without manually inspecting each model.
2. The cycle discovers the actual account catalogue and verifies capabilities.
3. It compares FreeModel candidates with Gemini 3.8 Flash HIGH across all four SSC subjects.
4. It reports subject-level quality, latency, reliability, cost, sample counts and uncertainty.
5. It produces an Engineer diagnosis and recommended next experiment.
6. It never promotes an unqualified candidate and never changes production automatically.
7. Bulk experiments do not consume the production Cloudflare Worker, Queue, Durable Object or D1 budget.
8. No synchronous model-catalogue or model-health discovery is added to the student request path.

The first MVP may be operational before a candidate passes parity. NOT QUALIFIED or INCONCLUSIVE is a valid result. Never weaken the acceptance standard to make the first run appear successful.

## 2. SIE-CORE-001 — mandatory Gemini HIGH parity

### 2.1 Baseline

The comparison baseline is the actual ParmarthAI production answer configuration:

- Vertex AI, Gemini 3.8 Flash.
- HIGH thinking configuration.
- The same current production prompt builder and SSC instructions.
- The same structured answer contract, parser, sanitizer and validation.
- Equivalent conversation/profile/retrieval context, including BRVIN/Fatman only in the production modes that use it.
- Identical question and image payloads.

Before implementation, verify the exact live model ID, effective thinking level, prompt builder, request options and deployed Worker. Dated docs are a starting point, not more authoritative than current code and live read-only configuration. If the runtime has a dynamic thinking policy, document the effective baseline and run a controlled HIGH benchmark without changing production.

### 2.2 Four independent subject gates

| Subject | Coverage examples | Required outcome |
|---|---|---|
| Quantitative Aptitude | Arithmetic, algebra, number system, geometry, mensuration, trigonometry, DI, percentage, ratio, time/work, speed/distance and multi-step calculations | Match or exceed Gemini HIGH |
| General Studies | History, geography, polity, economy, general science, environment, static GK, art/culture and relevant current affairs | Match or exceed Gemini HIGH |
| English | Grammar, error detection, sentence improvement, vocabulary, idioms, comprehension, cloze and usage | Match or exceed Gemini HIGH |
| Reasoning | Analogy, series, coding/decoding, classification, syllogism, directions, relations, non-verbal, analytical and multi-step logic | Match or exceed Gemini HIGH |

Stratify by subtopic, difficulty, question format and reasoning depth. Easy questions or high-volume subjects must not dominate the score.

### 2.3 Qualification policy

A candidate is QUALIFIED only when:

1. Overall paired quality score is at least the Gemini HIGH baseline.
2. Each of the four subject scores is at least its own Gemini HIGH baseline.
3. No critical category (factual correctness, exact numerical result, correct option, grammar rule, logical conclusion, source fidelity or image interpretation) has a material regression.
4. Hidden holdout results pass. The Engineer and candidate-generation process must not see hidden questions or answer keys.
5. The sample size and repeated-run design support a defensible comparison. Report sample counts, confidence intervals and uncertainty.
6. Missing coverage, insufficient samples, judge disagreement or missing trusted answers result in INCONCLUSIVE, never a pass.
7. Use a pre-registered non-inferiority margin of **zero** for the overall and each subject gate. If the evidence cannot establish non-inferiority, report INCONCLUSIVE; do not silently relax the margin.

A weighted average cannot compensate for a failed subject. Show all four subject deltas and subdomain failures.

### 2.4 One model or a FreeModel-only ensemble

A candidate can be one FreeModel model that passes all subjects, or a deterministic combination of FreeModel models where routing is based on already available context or inexpensive local rules.

All normal-path contestant generations in a FreeModel candidate evaluation must come from FreeModel. Gemini is the benchmark and emergency runtime fallback, not a hidden contributor to candidate scores. Count Gemini fallback use separately in runtime reliability reporting.

Do not call another LLM to classify the subject on every student request. If the subject is ambiguous, use the strongest all-round qualified FreeModel configuration or a conservative deterministic rule.

## 3. Evaluation design

### 3.1 Separate datasets

- **Development arena:** visible to the Engineer for diagnosis and experiment planning.
- **Validation arena:** used for tuning and regression checks, not final victory claims.
- **Hidden examination:** questions and answer keys withheld from the Engineer and candidate-generation process; opened only after a candidate is frozen.

Generated variants can broaden coverage, but an AI-generated answer is not trusted ground truth. Use authoritative references, deterministic checks or independent human verification for answer keys.

### 3.2 Paired and blinded comparisons

- Run Gemini HIGH and each FreeModel candidate on identical inputs, prompt version, context and response contract.
- Randomize presentation order and anonymize model/provider identity for evaluators.
- Repeat questions where output variance matters; retain each run.
- Use deterministic validation for exact math, numeric answers, MCQ correctness, schema and other checkable facts.
- Use independent evaluators for explanation quality, relevance, completeness and teaching usefulness. Gemini may be one evaluator, but cannot be the sole or decisive judge of Gemini-versus-FreeModel.
- Preserve judge identity, rubric version, disagreement and adjudication metadata. Do not describe model grading as human grading.
- Verify factual GS claims against authoritative sources where relevant; do not reward confident unsupported prose.

### 3.3 Photo / vision qualification

Text and image capabilities are separate. Presence in a text model catalogue does not prove vision support.

Build a rights-cleared, annotated image set covering printed questions, photographed pages, diagrams, charts, geometry figures, equations, handwritten working and realistically imperfect photos. Evaluate extraction, diagram interpretation, answer correctness and explanation quality separately.

Verify account-specific vision capability, MIME types, image count, image/request limits, streaming and structured-output compatibility. Unknown capability fails closed. If unsupported or over provider limits, use the existing Vertex vision path. A text-only pass does not qualify a vision route.

### 3.4 Prompt parity

Use the current production prompt builder and response contract for core provider comparisons. Do not improve one side's prompt only. Prompt changes are separate versioned experiments: compare both baseline and candidate under the same new prompt and retain the old prompt as control.

Preserve SSC scope, language behavior, answer completeness, quiz/study-plan semantics, grounding, BRVIN/Fatman boundaries, AnswerPacket parsing and sanitization.

## 4. Latency and live reliability requirements

### 4.1 Metrics

Capture queue wait, context assembly, image download/normalization, provider request duration, first token (if available), **time to first useful answer content**, time to complete a schema-valid sanitized AnswerPacket, Telegram delivery time, timeout/retry/fallback/cancellation, and p50/p90/p95 with sample counts.

Stratify by text/photo, subject, difficulty, answer length, Fatman/BRVIN mode, model, prompt version, retry/fallback and warm/cold state. Use matched workloads.

### 4.2 Latency qualification

A more intelligent candidate that makes students wait materially longer is not automatically eligible. The qualified FreeModel configuration must not regress against measured production Gemini HIGH for both first useful answer and complete validated answer. Compare p50 and p95 independently; a good median cannot hide a poor tail. Insufficient data is INCONCLUSIVE. Do not infer performance from a single run.

Document the numerical tolerance and confidence method from the measured production baseline and its noise before final qualification. Do not relax the owner's no-regression requirement without explicit approval.

### 4.3 Fast fallback

- Preserve Telegram admission, Queue, Durable Object dedupe/lease, context, answer persistence, AnswerPacket validation and delivery.
- Use one primary FreeModel candidate on the normal path.
- Never serially probe five models before responding.
- On immediate provider rejection, unsupported capability, connection failure or clear pre-output failure, move promptly to the already configured Gemini HIGH fallback.
- Do not sleep through long retries before fallback. Derive timeouts from measured provider distributions and the end-to-end answer budget.
- Detect in-stream errors after HTTP 200, malformed/truncated output and idle streams.
- Never splice two model responses. If partial content is already user-visible, use deliberate recovery UX rather than silently replacing/concatenating content.
- Conditional hedging may start one backup only after a measured slow threshold and only before useful content is delivered. Bound it by concurrency and spend. It is not the default for every request.
- Validate the complete AnswerPacket before marking success.

### 4.4 No synchronous availability discovery

**Never call the FreeModel catalogue, provider health endpoint or an AI routing agent during a student request to determine which model is active.**

Serving eligibility and health are separate states:

- DISCOVERED: listed by the authenticated owner account.
- CAPABILITY_VERIFIED: tested for text/vision, streaming, structured output, context and input constraints.
- QUALIFIED: passes subject and applicable modality gates.
- HEALTHY / DEGRADED / OPEN_CIRCUIT: short-lived operational health from bounded observations.
- SERVING: eligible under the currently published routing policy.

Being listed or newly activated does not automatically make a model SERVING.

Use a last-known-good routing snapshot and warm in-memory Worker cache. Refresh it in background work. A cold isolate must use a safe embedded/default route or Gemini while refresh occurs asynchronously; do not block the first student response on a catalogue call. Any unavoidable shared-state lookup must be measured and kept out of the hot path wherever possible.

Select the registry transport only after inspecting existing Cloudflare capabilities and measuring impact. Do not assume D1, KV, Durable Objects or a new binding is already available, free or latency-neutral. Avoid production D1 reads/writes on every request, given its previously observed high daily-read utilization.

### 4.5 Future model availability

Owner-reported provider update on 2026-11-28: Fable-family models and Claude Sonnet 5.5 were not yet enabled for the owner's FreeModel account and may become available later. This is an owner-reported statement, not a verified catalogue result.

Discover actual IDs from the authenticated account. Do not hardcode assumed IDs, assume marketing availability equals account entitlement, or fail a workflow because an expected model is missing. New models enter DISCOVERED, then undergo capability and benchmark qualification. They cannot become SERVING until all gates pass.

Start with daily low-cost catalogue discovery plus manual triggers. Increase frequency only with evidence about provider update cadence and runner cost. Discovery stays outside the student request path.

## 5. Autopilot and resource architecture

### 5.1 Separate laboratory from production

Use a scheduled/manual GitHub Actions runner (or another isolated runner only if repo inspection proves it necessary) for bulk discovery, inference, judging and Engineer analysis. Do not create an always-on server just to run experiments.

Bulk testing must not use the production Cloudflare Worker request quota, production Queue/DO capacity or production D1 for execution/history. Reuse dedicated Arena staging resources only after verifying their current isolation and capacity. Prefer workflow artifacts or an isolated experiment store. Never write the whole benchmark history to production D1.

Only a small versioned, qualified routing snapshot may be published to production through a controlled mechanism. Choose the transport after inspection and measurement. Do not assume new Cloudflare resources, bindings, plan upgrades or paid services.

### 5.2 Autonomous components

1. **Discoverer:** reads the real account catalogue without logging the key.
2. **Capability verifier:** tests actual text/vision, streaming, structured output, context and input limits.
3. **Experiment planner:** chooses bounded candidate/configuration experiments using versioned benchmark coverage and remaining budget.
4. **Arena executor:** runs paired Gemini HIGH and FreeModel tests with bounded concurrency, request/token/time/cost limits.
5. **Evaluator:** deterministic checks, source/reference checks and blind independent rubrics.
6. **Engineer:** diagnoses failures and proposes next experiments; it is not the sole judge and cannot approve itself.
7. **Qualification controller:** applies SIE-CORE-001, latency, reliability and hidden-set gates.
8. **Registry publisher:** publishes only fully qualified, owner-approved configurations and preserves a rollback snapshot.
9. **Report writer:** emits scores, confidence, latency, cost, failures, configuration hashes and next actions.

### 5.3 Budget and concurrency

- Scheduled discovery is low-cost and does not invoke generative models.
- Full tournaments are manually triggered or explicitly scheduled under a configured budget.
- Bound candidate count, questions, repeats, concurrency, tokens, wall time, retries and maximum spend.
- Stop starting tests when a ceiling is reached. Record BUDGET_EXHAUSTED as a partial run, not as model failure.
- Respect account-level provider limits. Multiple keys in one account must not be assumed to create independent quota.
- Start with conservative concurrency and pause experiments when production needs provider capacity or cost/error thresholds are reached.
- Use curated, rights-cleared, sanitized benchmarks, never private live student content.

### 5.4 Reproducibility

Record run ID/time/trigger, candidate IDs and capability snapshot, Gemini baseline configuration, prompt/schema versions, benchmark set versions and coverage, configuration hash, runner/evaluator/rubric versions, per-question outcomes, safe errors, latency, tokens, cost/usage, subject deltas, uncertainty, qualification status, Engineer diagnosis and proposed experiments.

Retain raw provider output only where justified by data policy and access control. Prefer redacted samples and aggregate evidence. Never store keys, private student conversations or unnecessary personal data in logs/artifacts.

## 6. Engineer autonomy and promotion

First experiments should be bounded configuration candidates: model ID, subject routing, timeout, streaming settings, supported response format, safe fallback and separately versioned prompt variants.

The Engineer may propose code patches only in isolated branches/worktrees after the benchmark loop is reliable. Each patch requires tests and benchmark comparison against the previous champion and Gemini HIGH. It cannot mark its own result qualified or approve production.

Promotion states: EXPERIMENTAL → QUALIFICATION_PENDING → QUALIFIED → STAGING → OWNER_APPROVAL_REQUIRED → SERVING. Failed/superseded candidates are REJECTED/RETIRED but remain in history.

No silent production model change or autonomous production deployment. Rollback restores the previous last-known-good configuration immediately.

Never modify production secrets, IAM, provider, prompts, quotas, D1, Queue, DO, bindings, traffic or deployment without separate explicit authorization. Keep benchmark/Engineer routes authenticated and staging-only. CI pass, staging deployment and Arena score are not production acceptance.

## 7. Build sequence — useful MVP first

Do not spend days manually auditing every model before building automation. Inspect only the source/infrastructure needed, then implement a vertical slice.

### Phase 0 — current-state verification

Check current main, AGENTS.md, open PRs/issues, Arena deployment, production Gemini HIGH path, account-specific FreeModel catalogue access, staging isolation and existing workflow secrets/configuration. Verify secret existence by name only; never reveal values.

### Phase 1 — Autopilot MVP

Build a manually triggerable, bounded workflow that:

1. Discovers the current FreeModel catalogue.
2. Normalizes actual candidate metadata and capability states.
3. Selects a small bounded set without hardcoding unavailable models.
4. Runs a small paired smoke benchmark against Gemini 3.8 Flash HIGH using production prompt/AnswerPacket parity.
5. Covers all four subjects; marks text and photo tests separately.
6. Applies deterministic checks and blind evaluation where existing infrastructure supports it.
7. Produces subject scores, overall score, p50/p90/p95 where meaningful, first-useful and completed-answer latency, errors/fallback, tokens, cost, sample counts and PASS/FAIL/INCONCLUSIVE qualification.
8. Generates an Engineer diagnosis and next-experiment proposal.
9. Emits a downloadable report/artifact and concise workflow summary.
10. Enforces hard limits and updates the spec, continuation prompt, README and change log in the same PR.

The smoke suite proves the pipeline runs; it does **not** certify parity. Small samples, missing photo references or insufficient gold data must remain INCONCLUSIVE.

### Phase 2 — defensible parity qualification

Expand trusted stratified and hidden benchmarks; add repeated trials, confidence intervals, evaluator disagreement/adjudication, photo examinations and full p50/p90/p95 measurement. Qualify a single FreeModel model or FreeModel-only ensemble only after every gate passes.

### Phase 3 — low-latency staging integration

Add the versioned routing snapshot and cached selector inside the existing generation stage. Preserve the Telegram pipeline. Test fast Gemini fallback, stream errors, conditional hedging and text/photo routing on isolated staging. Measure routing overhead and end-to-end latency.

### Phase 4 — autonomous engineering loop

Allow the Engineer to propose isolated configuration/code candidates, run CI and benchmark regressions, retain winners and prepare staging PRs. Keep production promotion owner-controlled.

### Definition of Done for the first build session

Phase 1 is complete only when the owner can trigger the workflow and it completes discovery → bounded comparison → evaluation → Engineer report → downloadable evidence, or fails closed with a precise blocker. If missing permissions/credentials/trusted data prevent a live provider run, finish all safe implementation and dry-run validation and name the blocker. Do not claim parity or a qualified champion without evidence.

## 8. Required tests and evidence

- Missing/unavailable model, malformed catalogue metadata, expired credential and provider rate-limit handling.
- Actual account allowlist; absent Fable/Sonnet IDs are skipped without failure.
- Unknown/unsupported capability blocks vision routing.
- Text/photo routing selects only compatible, qualified candidates.
- No catalogue, provider-health or AI-router request in the student hot path.
- Warm/cold isolate uses a safe last-known-good snapshot and does not wait for discovery.
- Immediate provider error, HTTP 200 in-stream error, idle stream, malformed JSON, incomplete AnswerPacket and timeout fall back safely.
- No response splicing or false completion after partial output.
- Bounded concurrency, spend, request count, timeouts, cancellation and pause behavior.
- Four subject gates are independent; aggregate scores cannot hide a failed subject.
- Insufficient evidence, coverage or judge agreement is INCONCLUSIVE.
- Gemini fallback is separate from FreeModel candidate scoring.
- Production Worker/Queue/DO/D1 are not used for bulk experimentation or result storage.
- Existing Telegram, AnswerPacket, image and delivery regression tests remain green.
- Production-scope classifier confirms docs/MVP staging-only changes do not trigger production deployment.

Record exact branch/PR/commit, CI/workflow IDs, staging version and observed result. A dry-run is not a real model benchmark; a login smoke is not feature acceptance.

## 9. Documentation lifecycle — mandatory on every SIE change

For every SIE implementation, experiment, qualification, registry or routing PR:

1. Update this spec's status, decisions, acceptance ledger and dated change log.
2. Update [SSC_INTELLIGENCE_ENGINE_CONTINUATION_PROMPT.md](SSC_INTELLIGENCE_ENGINE_CONTINUATION_PROMPT.md) with exact branch/PR/commit, completed work, CI/test/deploy evidence, blockers and one next task.
3. Update [docs/README.md](README.md) when canonical links or status change.
4. Update AI_PIPELINE.md, TELEGRAM_BOT_ARCHITECTURE.md, TEST_PLAN.md, OPERATIONS_RUNBOOK.md, SECURITY_MODEL.md and Arena docs when their source-of-truth behavior changes.
5. Keep the original plan-only audit clearly historical; do not leave an old prompt appearing to be current.
6. Distinguish proposed, implemented, tested, deployed and owner-accepted states.
7. Keep secrets and private/student data out of commits, documents and workflow logs.

Every SIE PR must include a documentation checklist. A behavior-changing SIE PR is not ready to merge while its spec and continuation handoff are stale.

## 10. Current starting checkpoint — re-verify before implementation

- **Documentation PR #422** is open on branch `docs/sie-autopilot-parity-build`, based on current `main`; its current purpose is documentation only. Always read the live PR/branch head before starting; do not rely on a commit SHA frozen inside this document. No SIE runtime code, workflow, secret, Cloudflare resource or deployment is included.
- Earlier plan-only PR #419 was closed as superseded (not merged) after a comment pointing to PR #422. Do not resume its diverged branch.
- The existing Standard SSC Model Arena is the foundation; do not build a parallel competition framework without proving reuse is not viable.
- The main docs last record Arena Engineer v2 and bounded staging Auto-Router/telemetry on dedicated Arena Worker v18 with a dedicated staging D1. Repeated representative benchmarks and authenticated Engineer report acceptance were still pending in the 2026-11-22 handoff. Re-verify main and live staging.
- Earlier SIE plan-only PR #419 is still open on an older branch that has diverged from current main. This updated documentation work is based on current main and supersedes that old handoff.
- The last dated production snapshot identified Gemini 3.8 Flash HIGH as the baseline. Re-verify current live settings and actual generation code.
- Owner reported on 2026-11-28 that Fable-family models and Sonnet 5.5 were not yet enabled in their FreeModel account. Confirm privately against the real API catalogue.
- This specification does not approve production runtime changes or production cutover.

## 11. Change log

- **2026-11-28:** Established SIE Autopilot as the canonical direction. Added mandatory Gemini 3.8 Flash HIGH parity across Quant, GS, English and Reasoning; zero-margin independent qualification; vision qualification; latency parity; background-only discovery; isolated GitHub Actions lab; production protection; phased MVP; and mandatory spec/handoff updates on every SIE change.
- **2026-11-28:** Documentation PR #422 opened from current main. PR #419 was closed as superseded and not merged. PR #422 contains documentation only; implementation has not started.
