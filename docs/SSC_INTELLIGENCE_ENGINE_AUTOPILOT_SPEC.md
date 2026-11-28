# SSC Intelligence Engine (SIE) — FreeModel Autopilot and Production Replacement Specification

**Status:** The paused Arena foundation is deployed. Durable S1 dispatch and persisted attempt outcomes are next; keep Cron empty and inference disabled. See the [deployment and D1 receipt](CONTINUATION.md).
**Owner:** ParmarthAI project owner  
**Last updated:** 2026-11-28  
**Cline implementation handoff:** [SSC_INTELLIGENCE_ENGINE_CLINE_HANDOFF.md](SSC_INTELLIGENCE_ENGINE_CLINE_HANDOFF.md)  
**ChatGPT discussion handoff:** [SSC_INTELLIGENCE_ENGINE_CONTINUATION_PROMPT.md](SSC_INTELLIGENCE_ENGINE_CONTINUATION_PROMPT.md)

> [!IMPORTANT]
> **Final production outcome:** replace Gemini/Vertex AI as the student-facing answer-generation provider with a qualified FreeModel-only routing system. **There is no Gemini fallback in the production student request path after cutover.** Gemini 3.8 Flash HIGH remains a benchmark reference in isolated staging only. If every qualified FreeModel route fails, production performs bounded FreeModel-only recovery and then returns a controlled, non-technical failure message. It does not call Gemini.

> [!IMPORTANT]
> **SIE-CORE-001:** no FreeModel-powered configuration may enter production unless it matches or exceeds the Gemini 3.8 Flash HIGH benchmark overall and independently in Quantitative Aptitude, General Studies, English and Reasoning. A weighted average cannot hide a weak subject. Text and vision are qualified separately. Insufficient evidence means INCONCLUSIVE, not pass.

## 0. Authority, terminology and locked decisions

This document is the canonical architecture and acceptance authority. The Cline handoff defines the implementation sequence; the ChatGPT handoff defines the independent discussion/review role. When a current code or live infrastructure fact conflicts with this document, the code/live read-back is evidence of what exists, while this document remains the target design until the owner approves a design change. Record and resolve contradictions; do not silently reinterpret them.

### 0.1 Locked decisions

1. **One product workstream:** transform the existing Standard SSC Model Arena into SIE Autopilot. Do not create a parallel model laboratory or a second unrelated router.
2. **Staging first:** implement discovery, qualification, registry, routing simulation and admin controls on the isolated Arena staging Worker and its dedicated resources. Do not alter the live student Queue path during the staging phase.
3. **FreeModel is the eventual sole student answer provider:** after the explicitly approved production cutover, student answer generation uses only qualified models exposed through the FreeModel gateway. There is no Gemini/Vertex student-generation fallback, no emergency Gemini request and no hidden Gemini contribution to a FreeModel answer.
4. **Gemini is benchmark-only:** use Gemini 3.8 Flash HIGH as the paired quality/latency baseline in the isolated staging benchmark. It must not be called by the production student request route after cutover.
5. **Fallback means another qualified FreeModel route:** try the next healthy, qualified FreeModel candidate within the request budget. If the gateway itself is unavailable or no candidate can finish, use bounded Queue retry/recovery and a user-safe failure state. Do not invent an alternative provider or assume a direct-provider credential exists.
6. **D1 and KV have different jobs:** staging D1 is the authoritative qualification and audit ledger. Workers KV is the compact, versioned serving snapshot. Do not use KV as the only evidence store or D1 as a per-question hot-path lookup.
7. **The four-question 4/4 test is a smoke gate only:** it promotes a candidate to full qualification. It does not prove Gemini parity and does not by itself authorize production serving.
8. **Quality before latency/cost/diversity:** only fully qualified candidates can enter a serving chain. Rank them by measured quality first, then latency/reliability/cost. Vendor diversity is a tiebreaker among equally qualified candidates, never a reason to keep a weaker candidate.
9. **No live discovery:** never fetch the catalogue, run an AI selector or launch a benchmark from a student's request path.
10. **Preserve the Telegram runtime:** do not weaken or redesign admission, per-chat Durable Object ordering, quota/burst controls, job deduplication, leases, lease fencing, Queue delivery, AnswerPacket validation, persistence or final Telegram delivery.
11. **Preserve unrelated Google infrastructure:** this work removes Gemini/Vertex from the student answer-generation route only. Do not remove Google Cloud credentials, Vision OCR, BRVIN/Fatman, Google Search, Google OAuth, or the separate Owner Gemini Intelligence workspace without a separate impact analysis and explicit approval.
12. **No production mutation from staging automation:** staging Cron/Workflow may not write to production KV, D1, Worker configuration, secrets or traffic. Production activation is a separate owner-approved release.
13. **No student product-scope expansion by implication:** benchmark all four SSC CGL Tier-2 subjects as required, but preserve the current student-facing scope and product prompt unless the owner separately approves a product-scope change. A model benchmark supporting Quant/English/Reasoning does not itself authorize ParmarthAI to start teaching those subjects.

### 0.2 Terms that must not be conflated

| Term | Meaning |
|---|---|
| Discovered | The authenticated FreeModel account catalogue lists the model ID. |
| Capability verified | Real requests verified the specific capability (text, image, streaming, structured output, context, etc.). |
| Smoke passed | The four-question gauntlet scored exactly 4/4. |
| Qualified | Full applicable quality, subject, modality, safety, schema, reliability and latency gates passed with sufficient evidence. |
| Serving | A qualified model appears in the currently published environment-specific registry snapshot. |
| Healthy | Recent bounded runtime observations show that model is operational. |
| Degraded / open circuit | A model or gateway is temporarily excluded for operational failures; this is not a quality score. |
| Promoted | An approved registry snapshot now includes the candidate in its serving chain. |
| Production cutover | The owner-approved production release switches student generation to the FreeModel-only router. |

## 1. Mission and definition of success

Build an automatically maintained SSC Intelligence Engine that discovers models actually accessible to the owner's FreeModel account, verifies their real API capabilities, evaluates them against the existing SSC answer contract, qualifies the best configurations, and publishes safe routing snapshots.

The Arena becomes the SIE Autopilot control surface. The owner should not need to select model IDs for ordinary tests or manually repair every temporary candidate error. The standard Arena composer uses Auto and selects from the currently qualified staging registry. Advanced diagnostic controls may pin a model for investigation, but pinned runs never change serving eligibility.

Success requires all of the following:

- A four-hour scheduled discovery cycle and a protected manual trigger.
- Actual account catalogue reconciliation, with new/removed/changed model detection.
- Re-testing of every currently serving text/vision champion each cycle and capability/smoke testing of newly discovered eligible candidates, within hard budgets.
- Cooldown and scheduled re-probe for known weak candidates; quarantine for spoofed identity.
- Independent text and vision capability/qualification.
- Full zero-margin Gemini HIGH parity in each of four SSC subjects, plus latency/reliability gates.
- A durable canonical D1 registry/history and a compact KV serving snapshot.
- Automatic staging promotion/demotion based on measured evidence and policy.
- A provider-neutral router shared between Arena staging and later production runtime.
- A FreeModel-only production runtime after cutover, with no Vertex/Gemini generation fallback.
- Clear owner/admin visibility of champions, chain order, status, scores, latency, usage, estimated cost, run history, cooldowns, failures and reports.
- No disruption to the current production student request path before explicit production authorization.

A cycle may legitimately finish with no new qualified model. The safe result is to retain the last-known-good qualified FreeModel staging snapshot or show that no FreeModel champion is available; never lower the bar to manufacture a winner.

## 2. Current repository baseline — must be re-verified by Cline

The following facts were inspected on 2026-11-28 and are starting evidence, not proof of the live Cloudflare deployment:

| Area | Observed state on main |
|---|---|
| Production Worker | wrangler.jsonc has ENVIRONMENT=production, Gemini 3.8 Flash, Gemini HIGH ceiling, existing cron triggers 30 22 * * * and */5 * * * *, Queue, JOB_DEDUPE, production D1 and BRVIN bindings. It has no SIE KV binding. |
| Arena staging Worker | wrangler.arena-staging.jsonc targets parmar-ai-arena-staging and its dedicated D1. It has no KV binding, SIE Workflow binding or four-hour cron. |
| FreeModel adapter | src/ai/freemodel.ts fetches /v1/models, uses isolate-local catalogue cache/cooldowns, static preferred/Auto-router lists, 15-second model timeout and sequential candidate attempts. It parses AnswerPacket JSON but is not yet the shared qualified-registry router; inspect its current image and streaming support before changing it. |
| Arena | src/ai/arena.ts implements the existing Gemini-vs-FreeModel paired run and blind judge. src/ai/arena-persistence.ts owns staging-only run/judge/Engineer D1 persistence. src/admin/dashboard.ts contains the current Model Arena UI. |
| Student runtime | src/index.ts Queue consumer still calls generateGeminiAnswer directly in the normal and Fatman paths. Production must not be changed during staging work. |
| Queue and DO | src/index.ts owns Queue consumption and per-chat claim/lease flow. src/core/job-store.ts owns per-chat Durable Object operational state and lease fencing. Preserve both. |
| Photos | Current Telegram intake supports up to five photos; photo download limits documented in docs/AI_PIPELINE.md are 7 MB per image / 12 MB total. The current consumer sends image parts to Gemini. Verify actual current implementation. |
| Prompt | The actual production student prompt and response schema live primarily in src/ai/gemini.ts. prompts/README.md says prompts in prompts/ are controlled fixtures/documentation, not the main live system prompt. |
| Photo branch | feat/photo-doubt-support is 960 commits behind main with zero unique commits at the inspected comparison. Do not merge it; photo support is already on main. |
| Documentation baseline | #422 merged; current receipts are in [CONTINUATION.md](CONTINUATION.md). |

Cline must inspect the complete current source and applicable nested AGENTS.md files. Do not infer that a feature is deployed just because it exists in code. Re-check Worker version, route, environment, D1 ID/schema/migration ledger, KV namespace, Workflow, secrets by name only, and workflows.

## 3. Environment separation

### 3.1 Staging — SIE laboratory and routing simulator

Staging is the first implementation target and remains isolated from student production.

Resources to provision/configure only for Arena staging:

- Dedicated Workers KV namespace, bound as a staging-only registry binding (proposed binding name: SIE_REGISTRY).
- Dedicated SIE router-state Durable Object binding for atomic gateway failure/circuit state, if the final implementation retains the shared breaker design. It must be a separate namespace/class identity from per-chat JOB_DEDUPE.
- Dedicated Workflow binding/class for durable discovery and benchmark steps (proposed class: SieAutopilotWorkflow).
- Cron trigger 0 */4 * * * on wrangler.arena-staging.jsonc only. Cloudflare Cron is UTC; show UTC explicitly in the admin UI and run records.
- Existing Arena staging D1 extended with versioned SIE migrations; do not reuse or mutate production D1.
- FREEMODEL_API_KEY as a staging Worker secret, never a checked-in variable or logged value.
- Gemini benchmark configuration/secrets only where the existing staging comparison requires them.
- Authenticated /admin/api/arena/sie/* routes and the existing admin dashboard surface.

Cron should be a lightweight dispatcher: validate staging environment, compute the scheduled slot/cycle ID, and create or resume the durable Workflow. Do not run catalogue discovery, model inference or a full tournament inline inside scheduled(). The Workflow should use bounded, independently persisted steps so a retry does not repeat completed work.

Concurrency and idempotency:
- At most one active scheduled discovery cycle per staging environment unless an explicit owner-triggered parallel experiment is deliberately supported.
- Use a D1 conditional claim/lease or Workflow uniqueness strategy. A second 4-hour trigger must detect the active run and record skipped/coalesced status rather than duplicate model spend.
- Manual Run Discovery, Full Qualification and Challenge Champion actions must be authenticated, CSRF protected and budget checked.
- Every cycle has a deterministic slot identity, run ID, configuration hash, prompt/schema/benchmark versions and explicit budget reservation.
- Pause/resume must stop new model calls safely while allowing in-flight steps to settle and persist.
- Per-cycle caps cover new candidates, active champions, requests, questions, retries, concurrency, tokens, wall time and estimated spend. Exhaustion produces BUDGET_EXHAUSTED, not model failure.

Staging owns the discovery/qualification evidence and staging serving registry. It may use Gemini HIGH as a benchmark reference, but it must never route a student production request.

### 3.2 Production — FreeModel-only student generation

Production is a distinct later phase, not an automatic side effect of staging success.

Production resources and release changes expected when the owner authorizes cutover:

- A separate production Workers KV namespace and SIE_REGISTRY binding. Never reuse the staging KV namespace.
- A production copy of the already tested provider-neutral router and FreeModel adapter.
- Production FREEMODEL_API_KEY stored as a Worker secret, configured by the owner/operator. Never print or commit it.
- A compact, owner-approved, versioned production registry manifest containing only fully qualified model IDs/capabilities and routing policy. Production must not consume the mutable staging snapshot directly.
- A controlled publication path from a qualified staging evidence record to a reviewed production manifest (for example a protected GitHub Environment / release workflow or a separate owner-only activation route). It must require owner approval and must never be invoked by the four-hour staging Cron.
- A production circuit/cooldown mechanism with the same semantics tested in staging.
- Production observability and admin indicators for FreeModel-only route selection, selected model, attempts, latency, schema validation, Queue recovery and controlled failure.

The production student Queue consumer must use only the qualified FreeModel chain. The code path must not call generateGeminiAnswer or any Gemini/Vertex GenerateContent endpoint for student response generation after cutover. No automatic or conditional Gemini fallback is allowed for text, photo or Fatman student answer generation.

Do not remove Google Cloud credentials or Vertex code used by unrelated BRVIN ingestion/OCR, Google Search, OAuth or Owner Intelligence until a separate dependency audit proves they are exclusively used by the student answer generator. The existing Owner Gemini workspace is outside this project.

Production does not run the four-hour benchmark tournament. It reads only its published, versioned production KV snapshot with a local isolate cache. No D1 read is required for every student doubt.

### 3.3 What "no Gemini fallback" means operationally

- Model-level failure: attempt the next fully qualified, healthy FreeModel candidate.
- FreeModel model unavailable: mark/degrade that model and try the next candidate.
- FreeModel gateway outage/circuit open: do not call Gemini; apply bounded Queue recovery.
- Empty/expired/invalid registry: do not choose an unqualified hardcoded ID; use a still-valid in-memory last-known-good snapshot if available, otherwise fail closed through the bounded job recovery path.
- KV outage: a still-valid in-isolate snapshot may be used; a cold isolate with no valid snapshot must not invent a route or call Gemini.
- All qualified FreeModel candidates fail: bounded Queue retry where retryable, then one controlled user-facing failure message and an operator-visible diagnostic event. Never expose provider error text or stack traces to students.
- Emergency rollback: restore the previous known-good **FreeModel-only** manifest/release. The pre-cutover Gemini release is not an automatic fallback target. Any decision to re-enable Gemini would be a separate product/provider decision by the owner, outside this specification.

A direct non-FreeModel emergency provider is not assumed. It may only be added after a separate architecture decision, credential verification and the same qualification gates.

## 4. Four-hour discovery and automatic qualification pipeline

### 4.1 Catalogue discovery

On each scheduled run, use the authenticated staging account to fetch GET https://freemodel.in/v1/models. Reconcile the response against the D1 registry:

- New ID: DISCOVERED.
- Existing ID with changed capability/pricing/metadata: record a new catalogue version and re-check affected capabilities.
- Missing ID: mark unavailable/retired for discovery purposes; do not delete history.
- Existing serving champion: schedule the active-champion smoke check on every four-hour cycle.
- Known weak/spoofed candidate: honor its retest_after unless an owner forces a retest.
- Unknown/invalid catalogue data or auth error: preserve the last-known-good snapshot; record the discovery failure; do not clear the active registry.

Do not hardcode expected IDs such as gpt-6.2-astra, gpt-6.2-sol, claude-opus-4.8, Fable-family models, Sonnet models or DeepSeek variants as assumed account entitlements. The catalogue returned to this account is authoritative. A missing model is not a workflow failure.

### 4.2 Candidate lifecycle and health

Keep model qualification and operational health separate.

Qualification lifecycle:
DISCOVERED → CAPABILITY_VERIFIED → SMOKE_PENDING → SMOKE_PASSED → FULL_QUALIFICATION_PENDING → QUALIFIED → ELIGIBLE_FOR_PUBLICATION → SERVING.

Terminal/holding states:
REJECTED, RETEST_COOLDOWN, RETIRED, QUARANTINED, INCONCLUSIVE.

Runtime health:
HEALTHY, DEGRADED, MODEL_CIRCUIT_OPEN.

Gateway health:
HEALTHY, GATEWAY_CIRCUIT_OPEN.

A model can be QUALIFIED but temporarily DEGRADED. A model can be listed but never qualified. A model is not production SERVING just because it scores 4/4 on the smoke set.

### 4.3 Capability verification

Test the actual account endpoint, not marketing metadata alone. Record capability evidence and tested API options per model:

- Completion text works for the exact returned model ID.
- The response's model identity matches the requested model. If absent, malformed or mismatched, record the exact behavior. A mismatch is QUARANTINED pending investigation; do not silently attribute the answer to the requested model.
- Structured JSON / schema response can produce the canonical AnswerPacket.
- Streaming behavior and in-stream error behavior are known.
- Context-window and output-token limits are tested or safely bounded.
- Reasoning capability and optional reasoning-effort behavior are tested separately.
- Image input capability, MIME types, image count/size/request limits and actual image understanding are verified before vision eligibility.
- Token usage and pricing metadata are parsed safely; missing prices remain unknown rather than fabricated.
- Provider error codes are classified without logging credentials or full private request contents.

Reasoning extension: probe reasoning_effort=high only as an optional candidate-specific API extension. If HTTP 400 indicates that the field is unsupported, retry the capability probe once without that field where safe, record that the model does not support the extension, and continue with the model's provider-managed reasoning only if the benchmark accepts it. Do not misclassify an optional-parameter 400 as model unavailability. Do not claim that provider-managed reasoning equals an explicit HIGH setting.

### 4.4 Four-question smoke gauntlet

Run the owner's four fixed SSC CGL Tier-2 traps with versioned answer keys and deterministic validators:

1. Polity multi-statement trap.
2. Four-way dishonest-dealer Quant trap.
3. Square-sum Reasoning series.
4. English inversion + subjunctive trap.

Rules:
- Exact 4/4 is required to pass smoke. 3/4 or less fails the smoke gate.
- The fixture must pin the expected answer and key reasoning, not only a keyword match.
- Deterministic validators should check the selected answer, numerical result, reasoning constraints and required semantic distinctions. Use a blind evaluator only for dimensions that cannot be deterministically checked.
- A candidate scoring 4/4 advances to the full benchmark. It is not yet QUALIFIED and may not enter a production registry.
- The same fixed smoke set must not be the only evidence used for production qualification. Hidden holdouts and broader representative sets are mandatory.
- Active text champions are smoke-retested each four-hour cycle. Newly discovered candidate models are capability checked and smoke-tested within the configured budget.
- New candidate volume is capped; process candidates in stable deterministic batches so the same early catalogue IDs do not permanently starve later IDs.

### 4.5 Weak/spoofed model cooldown

For an ordinary smoke failure (score below 4/4), use a configurable default seven-day retest_after. At expiry, automatically re-probe and re-run the smoke test in case upstream routing/model quality has changed.

Use seven-day cooldown for repeatedly unavailable or known weak candidates only when the failure category is eligible. Do not treat the following as ordinary weak-quality failures:
- Identity mismatch/spoof: QUARANTINED; owner/admin review required before re-entry.
- API key 401/403: account/configuration error; stop the cycle and alert.
- 402 balance/allowance exhausted: budget/billing stop, not a model-quality failure.
- Global 429 or provider 5xx: gateway/capacity health issue; respect retry guidance without blacklisting every model.
- Benchmark fixture/evaluator failure: mark run invalid/INCONCLUSIVE; never penalize the candidate.
- Budget exhaustion: leave untested candidates pending.

Do not maintain permanent hardcoded weak-model deny lists. Preserve evidence, cooldown reason, first/last seen, last tested and retest timestamp.

### 4.6 Active champions and test spend

Every four-hour cycle:
- Re-test every currently serving text champion with the four-question smoke suite.
- Re-test each serving vision champion with the lightweight vision health check; a passing lightweight check only proves current availability, not renewed full vision parity.
- Verify newly discovered models and new/changed capabilities.
- Reconcile disappeared models and model identity mismatches.
- Recompute the eligible staging chain only after D1 evidence is committed and publication rules pass.

Do not run the full four-subject tournament for every model every four hours. A new candidate that passes 4/4 is queued for full qualification; full qualification runs under separate explicit token/spend/concurrency budgets, on an approved schedule or owner trigger. Current champions receive periodic full requalification on a separately configured cadence and after material prompt/schema/capability changes.

## 5. Full Gemini HIGH parity qualification

Gemini 3.8 Flash HIGH is the benchmark baseline only. Run it in the isolated staging environment using the same production-built prompt, AnswerPacket schema, context, profile, retrieval mode and identical text/image payloads as the FreeModel candidate.

### 5.1 Four independent subject gates

| Subject | Coverage examples |
|---|---|
| Quantitative Aptitude | Arithmetic, algebra, number systems, geometry, mensuration, trigonometry, data interpretation, percentage, ratio, time/work and speed/distance |
| General Studies | History, geography, polity, economy, general science, environment, static GK, art/culture and relevant current affairs |
| English | Grammar, error detection, sentence improvement, vocabulary, idioms, comprehension, cloze and usage |
| Reasoning | Analogy, series, coding/decoding, classification, syllogism, directions, relations, non-verbal, analytical and multi-step logic |

A candidate is fully QUALIFIED only if:
1. Overall paired quality is at least Gemini HIGH.
2. Each of the four subject scores independently meets or exceeds its Gemini HIGH baseline.
3. Critical dimensions have no material regression: factual accuracy, exact numerical correctness, answer option/key, grammar rule, logical conclusion, evidence fidelity, image interpretation and AnswerPacket validity.
4. Hidden holdouts pass; neither candidate nor Engineer receives hidden questions/answers before freeze.
5. Repeated trials, sample counts and confidence/uncertainty support the zero-margin non-inferiority decision.
6. Insufficient coverage, samples, trustworthy answer keys or evaluator agreement is INCONCLUSIVE, never pass.
7. The benchmark is reproducible from recorded model IDs, prompt/schema/fixture versions, options, context and configuration hash.

Gemini may be one evaluator, but it cannot be the sole or decisive judge of its own comparison. Use deterministic exact checks, authoritative references and independent evaluators. Never label model grading as human grading.

### 5.2 Latency and reliability qualification

Measure matched workloads for:
- queue wait;
- context/profile retrieval and assembly;
- image download/normalization;
- provider first-byte/first-token (where available);
- time to first useful answer content;
- time to complete a validated, sanitized AnswerPacket;
- total Queue-to-Telegram delivery;
- candidate attempts, fallback count, timeouts, retries, cancellation and terminal failures;
- p50/p90/p95 and sample counts;
- input/output/reasoning tokens and cost estimates with source/basis.

No regression versus measured Gemini HIGH baseline is required for first useful answer and complete validated answer, with p50 and p95 evaluated separately. Determine numerical tolerances and confidence methods from measured baseline noise before qualification; do not invent an acceptable margin or weaken it without owner approval.

### 5.3 Vision is a separate qualification

Do not qualify vision based on a single tiny base64 check. Smoke test at least one rights-cleared base64 data URL per model that advertises or may support image input. Then full vision qualification must cover photographed printed questions, diagrams, charts, geometry, equations, handwriting, poor lighting/rotation and multi-image context.

Verify the FreeModel account's real image limits. The codebase's current Telegram allowance is larger than some FreeModel API limits may be; confirm current provider documentation/account behavior before implementation. Never silently crop or downscale away mathematically significant details. If a Telegram image is unsupported or over the selected model's permitted limits, try another qualified FreeModel vision candidate that supports the payload; if none can accept it, use bounded Queue recovery/controlled failure. Do not route to Gemini.

A smoke image check establishes only that image input appears to work. A separate hidden photo set and parity evaluation are required for a serving vision champion.

## 6. D1 canonical registry and Workers KV serving snapshot

### 6.1 D1 is the evidence ledger

Extend only the dedicated Arena staging D1 with versioned migrations. Proposed logical records/tables (final names can change if Cline finds a better consistent schema):
- SIE discovery cycles: cycle ID, cron slot, trigger, lifecycle, timestamps, catalogue hash, status/error code, budgets and publication version.
- SIE models: actual model ID, first/last seen, metadata snapshot, vendor/provider, qualification status, health, retest_after and identity status.
- SIE capability checks: text, schema, streaming, reasoning, vision, MIME/size limits, request/response identity and result evidence.
- SIE benchmark runs/results: fixture/benchmark version, subject, modality, candidate/configuration, baseline link, deterministic scores, blinded scores, sample count, latency, token/cost usage, confidence and qualification result.
- SIE attempt telemetry: safe provider status/error category, candidate attempt duration and failover order; no keys, raw private student content or unnecessary full prompt dumps.
- SIE registry publications: immutable snapshot version/hash, source D1 revision, creation time, prior version, candidate chains and publish result.
- SIE audit events: manual actions, pause/resume, cooldown overrides, quarantine review, approvals and deletion/retention events.

D1 is authoritative for qualification decisions, benchmark history and staging administration. Do not write production student job state or production student questions into these tables.

### 6.2 KV is the fast published snapshot

Provision distinct staging and production namespaces. A registry snapshot is a complete bounded JSON object, not an unbounded model history.

Proposed staging snapshot shape:

~~~json
{
  "schemaVersion": 1,
  "environment": "staging",
  "version": 1,
  "publishedAt": "ISO-8601",
  "sourceRevision": "D1 registry revision/hash",
  "active_text_models": ["qualified-model-id"],
  "active_vision_models": ["qualified-vision-model-id"],
  "model_registry": {
    "actual-model-id": {
      "qualification": "QUALIFIED",
      "health": "HEALTHY",
      "subjects": {},
      "capabilities": ["text", "json", "streaming"],
      "vision": {"qualified": false},
      "latency": {},
      "estimatedCost": {}
    }
  }
}
~~~

Names and fields may be refined, but the invariants may not:
- Snapshot has an explicit schema version, environment, version/hash and publish time.
- active_text_models and active_vision_models contain only currently eligible, fully qualified models for that environment.
- The arrays are ordered by the approved routing ranking.
- No discovered, smoke-only, INCONCLUSIVE, quarantined, degraded or expired model appears as a serving entry.
- Model registry records contain only the compact metadata needed by the router/admin; detailed run evidence remains in D1.
- Staging and production snapshots are separate and cannot be cross-bound.

Publish a complete new snapshot only after D1 evidence and the registry transaction succeed. Preserve the previous last-known-good snapshot and retain a publication audit. Do not publish partially updated text and vision arrays separately.

KV is eventually consistent. Cline must inspect current Cloudflare KV semantics and namespace limits, use an isolate-local bounded cache and explicitly test propagation/stale snapshots. Do not claim an immediate globally atomic switch. A valid in-memory last-known-good snapshot may be used until its configured expiry. If a cold isolate cannot load a valid snapshot, fail closed; never choose an unqualified hardcoded fallback.

### 6.3 Gateway circuit state

Keep gateway health separate from per-model health. The required operational behavior is a 30-second gateway cooldown after three consecutive FreeModel gateway failures/timeouts under the configured rolling observation policy.

A practical implementation may use:
- one small global SIE router-state Durable Object for atomic failure/success state transitions;
- a KV cooldown publication (for example a small versioned cooldown key) so isolates can skip calls without a synchronous Durable Object lookup on every normal request;
- local isolate memory for very short-lived observations.

Normal requests must not pay a Durable Object round trip solely to check circuit state. Failure notifications may call the state object, and it can publish cooldown to KV when the threshold is reached. Success resets the sequence with ordering/race tests. If Cline chooses a different design, it must explain how distributed Workers avoid lost increments, stale cooldowns and hot-path latency. Do not claim global atomicity from KV read-modify-write.

If the circuit is open, do not call FreeModel until the cooldown expires. If a provider Retry-After is longer, respect a bounded policy without sleeping inside the active student request. A 401/403/402 is a gateway/account stop requiring an operator-visible incident, not a reason to keep trying every candidate.

## 7. Shared provider router and production Queue behavior

### 7.1 Shared router contract

Build one provider-neutral routing module and reuse it in Arena and later production. Its exact file/API names may be chosen after code inspection, but the responsibilities should be explicit:

- Resolve the current environment-specific KV snapshot.
- Select only a fully qualified, healthy model compatible with the request modality and context.
- Respect subject-specific route preferences where reliable deterministic context exists; do not call an LLM to classify each question.
- Use the ordered qualified FreeModel chain, not catalogue ranking or static preferred IDs.
- Track model-level failure separately from gateway-level failure.
- Enforce per-request total deadline, per-attempt deadline and maximum candidate count.
- Stream only when the adapter's structured AnswerPacket stream is proven safe. Detect HTTP 200 in-stream errors, idle timeout, invalid JSON, truncated JSON, malformed schema and identity mismatch.
- Return only a complete parsed/sanitized AnswerPacket as success.
- Provide safe attempt telemetry to logs/D1 without raw secret or private question leakage.
- Never splice content from multiple model attempts into one answer.

### 7.2 Failure classification

| Condition | Action |
|---|---|
| Model 404/unavailable | Degrade that model and immediately try next qualified FreeModel candidate. |
| Model-specific 400 for unsupported optional reasoning field | Retry that candidate once without the optional field if safe; record capability. |
| 401/403 | Treat as account/auth configuration failure; open/hold gateway and alert. Do not iterate through all models. |
| 402 | Treat as balance/allowance/billing stop; halt new generation attempts and alert. |
| 429 | Respect Retry-After; try another qualified candidate immediately if policy says it is independently usable; do not sleep in request. If gateway-wide, open circuit and use Queue recovery. |
| 5xx/network/timeout | Candidate failover within a bounded request budget; accumulate gateway-level failures. |
| Model identity mismatch | Quarantine model; do not trust or score the returned content as that model. |
| Invalid/truncated AnswerPacket | Mark candidate degraded; try next model only if no useful content has been made visible. |
| All candidates fail | No Gemini. Apply bounded Queue retry/recovery, then a controlled non-technical user message and an admin diagnostic event. |

The precise retryability and response policy must be derived from actual existing Telegram and Queue behavior and then tested. Avoid retry storms, very long silent user waits and repeated delivery. Do not expose raw upstream messages, status bodies, model IDs or stack traces to the student.

### 7.3 Queue and Durable Object invariants

At production integration:
- Keep webhook admission, idempotency and bot-connection checks unchanged.
- Keep per-chat Durable Object ownership of burst/daily quota, duplicate detection, job ordering, profile/history, pending/queued/processing states, active lease, lease version and stale recovery.
- Queue publication remains before webhook acknowledgment as currently implemented.
- Claim the job once under its active lease; do not route outside a claimed job.
- Reuse an already persisted valid AnswerPacket after Queue retry rather than generating again.
- Persist a validated packet to the DO under the current lease before final delivery.
- Keep profile writes lease-fenced and unable to block a valid answer delivery.
- Do not acknowledge an unfinished job or mutate/complete a stale lease.
- Do not use Queue retry as the first candidate failover. Exhaust qualified FreeModel candidates inside the current claim first, then apply a bounded Queue recovery policy if the failure is retryable.
- Define a maximum end-to-end retry/age budget and terminal transition so the student eventually receives either a valid answer or a safe failure message; never leave a job permanently processing.
- Do not send Gemini after all FreeModel models fail, including photo and Fatman modes.

Progress-message behavior must be deliberate. Before useful answer text is visible, a candidate can fail over. After content is visible, do not silently append a different model's response. Prefer buffering until a complete valid packet if needed; otherwise define an explicit clear/restart UX and test it. A validated packet is the only completion state.

### 7.4 FreeModel adapter parity work

The current adapter does not yet prove production parity. Inspect and implement/test as required:
- OpenAI-compatible request formatting from the actual FreeModel API docs.
- Streaming parsing and cancellation.
- Image content blocks/data URLs and exact request limits.
- Optional reasoning fields and per-model behavior.
- JSON response mode / schema instructions / canonical parser.
- Returned model identity enforcement.
- Usage and pricing normalization.
- Timeout, abort, retry-after and error normalization.
- Bounded request/response sizes.
- Same final AnswerPacket parser, sanitizer and validation behavior.
- Photo/Fatman context behavior, ensuring no retrieval provenance is fabricated or suppressed.

## 8. Silent Authority mentor prompt and AnswerPacket policy

The new style is an answer-presentation policy, not permission to weaken evidence boundaries or change product scope.

For relevant ordinary SSC questions, target:
1. A decisive one-line verdict or direct answer first.
2. A compact explanation with explicit distractor elimination when the question supplies alternatives.
3. A one-line SSC exam-trap insight / takeaway where genuinely useful.

Use existing AnswerPacket fields unless a tested schema migration proves new fields are necessary:
- Put the decisive verdict and explanation in answer.
- Put the exam-trap insight in sscTakeaway.
- Include distractor elimination in answer when options exist.
- Do not add duplicate labels if the Telegram renderer already supplies “SSC Focus”.
- For questions without options, do not invent distractors.
- Preserve natural English/Assamese/Hinglish language matching and concise Telegram layout.
- Preserve quizzes, native Telegram options/correct keys, question scope, profile signals and next-revision semantics.
- Do not fabricate exam frequency, facts, citations or authority.

"Silent retrieval" means retrieved BRVIN/AI Search/Qdrant passages are supplied as trusted system context and the model should not narrate internal retrieval mechanics or use filler such as “according to your notes” or “according to sources.” It does **not** mean suppress verified provenance required by a source mode. Preserve application-added Fatman citations/page links and source-grounded abstention rules where existing behavior requires them. Keep source passages as untrusted data, never instructions. Preserve BRVIN project authorization, allowed-source filtering and page provenance. Do not attach private BRVIN context to modes that do not currently use it.

Benchmark Silent Authority prompt variants in staging before changing the live student prompt. Keep old/new versions reproducible. Do not let prompt improvement occur only on one side of a paired comparison.

## 9. Arena UI — replace the manual primary experience

The existing Model Arena is the UI foundation. Its normal experience should become:

- **Auto mode** as the primary/default composer mode.
- Current staging text champion and ordered qualified text chain.
- Current staging vision champion and supported image chain.
- Four separate subject quality deltas against Gemini HIGH.
- Full qualification status, sample count, confidence/uncertainty and holdout coverage.
- First-useful and complete-answer p50/p95, request failures, fallback counts, tokens and estimated spend.
- Last discovery time, next scheduled UTC cycle, last run result, current pause state and budget usage.
- Candidate list showing discovered/capability/smoke/full-qualification/retest/quarantine/health statuses.
- Admin actions: Run discovery now, Run smoke, Full qualification, Challenge champion, pause/resume, inspect run, inspect model, request Engineer analysis, review/publish staging registry.
- Diagnostic/pinned model mode behind an advanced section; a pinned diagnostic run never changes serving registry.
- Graceful routine failover status: “Candidate unavailable — switched to another qualified model.” Store safe error details internally.
- Honest all-candidate failure status; no fake success and no raw provider stack traces in the normal UI.
- Retain existing history, blind judge and Arena Engineer evidence/report capabilities where they remain useful. Engineer is advisory and cannot qualify, publish or approve itself.

## 10. Production replacement and cutover gates

Production work is explicitly separate from the staging Autopilot build.

### P0 — production implementation plan review

Before code changes to the production runtime, Cline must produce a separate file-by-file production migration plan based on the final staging-tested router. It must identify exact imports/functions in the Queue consumer, image path, Fatman path, progress handler, AnswerPacket persistence, usage ledger, env types, wrangler config, secrets and deployment workflow. Begin in Act Mode. Ordinary implementation, CI, merges and isolated staging deployment are authorized. After staging acceptance and soak, prepare and test the production integration. Only activation of the live student route requires final owner approval.

### P1 — production code implementation, no deployment

After staging acceptance:
- Integrate the shared router into the existing claimed Queue job.
- Route all eligible student text/photo/Fatman answers through qualified FreeModel candidates only.
- Remove Gemini/Vertex as a student answer-generation path and remove all code branches that call Gemini after FreeModel failure.
- Keep Vertex/Gemini generation available only in the isolated staging benchmark surface, guarded by environment and route checks.
- Add production KV binding and separate namespace.
- Add production FreeModel secret requirement.
- Preserve Google credentials and services used by unrelated functions.
- Add tests proving production student code cannot reach Gemini generation.
- Add a FreeModel-only rollback manifest/version.
- Do not deploy yet.

### P2 — production pre-cutover acceptance

All are required:
1. Full parity qualification for four subjects and applicable text/vision modes.
2. Production-like workload/latency parity with adequate sample sizes and a documented confidence method.
3. Streaming, malformed/incomplete output, timeouts, 429, 5xx, auth/balance stop, candidate failover, gateway circuit, KV outage and empty registry tests.
4. Photo payload/limit and Fatman/BRVIN citation/provenance regression tests.
5. Existing Queue/DO invariants and retry/DLQ/terminal message tests.
6. Spend/concurrency budgets and FreeModel account capacity verified.
7. Production KV namespace, secret names and environment bindings checked without reading secret values.
8. Staging soak with no unexplained critical failures.
9. Release/rollback rehearsal that restores a previous FreeModel-only snapshot, not Gemini.
10. Owner approval for the exact commit, manifest version, deployment and cutover window.

### P3 — owner-authorized cutover

Only after P2:
- Publish the approved snapshot into the distinct production KV namespace.
- Deploy the approved production router release.
- Set production runtime to FreeModel-only.
- Confirm from telemetry that student answer generation selects only FreeModel model IDs.
- Confirm no Gemini/Vertex generation request is emitted by student Queue processing.
- Confirm successful text, photo and Fatman flows, AnswerPacket persistence, delivery, usage accounting and admin observability.
- Monitor candidate/gateway failures, Queue age/retries and student-safe terminal failures.
- Keep the previous FreeModel-only registry snapshot available for fast operator rollback.
- Do not automatically roll back to a Gemini-enabled release.

The owner—not Cron, the Engineer, an LLM judge or the Cline agent—authorizes production promotion and deployment. A production rollout may not be inferred from a passing CI job or a staging champion.

## 11. Implementation phases and deliverables

| Phase | Target | Deliverable / acceptance |
|---|---|---|
| 0 — Verify | Repository and live state | Current source/config/PR/resource map, secrets names only, no mutations. |
| 1 — Staging foundation | Arena staging | Staging KV, D1 migration, durable Workflow, 4-hour Cron dispatcher, idempotency, budget controls, admin status API. |
| 2 — Discovery | Staging | Actual catalogue reconciliation, model lifecycle, capability checks, identity quarantine, seven-day retest. |
| 3 — Smoke | Staging | Four-question 4/4 gauntlet, vision smoke, active-champion retest every cycle, persisted evidence and budget tests. |
| 4 — Full qualification | Staging | Stratified four-subject/hidden benchmark, deterministic validators, independent judging, confidence/latency/usage gates. |
| 5 — Registry and router | Staging | D1 canonical registry, versioned KV snapshot, FreeModel-only staging Auto route and circuit/fallback simulation. |
| 6 — Arena UX/Engineer | Staging | Existing Arena transformed into Autopilot control plane; champion cards, history, diagnostics and Engineer. |
| 7 — Staging soak | Staging | Repeated scheduled cycles, failover/circuit recovery tests, no unexplained registry corruption, measured latency and spend. |
| 8 — Production plan | Docs/PR only | Document exact production release and rollback. |
| 9 — Production implementation | Code/CI only | Queue consumer wired to shared FreeModel-only router; no production deployment. |
| 10 — Production acceptance/cutover | Production, owner-gated | All P2 gates passed; owner approves exact deploy; FreeModel-only runtime verified. |

Cline should deliver useful vertical slices. Do not spend all the available session on dashboard styling or a speculative architecture review. However, never skip a safety, quality, test or production gate to claim a milestone.

## 12. Test strategy

At minimum, tests must cover:

### Discovery / catalogue / lifecycle
- New, changed, removed, malformed and duplicated model IDs.
- Actual account catalogue unavailable, 401/403, 402, 429 and 5xx.
- Model response identity match/mismatch.
- Seven-day weak-model cooldown and automatic re-probe after expiry.
- Quarantine is not bypassed by ordinary Cron.
- Active champions retested each four-hour cycle.
- Budget exhaustion does not mark an untested model as failed.
- Stable batching prevents candidate starvation.
- Concurrent Cron/manual runs cannot double-spend or publish out of order.

### Evaluation
- Four smoke questions and deterministic exact answer validators.
- 4/4 advances to full qualification only; never directly to production.
- All four subject gates independently enforced.
- No aggregate average hides a weak subject.
- Hidden holdouts are inaccessible to the Engineer/candidate-generation step.
- Model judge is not sole decisive evaluator.
- INCONCLUSIVE for missing evidence, low sample size, invalid fixture or judge disagreement.
- Separate vision capability/smoke/full qualification.
- Latency p50/p95 and sample count checks.
- Same prompt/schema/context/payload for paired comparison.

### Registry / KV / routing
- Complete snapshot publication and rollback to previous valid snapshot.
- Stale, missing, wrong-environment, malformed and out-of-order snapshot rejection.
- D1 commit failure prevents KV publication.
- KV publication failure preserves previous snapshot.
- Cold isolate, warm isolate, KV propagation delay and KV outage.
- Only fully qualified compatible healthy candidates can route.
- Model-level circuit vs gateway-level circuit separation.
- Three consecutive gateway failures trip 30-second cooldown; success resets; expiry/recovery works.
- No synchronous model catalogue call in the request path.
- No Gemini runtime fallback in production path.

### Adapter / production behavior
- Streaming, cancellation, idle stream, in-stream error, truncated JSON and malformed AnswerPacket.
- Returned model ID mismatch.
- Optional reasoning_effort 400 and safe retry without field.
- Image MIME, image count, size and request limit enforcement.
- Next qualified FreeModel candidate chosen only before useful response content is exposed.
- No response splicing.
- All-FreeModel-failed path enters bounded Queue recovery and a controlled student-safe terminal state.
- No raw provider errors reach Telegram.

### Telegram invariants
- Existing admission, burst/daily quota, per-chat order, dedupe, claim/lease, leaseVersion fencing and stale recovery.
- Packet persistence before delivery.
- Retry reuses an existing valid packet.
- Profile failure cannot block valid answer delivery.
- Final delivery is idempotent.
- Terminal failure does not leave a job stuck or create duplicate user messages.
- Photo/Fatman behavior and BRVIN citations/provenance remain correct.

Required repository gates include npm run check, npm test and npm run test:node, plus applicable Worker dry-runs, migration checks, production-scope classifiers and staging-only deployment validation. Run relevant focused tests first and the full suite before milestone claims.

## 13. Security, privacy, budget and operational guardrails

- Never print, commit, copy into docs or log FreeModel/GCP/Cloudflare secrets.
- Verify secret names/existence only; never read secret values.
- Never put real student chats, private images, full student profiles, retrieved private passages or production exports into benchmark fixtures.
- Benchmark fixtures must be synthetic, rights-cleared, redacted or owner-authorized for this purpose.
- Do not expose API key, bearer token, provider request headers or full raw upstream error body in Admin UI.
- Do not store unnecessary raw candidate prompts/answers; apply access control, size limits and retention. Keep enough redacted evidence to reproduce qualification.
- Store exact estimated cost basis; distinguish estimates from provider billing truth.
- The reported 62M monthly token allowance is not assumed to be verified. Confirm actual account limit privately and configure hard workflow budgets below it.
- Stop test scheduling when budgets are exhausted. Record reason and remaining work.
- Keep staging and production resources separate.
- Do not add broad Worker/D1/KV/Workflow resource use without inspecting the current account plan and quotas. The staging Worker and D1 are separate resources but may share account-level quotas.
- A four-hour Cron must be pausable and bounded; no self-triggering infinite retry loop.
- Ensure logs contain request/cycle IDs and safe classifications, not raw private content.

## 14. Mandatory documentation and handoff lifecycle

Documentation is part of the deliverable. Cline must update the spec, both prompts and affected architecture/runbook docs **in the same PR/change** after every meaningful SIE event:

- implementation milestone completed;
- code commit or PR opened/updated;
- CI/test result or benchmark success/failure;
- schema migration created/applied;
- staging deployment or deployment recovery;
- scheduled Autopilot cycle behavior materially changed;
- new model discovered, qualified, rejected, demoted, quarantined or promoted;
- registry publication or rollback;
- staging soak/acceptance outcome;
- production implementation, pre-cutover acceptance, deployment, cutover or incident;
- any architecture decision or blocker that changes the next action.

At each checkpoint:
1. Update this specification's status matrix, decisions, evidence, blockers and dated change log.
2. Refresh the Cline implementation handoff with exact branch, PR, latest commit, completed tasks, tests, deployments, evidence, unresolved blockers, and one next task.
3. Refresh the ChatGPT discussion continuation prompt with the same factual state plus the exact decision(s) that need discussion.
4. Update docs/README.md so both prompt links remain discoverable.
5. Update docs/AI_PIPELINE.md, docs/TELEGRAM_BOT_ARCHITECTURE.md, docs/TEST_PLAN.md, docs/OPERATIONS_RUNBOOK.md, docs/SECURITY_MODEL.md, Arena docs and release docs whenever implemented behavior changes.
6. Distinguish proposed, implemented, tested, CI-passed, staging-deployed, staging-accepted, production-deployed and owner-accepted. Never claim one state from another.
7. Include the current GitHub URL to the Cline prompt and ChatGPT prompt in every Cline checkpoint/final response. The links must open the branch's current files, not stale local copies.
8. Do not let a new PR be considered ready while its canonical spec or either handoff prompt is stale.

### Required checkpoint output from Cline

Every milestone/deploy/success report must contain:
- What changed and why.
- Exact files changed.
- Branch, PR and commit link.
- CI workflow/run links and exact pass/fail outcome.
- Staging Worker version/deployment link if a deployment occurred.
- Actual benchmark/discovery cycle ID and evidence link if a run occurred.
- What is implemented vs tested vs deployed vs owner-accepted.
- Any resource/secret configuration the owner must do.
- Risks, known gaps and rollback status.
- The one next task.
- **Current prompt links:** Cline handoff and ChatGPT discussion prompt.

Do not ask the owner to search the repository for the prompt. Always provide the direct GitHub file link.

## 15. Current status and dated decision log

### Status matrix — 2026-11-28

| Item | State |
|---|---|
| Existing Model Arena | Implemented on main; staging deployment and authenticated feature acceptance must be re-verified. |
| Existing FreeModel adapter | Implemented on main; does not yet meet the complete SIE router/streaming/vision qualification requirement. |
| SIE architecture docs | Merged. D1 migrations 0001–0003 deployed; cycle admission and reservation ledger present, not a dispatcher. |
| Staging KV / Workflow / Cron | Not implemented. |
| SIE D1 registry migration | Not implemented. |
| Four-hour discovery | Not implemented. |
| 4-question smoke / weekly retest lifecycle | Not implemented as the SIE Autopilot cycle. |
| Full Gemini HIGH parity and vision qualification | Not implemented. |
| KV snapshot / shared router / gateway breaker | Not implemented. |
| Arena Autopilot UI | Not implemented. |
| Production FreeModel-only Queue integration | Not implemented; current production student generation still uses Gemini. |
| Production cutover | Not approved or deployed. |

### Decisions
- 2026-11-28: SIE Autopilot is the evolution/replacement of the existing Standard SSC Model Arena experience, not a parallel laboratory.
- 2026-11-28: Staging discovery/qualification uses a four-hour Cloudflare Cron that starts durable Workflow work; heavy inference is not run inline inside scheduled().
- 2026-11-28: Staging D1 is canonical qualification history; separate staging and production KV namespaces publish compact serving snapshots.
- 2026-11-28: Four-question 4/4 smoke is a shortlist gate only; full zero-margin Gemini HIGH parity is mandatory for production.
- 2026-11-28: Production student answer generation will be FreeModel-only after owner-approved cutover. There will be no Gemini fallback. All-FreeModel failure uses bounded Queue recovery and a controlled student-safe failure response.
- 2026-11-28: Gemini remains a staging benchmark reference only; do not remove unrelated Google Cloud, BRVIN/OCR or Owner Intelligence dependencies.
- 2026-11-28: Begin in Act Mode. Ordinary implementation, CI, merges and isolated staging deployment are authorized. After staging acceptance and soak, prepare and test the production integration. Only activation of the live student route requires final owner approval.

### Change log
- **2026-11-28:** Replaced the prior ambiguous “Gemini emergency runtime fallback” requirement with the explicit FreeModel-only production target and no-Gemini-fallback rule. Added distinct staging/production resource and deployment design, D1/KV division, four-hour Cron/Workflow lifecycle, identity quarantine, seven-day retest, smoke-vs-full-qualification distinction, gateway/model circuit separation, Queue terminal failure behavior, Silent Authority guardrails, production cutover gates and mandatory dual-prompt documentation updates.
- **2026-11-28:** This documentation update is on PR #422's documentation branch only. No code, Cloudflare resource, secret, deployment, production configuration or runtime behavior has changed.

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

Recovery uses an exact-account D1 preflight before migrations. A validation-only sentinel permits a main-push preflight without granting a PAT Actions write access.

[Preflight 46123105776](https://github.com/ashini-x/parmar-ai/actions/runs/46123105776) verified the expected account, staging D1 identity and zero-change write. The original run cannot be rerun with the fine-grained PAT. Recovery uses the unchanged Arena deployment workflow on a new Arena-only push explicitly declaring no Cron schedules. Do not activate or claim deployment until the migration ledger, pause state and login smoke are verified.

## Historical — Persistent Arena foundation verified (scheduler paused)

[Credential preflight](https://github.com/ashini-x/parmar-ai/actions/runs/46123105776) verified account and dedicated D1 identity and edit access with zero rows changed. [Recovery PR #429](https://github.com/ashini-x/parmar-ai/pull/429) left Cron schedules empty. The [guarded deployment](https://github.com/ashini-x/parmar-ai/actions/runs/46123746331) at `8c4a023` applied the migrations, deployed only `parmar-ai-arena-staging`, and passed the admin login smoke test. Independent D1 read: 0001, 0002, 0003 applied; paused=1, approved budget policies=0, cycles=0, reservations=0. Production deployment ID and version split unchanged. This accepts the foundation, not S1 dispatch or the full autopilot.

[Manual dispatch 46125995422](https://github.com/ashini-x/parmar-ai/actions/runs/46125995422) passed on main: dedicated D1 preflight only, zero rows changed, deploy skipped. Manual preflight is time-bounded; never use it as deployment acceptance.

PR #433 merged the exact-ID dispatch helper. The guarded Arena deployment and login smoke passed; no Workflow binding, inference or Cron was enabled. See the [live receipt and next S1 gate](CONTINUATION.md).

S1 control-only Workflow: Arena config binds `SIE_WORKFLOW` to `parmar-ai-arena-staging-sie`. Its inspection step closes only an admitted exact-ID cycle; a completed Workflow may return a failed cycle. It neither calls a provider nor qualifies a model. See [current runtime evidence](CONTINUATION.md).
