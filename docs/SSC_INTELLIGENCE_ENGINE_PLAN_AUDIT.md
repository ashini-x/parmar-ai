# SSC Intelligence Engine (SIE) — Architecture Discovery and Plan-Only Audit

> [!IMPORTANT]
> **Historical document — superseded as the active SIE handoff on 2026-11-28.** The current product requirements, Gemini 3.8 Flash HIGH parity gates, latency rules, Autopilot design and build sequence are in [SSC_INTELLIGENCE_ENGINE_AUTOPILOT_SPEC.md](SSC_INTELLIGENCE_ENGINE_AUTOPILOT_SPEC.md). The current copy-paste execution handoff is [SSC_INTELLIGENCE_ENGINE_CONTINUATION_PROMPT.md](SSC_INTELLIGENCE_ENGINE_CONTINUATION_PROMPT.md). Use this file only as the original dated, read-only discovery snapshot; do not follow its old plan-only prompt as the current task.


**Status:** Discovery brief for Cline. Not an implementation specification and not approval to modify production.  
**Created:** 2026-11-23  
**Repository:** `ashini-x/parmar-ai`  
**Baseline reviewed:** `main` at `99b2e26fe0048e20dd3695264cce742376db49b8`  
**Product area:** Student-facing Parmar AI / SSC General Awareness and General Studies  
**Primary constraint:** Deliver materially stronger SSC answers while keeping user-perceived latency at or below the current production baseline.

---

## 1. Why this document exists

The owner wants to explore an **SSC Intelligence Engine (SIE)**: a model-orchestration and answer-quality layer for Parmar AI that gives SSC aspirants access to advanced AI capability without requiring them to purchase expensive consumer AI subscriptions.

This is not simply a request to replace Gemini with Claude or to add more models to a sequential fallback list.

The product goal is to provide:
- Better factual accuracy and SSC-specific usefulness than generic free consumer AI experiences.
- Strong model selection based on repeatable SSC benchmark evidence, not vendor descriptions or model-name prestige.
- Reliable text and image-question support.
- Fast failure detection and failover.
- The same or lower time-to-first-useful-answer and end-to-end answer latency than the existing production system, subject to measured evidence.
- A safe, reversible rollout which does not degrade the existing student experience.

**Important:** “Better than free models” is a product ambition, not a claim already proven. The system must demonstrate this through fair, repeated, representative evaluations.

The immediate assignment for Cline is **read-only discovery and planning**. Cline must inspect the current repository and its connected FreeModel API catalogue, determine what is actually implemented and available, then produce an implementation plan and realistic latency/effort assessment. Do not implement anything during this task.

## 2. Owner's product and design intent

Treat these as the starting product requirements. Identify conflicts or missing evidence rather than silently changing them.

1. **Quality first:** Correctness, completeness and SSC relevance matter more than choosing the cheapest or fastest model.
2. **Preferred first-choice model:** Claude Sonnet 5.5 is the owner's preferred default candidate. It must still be checked against the live FreeModel catalogue, account-specific availability, required capabilities, health and repeated SSC benchmark evidence before any production promotion.
3. **Vertex baseline and fallback:** Production currently uses Vertex AI Gemini 3.8 Flash. Keep it available as the proven reference and fail-safe during the project.
4. **Intelligence qualification:** A model should enter the preferred production pool only after repeated, representative tests show that it is better than the Gemini 3.8 Flash baseline for the relevant SSC task family. A provider's marketing description, benchmark leaderboard or advertised “reasoning” capability is not enough.
5. **Subject-aware results:** History, Polity, Geography, Economy, Science, Static GK, Art & Culture, current affairs, conceptual reasoning and MCQs can have different model strengths. Avoid collapsing all model performance into one unsupported universal score.
6. **Text and vision:** For text-only questions, vision-capable models may also be eligible. For image questions, only models whose actual API capabilities support the required image input are eligible. The current Vertex image route must remain available for unsupported images or FreeModel payload limitations.
7. **Low-latency routing:** Make routing from local/cached capability, qualification and health data. Do not introduce an extra LLM call solely to decide which LLM should answer.
8. **Streaming and recovery:** Explore FreeModel streaming, early stall detection, circuit breakers and bounded fallback. A started stream is not a successful answer; a complete, valid AnswerPacket is still required.
9. **Verification:** Protect students from confident wrong facts. Prefer trusted source grounding or selective verification for high-risk/current facts over adding a second verifier LLM to every question.
10. **Production safety:** Build and prove the new system in isolated Arena staging first. No production code, runtime setting, secret, route, database or user-facing behavior may be changed as part of this Cline task.

## 3. Verified as-built production baseline (2026-11-23 review)

The facts below were checked against the repository and a read-only Cloudflare production Worker settings/deployment inspection on 2026-11-23. They are a starting snapshot, not a substitute for Cline's own re-check of current main and live deployment state.

### 3.1 Production provider and configuration

The live production Worker is named `parmar-ai`, deployed at 100% traffic. The latest deployment observed during this review was created on 2026-11-20 and used Worker version ID `5f6639a1-bdef-4560-8ee7-70e6814d7f61`.

The live plain-text production settings observed included:

| Setting | Observed value |
|---|---|
| `ENVIRONMENT` | `production` |
| `GEMINI_MODEL` | `gemini-3.8-flash` |
| `GEMINI_LOCATION` | `global` |
| `GEMINI_THINKING_LEVEL` | `HIGH` |
| `MAX_OUTPUT_TOKENS` | `1200` |
| `VERTEX_TIMEOUT_MS` | `25000` |
| `ENABLE_GOOGLE_SEARCH_GROUNDING` | `true` |

The production Worker settings inspection did not show a FreeModel binding among the relevant provider settings. The production route therefore remains Vertex Gemini; do not assume FreeModel Auto is already serving Telegram students.

The repository's `wrangler.jsonc` also shows:
- Cloudflare Worker `parmar-ai`.
- D1 binding `DB` to `parmar-ai-admin-prod`.
- Queue producer `QUESTION_QUEUE` to `parmar-ai-questions-prod`.
- Queue consumer: batch size 1, batch timeout 1 second, up to 10 retries, retry delay 15 seconds, dead-letter queue `parmar-ai-questions-dlq`, max concurrency 50.
- SQLite-backed Durable Object binding `JOB_DEDUPE`.
- Private BRVIN Service Binding `BRVIN_SERVICE`.
- Fatman/BRVIN retrieval configuration.

The checked-in production config currently states daily limit 10, burst limit 5 within 10 seconds. Cline must verify current live values and code defaults; do not use an older document's values if they disagree.

### 3.2 Current student request path

The current architecture should be traced from actual source. The known high-level path is:

1. Telegram webhook authenticates the update and validates the student message.
2. The Worker admits/deduplicates the question through the per-chat Durable Object and hands the job to Cloudflare Queues.
3. The Queue consumer claims the job using the Durable Object lease.
4. Google OAuth prefetch is started while independent student-profile and recent-conversation reads run.
5. Images are downloaded from Telegram where present.
6. For normal study mode, `generateGeminiAnswer()` calls Vertex Gemini 3.8 Flash with the production SSC system instruction, context and structured response schema.
7. Current-affairs questions may use Google Search grounding, depending on the existing classifier and configuration.
8. Fatman Mode retrieves authorised book passages and possibly scanned page images through the private BRVIN Service Binding, then passes the evidence to the Gemini generation path.
9. The AnswerPacket is parsed, validated and sanitized.
10. The packet is saved under the current Durable Object lease, learning-profile updates are attempted, and the final text or native Telegram quiz is delivered.
11. Usage and question analytics are recorded separately, usually in background work.

Read and verify at least:
- `src/index.ts`
- `src/ai/gemini.ts`
- `src/auth/google.ts`
- `src/core/job-store.ts`
- `src/telegram/api.ts`
- `src/telegram/progress.ts`
- `src/telegram/parallel-work.ts`
- `src/fatman/retrieval.ts`
- `src/config/env.ts`
- `wrangler.jsonc`
- `docs/TELEGRAM_BOT_ARCHITECTURE.md`
- `docs/AI_PIPELINE.md`
- `docs/TEST_PLAN.md`

### 3.3 Existing latency and UX optimisations to preserve

The production architecture already contains useful optimisations. Do not reimplement or remove them without proving a need.

- Durable Queue hand-off keeps model generation out of the webhook acknowledgement path.
- The per-chat Durable Object owns deduplication, quotas, job state, leases, profile and conversation context.
- Profile and recent-conversation reads are started in parallel.
- Google OAuth token prefetch is started alongside those reads and reused by Gemini.
- Telegram typing/progress edits are cosmetic and should not block generation or delivery.
- The Gemini request uses adaptive LOW/MEDIUM/HIGH thinking, bounded by the configured ceiling.
- Gemini uses structured JSON output with the shared `RESPONSE_SCHEMA`.
- When the partial-answer handler exists, production uses Vertex `streamGenerateContent?alt=sse`. The stream parser extracts the answer field after the text response mode is established; the complete structured packet still has to pass validation.
- Gemini currently allows up to three internal attempts for retryable failures, with exponential delay plus jitter between attempts.
- The configured ordinary Vertex timeout is 25 seconds per request. This is not a guaranteed end-to-end ceiling because retries/backoff and other stages can extend total time.
- The final valid AnswerPacket is persisted before delivery so retrying the same Queue job can reuse it.
- Profile/analytics failures should not prevent delivery of a valid answer.

Inspect exact conditions under which a progress handler is available; do not assume every invocation streams.

### 3.4 Existing image path

The production application already downloads Telegram images and sends them to Gemini as inline image data.

Source configuration currently defines:
- Maximum 5 photos per request.
- Maximum 7 MB per photo.
- Maximum 12 MB total across photos.
- Gemini image input types in the application contract: JPEG, PNG and WebP.

Cline must inspect actual file download, image conversion, validation and prompt construction code. Preserve legible text, mathematical signs, superscripts, subscripts, diagrams and answer choices.

### 3.5 Existing prompt and response contract

The production student-facing system instruction and `AnswerPacket` are important product behavior, not incidental implementation details.

The current FreeModel adapter already reuses the production `SYSTEM_INSTRUCTION`, `RESPONSE_SCHEMA`-derived JSON schema, parser and sanitizer. Preserve prompt parity and the canonical packet semantics unless a separate, explicitly approved prompt-quality change is made.

Do not silently change:
- Student-facing role and SSC scope.
- Language/tone behavior.
- quiz semantics or answer keys.
- `nextRevisionTopic` and learning-profile rules.
- Current-affairs/grounding behavior.
- Fatman/BRVIN source-grounding boundaries.
- Telegram rendering and delivery contract.

### 3.6 Current BRVIN/Fatman boundary

Normal Parmar AI questions do not automatically call BRVIN for every topic. Fatman Mode currently uses a private BRVIN Service Binding to retrieve authorised book evidence. The consumer application owns the LLM, prompt and final answer; BRVIN supplies authorised evidence.

Any proposed general SSC knowledge/retrieval layer must respect BRVIN ownership, trusted Service Binding identity, project grants, source provenance and existing retrieval acceptance gates. Do not make Qdrant or an M15 staging resource a production dependency. Do not silently switch the production BRVIN provider.

### 3.7 Existing observability

The code/logging and docs already identify stage measurements including:

- `queueWaitMs`
- `contextReadMs`
- `geminiGenerationMs`
- `answerPipelineMs`
- `firstPartialAnswerMs` (per Gemini attempt)
- `totalWebhookMs` and its admission/publish sub-stages
- end-to-end question `latencyMs`
- attempt duration, retryability, status and token usage

These measures are useful but not sufficient by themselves. In particular:
- `firstPartialAnswerMs` is not necessarily the time to a validated, semantically useful answer.
- provider TTFT is not the same as student-visible first useful content.
- model inference time is not total student wait time.
- Queue wait, image download, BRVIN retrieval and Telegram edit/send times must not be hidden inside one “model latency” number.

The first SIE task is to extract a safe baseline from existing telemetry and report p50/p90/p95 where sample volume supports it. Do not fabricate missing samples or call a small sample a production SLO.

## 4. Current Model Arena and FreeModel adapter

### 4.1 Arena isolation

The Standard SSC Model Arena is a protected staging-only evaluation surface. It is not the production student generation path.

At the checkpoint:
- Arena Engineer v2 and the bounded Auto-Router/telemetry change are deployed to `parmar-ai-arena-staging` Worker v18 at 100% traffic.
- Staging uses a dedicated D1 database `parmar-ai-arena-staging`.
- FreeModel and Vertex candidate answers use the same production-built SSC prompt and AnswerPacket contract.
- Blind judge randomization, rubric, tie policy and persistence must remain unchanged unless a separately approved benchmark-method change is proposed.
- Repeated representative benchmarks and authenticated Engineer v2 report acceptance were still pending at the last documented checkpoint. Re-check current status before relying on it.

Read:
- `docs/STANDARD_SSC_MODEL_ARENA_STAGING_HANDOFF.md`
- `docs/STANDARD_SSC_MODEL_ARENA_ENGINEER_SPEC.md`
- `docs/STANDARD_SSC_MODEL_ARENA_CONTINUATION_PROMPT.md`
- `src/ai/arena.ts`
- `src/ai/arena-persistence.ts`
- `src/ai/arena-engineer.ts`
- `src/ai/freemodel.ts`
- `wrangler.arena-staging.jsonc`
- `.github/workflows/arena-staging-deploy.yml`

### 4.2 Existing FreeModel adapter behavior observed in source

The adapter at the reviewed baseline:
- Uses `https://freemodel.in/v1` unless an override is configured.
- Has a model-catalogue cache TTL of 5 minutes per Worker isolate.
- Uses an 8-second catalogue-request timeout.
- Reads model ID, name/description/type, context window, capability strings and pricing from `GET /models`.
- Filters catalogue entries to `type === "chat"`.
- Uses a fixed `AUTO_ROUTER_MODEL_IDS` list in the current Auto-Router:
  - `claude-sonnet-5-5`
  - `claude-opus-5-5`
  - `deepseek-v3.2`
  - `kimi-k3`
- The preferred display order contains additional IDs, but the Auto-Router candidate list is a separate fixed list. Cline must verify the live account catalogue, not infer model availability from source constants.
- Sets an isolate-local cooldown after selected transient failures; this is not a globally shared health state.
- Sends non-streaming `/chat/completions` requests in the existing adapter; verify whether the currently connected API contract and account support stream events and cancellation.
- Sends plain text messages today; image content blocks are not implemented in this adapter.
- Converts the production Gemini response schema into an OpenAI-compatible JSON schema and validates/sanitizes the returned AnswerPacket.
- Uses a 15-second default per-model request timeout in the adapter.
- The staging-only Arena policy added in PR #418 sets a 15-second aggregate budget and an 8-second per-attempt ceiling for Auto mode. This caused a recent staging run to time out on Sonnet (8 seconds) and Opus (7 seconds), exhausting the budget before Kimi K3 could start.

A concrete recent test:
- Old baseline Arena run: `15b38702-753c-4a1d-bfc8-6e812625990d`.
- Repeated run on staging v18: `ff01f9d9-24cc-42c1-b010-ca3d7d55493c`.
- The new run's telemetry showed Claude Sonnet 5.5 timed out after 8 seconds, Claude Opus 5.5 timed out after the remaining 7 seconds, and Kimi K3 was never attempted.
- This demonstrates that a blunt cumulative timeout can prevent a viable candidate from being reached. It does not prove that Sonnet/Opus are generally unhealthy or that Kimi is generally better.

The Cline audit must investigate and explain the failure mechanism, not merely recommend increasing all timeouts or restoring the original sequential waits.

### 4.3 FreeModel account/API discovery required

Cline has a separately configured FreeModel API connection for its own coding-agent use. Use only the already configured local credential mechanism. Do not print, echo, copy into the repository, or place the API key in terminal transcripts, source, logs, issue comments or this report.

The plan-only audit should:
1. Re-check official/current FreeModel API documentation and the connected account's live `GET /v1/models` catalogue.
2. Safely enumerate available chat model IDs, context windows, capabilities, pricing and any returned availability/rate metadata.
3. Inspect individual model metadata only where the API supports it.
4. Confirm account-specific access for each candidate from safe API metadata. Do not assume a model in public docs is enabled for this key.
5. Verify exact support/semantics for:
   - `stream: true` and SSE event format.
   - final usage and finish reasons.
   - error frames and mid-stream failures.
   - abort/cancellation behavior and upstream billing implications.
   - `vision` capability and image payload content format.
   - maximum image count, per-image and total bytes, accepted MIME types.
   - JSON mode / structured outputs per model.
   - rate limits, concurrency, quota and model maintenance signals.
6. Record only safe model metadata in the final plan. Never expose the API key or credential source.

**Do not confuse the coding-agent model with a student-facing candidate model.** The owner's instruction is to run Cline in Plan Mode using its configured FreeModel API connection and the selected Opus 4.8 model. This is for repository analysis and planning only. It does not imply that an Opus 4.8 model is available to the student runtime or qualified for SSC answers.

If the selected Cline model is not exposed under that exact name in the connected setup, report the actual configured model and stop short of silently changing it.

## 5. SIE target architecture to evaluate (not pre-approved)

Cline must assess these components against the existing implementation and recommend the smallest architecture that meets the product goal.

### 5.1 Provider-neutral generation contract

Evaluate a narrow provider-neutral interface around the existing generation path. It should represent at minimum:
- provider and exact model ID;
- input modality and capabilities;
- validated `AnswerPacket`;
- usage and cost estimate with provenance;
- request/attempt timings;
- stream/attempt status and safe error category;
- grounding/retrieval metadata;
- cancellation handle / AbortSignal semantics.

Avoid copying the entire Gemini implementation into a generic framework. Preserve the current prompt builder, profile, source context, image handling, parser, sanitizer and student delivery unless a specific change is demonstrated.

### 5.2 Intelligence and qualification registry

Recommend how to represent offline benchmark evidence:
- global and subject/task-specific results;
- factual accuracy and independently verifiable answer keys;
- conceptual reasoning and completeness;
- SSC relevance and instruction following;
- AnswerPacket schema validity and quiz correctness;
- image-question performance;
- consistency across multiple runs;
- sample size, date, benchmark version, model version and confidence/uncertainty.

A candidate must beat the Gemini 3.8 Flash reference on repeated relevant tests, not one lucky run. Define a promotion/demotion policy with minimum evidence and confidence. Avoid arbitrary “intelligence scores” that conceal uncertainty.

The current blind judge uses Gemini 3.8 Flash, so discuss correlated-judge/model bias. Recommend independent factual gold sets, trusted source adjudication or human review where needed. Never describe model-generated judgments as independent human qrels.

The registry should be produced offline / in Arena. Do not run a judge or classifier LLM on every student request solely to calculate model rank.

### 5.3 Runtime health and circuit breakers

Evaluate health signals such as:
- successful valid completion rate;
- HTTP 429 / 5xx / 404 / authentication failures;
- network failures and timeouts;
- time-to-first-token (TTFT);
- stream idle gaps / stalls;
- complete-answer latency, including p50/p90/p95;
- malformed JSON, invalid AnswerPacket and truncation rate;
- recovery after cooldown / half-open probe.

A model may be highly capable but temporarily unhealthy. Keep **quality qualification** and **runtime health** as separate dimensions.

Recommend a shared or suitably consistent health-state design for Cloudflare Workers, whose module-level Maps are isolate-local. Compare D1, KV, Durable Objects, Cache API or other existing platform primitives, but do not place a slow cross-service read in every hot-path request without latency evidence. Consider local cache plus asynchronous shared updates. Define outage and stale-state behavior.

### 5.4 Low-latency routing policy

The owner prefers Claude Sonnet 5.5 as the first-choice candidate, conditional on qualification and live availability.

Evaluate a policy with:
- eligibility derived from request modality and live model capabilities;
- only benchmark-qualified candidates in the preferred pool;
- Sonnet as preferred first choice when eligible and healthy;
- dynamic next-best eligible candidate rather than the current fixed blind fallback order;
- Vertex Gemini 3.8 Flash as the established fallback;
- local/cached health and model registry for the hot path;
- an explicit total latency budget with per-attempt budgets derived from measured per-model distributions;
- rapid rejection of known-bad models through circuit-breaker state;
- no catalogue fetch, health probe or extra LLM router call on every student request.

Do not choose fixed TTFT or idle thresholds without evidence. Derive defaults from per-model warm/cold distributions and validate under load.

Explain how the system avoids the failure seen in Arena run `ff01f9d9-24cc-42c1-b010-ca3d7d55493c`: two sequential timeouts consuming the full budget before another candidate is attempted.

### 5.5 Streaming, fallback and optional hedging

Inspect the current Gemini SSE parser and the FreeModel streaming API independently.

The plan should distinguish:
- provider accepted the request;
- first network byte / first SSE event;
- first model content token;
- first semantically useful text;
- first student-visible partial text;
- complete valid AnswerPacket and final Telegram delivery.

A stream may begin then stall, fail, truncate or contain malformed JSON. A partial draft is not a successful result. Preserve the complete AnswerPacket validator as the final success gate.

Evaluate:
- parsing OpenAI-compatible SSE events safely;
- incremental extraction of the `answer` field from a streamed JSON object, if reliable;
- whether incomplete text should be shown to a student or only a truthful progress state should be updated;
- aborting the upstream request after timeout/fallback;
- safe handling of errors after a stream has begun;
- stream inactivity thresholds based on measured distributions;
- optional hedged requests only if p95 improvement justifies duplicate cost and concurrency.

Do not fan out to two or more models for every question by default. If hedging is proposed, start it only after a measured latency threshold and accept only a completed, validated packet. Cancel losers and investigate whether cancellation actually stops provider compute/billing.

### 5.6 Text versus image routing

For text-only questions, a model with vision capability may still be eligible; vision support should not be treated as a penalty or exclusion.

For image questions:
- require verified `vision` capability and the exact supported content format;
- check the candidate's actual per-image and aggregate size constraints;
- preserve the current Telegram maximums or explicitly design a safe compatibility path;
- keep Vertex as fallback when image size, MIME type, image count or provider support is incompatible;
- consider the current Fatman/BRVIN scanned-page images and source-bound document context, not only an ordinary student photo;
- never resize/downsample study images without proving text, equations and diagram fidelity is preserved.

The plan must show the image data flow through Telegram download → internal image representation → provider payload → AnswerPacket validation.

### 5.7 Factual reliability / verification layer

Do not add a second model call for every question by default; that would likely hurt latency and cost.

Evaluate targeted modes:
- current-affairs facts: preserve or improve trusted live grounding;
- questions where source material is available: use authorised BRVIN/Fatman evidence with the existing trust boundary;
- objective factual claims: optional deterministic checks against a curated, versioned reference dataset where available;
- high-risk/ambiguous answers: selective second-source or verifier workflow only if the extra latency is justified;
- ordinary low-risk concepts: retain the single-generation path unless benchmark evidence supports more.

The verifier must not invent citations, treat model confidence as proof, or silently overwrite an answer without a clear validation policy. Define abstention behavior when evidence is insufficient.

### 5.8 Cost and quota guardrails

The product is intended to be accessible to SSC aspirants. Analyse actual FreeModel plan limits, per-model rates, account concurrency/rate limits, and provider-specific token accounting. Don't make pricing or remaining-quota claims based on stale screenshots or estimated cost fields.

Compare:
- one primary request plus serial fallback;
- selective hedge;
- vision requests;
- selective verification;
- model-specific output-token behavior.

Cost optimization must not silently lower the minimum quality threshold.

## 6. Non-negotiable boundaries for this audit

**This Cline session is Plan Mode / read-only.**

- Do not edit, create, delete or rename files.
- Do not run formatters that write files.
- Do not change branches, commit, push, create a PR or merge.
- Do not run migrations or mutate D1, KV, Durable Objects, Queues, R2, AI Search, Qdrant or any production/staging resource.
- Do not change Cloudflare Worker variables, secrets, routes, versions, deployments, traffic splits or bindings.
- Do not change Google Cloud IAM, APIs, service accounts, Vertex settings or credentials.
- Do not generate real student answers or run billable inference tests unless separately approved later.
- Read-only source inspection, Git history, CI/workflow inspection, safe configuration metadata checks and FreeModel catalogue GET requests are allowed.
- Never print, reveal, copy or store API keys, private keys, OAuth tokens, passwords, cookies, Telegram IDs, student message bodies, raw user data or secret environment dumps.
- Do not weaken authentication, CSRF, rate limits, prompt scope or AnswerPacket validation.
- Do not alter production student prompts, model, quotas, user profiles, analytics, retry behavior or Telegram delivery.
- Do not treat the Arena's 15-second / 8-second staging limit as the target production policy. It was a bounded experiment and its latest observed run failed before Kimi was attempted.
- Do not assert that Sonnet 5.5, Opus, Kimi or any model is better than Gemini until repeated evidence supports it.
- Do not propose a production cutover as part of the audit. A future cutover requires a separate owner approval after isolated staging acceptance.

If Plan Mode cannot guarantee read-only behavior for a proposed tool, do not invoke that tool.

## 7. Required Cline workflow

Use the model already configured in Cline for this planning session: the owner's selected **Opus 4.8 through FreeModel API**, in **Plan Mode**. The API connection is for Cline's repository analysis, not a reason to create or modify the student's provider runtime.

1. Verify repository root and working tree. Do not discard or modify user changes.
2. Read `AGENTS.md` and nested repository instructions before proceeding.
3. Re-check latest `main`, recent commits, open PRs, branches and deployment workflows. Confirm whether this brief is still current.
4. Read all source/docs listed above plus relevant tests, release workflows, configuration and telemetry code.
5. Trace the exact normal text path, image path, current-affairs grounding path and Fatman/BRVIN source-grounded path.
6. Trace the Arena path separately. Clearly label code that is staging-only versus code used by production students.
7. Inspect current production Worker deployment/configuration using read-only access. Verify current model, timeouts, Queue settings, bindings (names/types only), traffic, routes and current version. Never read secret values.
8. Inspect FreeModel docs and the connected account's `/v1/models` metadata using its existing secure credential handling. Report live model IDs/capabilities, not guesses.
9. Extract latency telemetry distributions where safe, with sample count, time window, workload category and confidence/limitations. If logs/analytics are inaccessible, say precisely what is missing and where it is stored.
10. Assess the target architecture in Section 5, propose the smallest viable design and compare alternatives.
11. Produce a staged work breakdown, file-by-file impact map, tests, security/cost risks, latency budget and rollback strategy.
12. Stop. Do not enter Act Mode or perform any implementation.

## 8. Required output from Cline

Return one complete architecture and implementation plan with these sections:

### A. Executive conclusion
- What already exists and can be reused.
- What is genuinely missing.
- Whether the target can realistically meet same-or-lower latency.
- The largest technical and operational risks.

### B. Verified as-built diagram
- Production request flow for text, photo, current affairs and Fatman/BRVIN.
- Separate Arena/staging flow.
- Provider invocation, prompt builder, streaming, validation, retries, persistence and delivery boundaries.
- File paths and exact line references for every key claim.

### C. Current FreeModel model/capability inventory
- Live account-accessible models and exact IDs.
- Text, vision, streaming, JSON/structured output, reasoning/tools capability fields.
- Context and payload limits, pricing and account/rate/quota constraints where confirmed.
- Mark unsupported/unverified fields explicitly.
- No secrets in output.

### D. Latency baseline and target
- p50/p90/p95 for Queue wait, context, image download, provider TTFT, first useful student-visible text, complete valid AnswerPacket, retrieval, Telegram delivery and end-to-end.
- Separate text, photo, current-affairs and Fatman workloads.
- Number of observations and date range for every statistic.
- Distinguish measured numbers, estimates and unknowns.
- Recommend target budgets and per-model timeout/hedge policies only with supporting distributions.
- Explain how the system could meet or beat the existing baseline without extra per-question LLM calls.

### E. SIE architecture options
Compare at least:
1. Minimal provider abstraction + cached qualified model registry + health-aware sequential routing.
2. The above plus SSE streaming and stall-triggered fallback.
3. Optional measured hedged requests for p95.
4. Selective factual verification/retrieval.

State which are required for v1, which are later optimisations and which should be rejected.

### F. Quality and model-promotion protocol
- Benchmark dataset and stratification.
- Repeated run design and confidence.
- Judge bias and independent factual verification.
- Subject/task scores and vision test coverage.
- Promotion, demotion and fallback rules.
- How to compare with actual free consumer assistants without unsupported claims.

### G. File-by-file work estimate
For each proposed change, identify:
- exact source/config/test/doc files likely to change;
- new modules or schemas if needed;
- dependency on another milestone;
- relative effort (S/M/L) and an estimate in engineer-days with assumptions;
- regression risks and test evidence.
Do not make edits.

### H. Rollout and rollback plan
- isolated Arena staging first;
- no production mutations during discovery;
- shadow/controlled canary design;
- feature flags and fail-safe to the current Vertex path;
- measurable promotion/rollback thresholds;
- separate approval gates.

### I. Unresolved questions and decision register
List only decisions that genuinely require owner input. Do not ask for information already present in code, docs, API catalogue or connected infrastructure.

### J. Recommended implementation sequence
A small, dependency-ordered milestone sequence with measurable acceptance criteria.

## 9. Latency acceptance principles

The owner explicitly requires **the same latency or less**, not a quality improvement that makes the student wait substantially longer.

At minimum, treat these as separate student-experience objectives:
1. Time to first useful answer content.
2. Time to complete, validated AnswerPacket and final Telegram delivery.

Compare distributions, not one run or arithmetic averages. A quality/latency improvement must be demonstrated on matched workloads, with separate text/image/current-affairs/Fatman classes.

A suggested acceptance direction is:
- p50 and p95 time to first useful content no worse than the production baseline;
- p50 and p95 complete-answer latency no worse than the production baseline;
- no regression in successful completion rate or validated AnswerPacket rate;
- material improvement in factual accuracy/SSC usefulness on repeated matched benchmarks;
- cost per successful answer within an owner-approved ceiling.

These are proposed acceptance principles, not yet numerical SLOs. Cline should calculate feasible budgets only after measuring the baseline and accounting for sample quality.

Do not hide a slow model behind early streaming if the complete answer takes longer. Do not call the first token “first useful answer” without checking it. Do not compare only provider inference time while ignoring queue wait, image download, retrieval and Telegram delivery.

## 10. Historical copyable Cline Plan Mode prompt (superseded)

Paste the following into Cline after opening this repository. Select the configured **Opus 4.8 / FreeModel API** model and enter **Plan Mode** before submitting it.

---

> We are performing a READ-ONLY architecture discovery and feasibility audit for the SSC Intelligence Engine (SIE) in `ashini-x/parmar-ai`.
>
> Read `docs/SSC_INTELLIGENCE_ENGINE_PLAN_AUDIT.md` completely first, then read `AGENTS.md`, its applicable nested instructions, and every source/document listed in the brief. You must independently verify all claims against the latest main branch, current code, tests, workflows and live read-only configuration. Treat this document as a dated starting snapshot, not unquestionable truth.
>
> **Use the Cline model already selected for this session: Opus 4.8 through the configured FreeModel API connection. Stay in PLAN MODE for the entire task.**
>
> Our product objective is to provide substantially stronger SSC-focused answers for students who cannot afford paid consumer AI subscriptions, while keeping time to first useful answer and end-to-end validated answer latency at or below the current production baseline.
>
> The owner's preferred first-choice student model is Claude Sonnet 5.5, subject to live account availability, required text/vision/streaming/JSON capabilities, health and repeated SSC benchmark qualification. Vertex Gemini 3.8 Flash is today's production baseline and must remain the fail-safe. Do not presume any candidate is better based on model name or vendor claims.
>
> Investigate the existing production Telegram Queue/DO/context/Gemini streaming/image/AnswerPacket/grounding/Fatman paths, the separate Arena/FreeModel adapter, and the actual live FreeModel model catalogue. The catalogue check must use the existing secure Cline credential configuration; never expose credentials. Do not confuse Cline's Opus 4.8 coding model with a student-facing model candidate.
>
> Explicitly explain how to avoid the current Arena problem where Sonnet timed out for 8 seconds, Opus consumed the remaining 7 seconds, and Kimi never started. Evaluate cached health, cross-isolate circuit breakers, real FreeModel SSE semantics, stream inactivity, JSON/AnswerPacket validation, dynamic candidate eligibility, image-capable routing, selective source verification, optional hedging and provider cancellation. Derive timeouts from measured model distributions rather than arbitrary constants.
>
> Measure or safely extract production p50/p90/p95 latency for queue wait, context reads, image downloads, provider TTFT, first useful content, complete valid AnswerPacket and Telegram delivery, separated by text/photo/current-fact/Fatman mode. State sample counts and limitations; do not invent missing data. If direct telemetry access is unavailable, identify the precise blocker and propose a measurement plan.
>
> **Hard boundary: this task is plan-only. No file edits, no scripts/formatters that write, no branch changes, commits, pushes, PRs, migrations, D1/KV/DO/Queue/R2/Search/Qdrant writes, runtime setting or secret changes, Worker deployments, traffic changes, IAM modifications, or billable inference tests.** Read-only repository and metadata inspection is permitted. Never print credentials, student data or full private message bodies. If a tool may mutate state, do not use it.
>
> Produce all outputs A–J from Section 8 of the brief, including the as-built diagrams, model capability inventory, measured latency baseline, smallest viable SIE architecture, file-by-file impact and realistic work estimate, tests, staged rollout, rollback and unresolved owner decisions.
>
> Stop when the plan is complete. Do not switch to Act Mode or implement anything. Wait for separate explicit owner authorization before any code or infrastructure action.

---

## 11. Original document maintenance note (superseded)

Update this brief when a future approved SIE implementation changes actual provider routing, model capabilities, health storage, image support, verification, latency telemetry, staging resources or production rollout status.

When implementation is later authorized:
- keep this discovery brief as the original planning record;
- create/update a separate implementation specification and acceptance ledger;
- update `docs/AI_PIPELINE.md`, `docs/TELEGRAM_BOT_ARCHITECTURE.md`, `docs/TEST_PLAN.md` and the relevant runbooks when source-of-truth behavior changes;
- preserve the Arena staging handoff and Engineer history;
- never record secrets or student personal data.

**Historical decision (2026-11-23):** this document originally requested a read-only plan-only audit. That task framing is superseded by the 2026-11-28 SIE Autopilot specification and continuation prompt linked at the top. Current implementation status must be read from those canonical documents and current GitHub evidence.
