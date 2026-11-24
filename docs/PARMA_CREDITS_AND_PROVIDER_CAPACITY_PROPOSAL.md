# ParmarthAI Credits and Provider Capacity Control — Engineering Proposal for Independent Review

**Status:** DRAFT — DISCUSSION / RED-TEAM REVIEW ONLY  
**Decision status:** Not approved, not implementation-ready, and not a production specification  
**Repository:** ashini-x/parmar-ai  
**Baseline inspected:** main at 8a98a33a58019ad61f1ad1f9650a98d15684618b (2026-11-23)  
**Prepared:** 2026-11-24  
**Audience:** Owner, Opus 4.8 through Cline, future implementation engineer

> This document records the current proposal and unresolved constraints. It intentionally does not freeze the design. Opus must challenge the assumptions, inspect the actual repository and provider documentation, identify unworkable trade-offs, and return a stronger proposal. Do not implement this document as written without separate Owner approval.

---

## 1. Executive brief

The Owner is considering replacing a simple daily-question allowance with an internally defined ParmarthAI credit system. ParmarthAI would create and manage its own credit units independently of FreeModel's subscription token allowance.

The Owner must be able to issue any quantity of internal credits through an owner-only Admin Panel action, including discretionary bonus grants for useful feedback, confirmed bug reports, service compensation, referrals, onboarding and other legitimate reward scenarios. Credit issuance must not require purchasing or adding FreeModel tokens.

Students would spend internal credits according to an Owner-controlled pricing policy. The policy could charge a fixed amount per operation or use a calculation/ratio based on the operation's expected or actual workload. The internal unit is not a provider token and has no 1:1 conversion rate to FreeModel tokens.

A second, equally important objective is provider-capacity visibility. By looking at the Admin Panel, the Owner must understand actual/estimated FreeModel consumption, remaining monthly capacity, expected exhaustion date, whether additional capacity should be purchased, how much to purchase and how urgently.

The most restrictive product constraint is latency:

**Do not make the production student experience slower. The Owner says that even a 1 ms increase would cancel the plan.**

Interpret this as a hard non-regression gate, not as permission to add a small delay. No design should be called latency-neutral merely because it introduces no new external HTTP call. Additional synchronous computation or storage work can still add latency. If synchronous enforcement cannot satisfy the requirement, the correct recommendation may be to keep the system in shadow-only accounting until the Owner explicitly accepts a trade-off.

This proposal is not a final architecture. It asks Opus to investigate competing designs and recommend whether the goal is feasible.

## 2. Owner-stated requirements and constraints

Treat these as the current requirements for review:

1. ParmarthAI owns its own internal credit currency. Internal issuance is not linked to, deducted from, or constrained by the FreeModel token balance at the moment of issuance.
2. The Owner can issue credits at will from a protected Admin Panel. Grants must support a reason, source, audit trail and optionally an expiry.
3. The pricing engine is controlled by the Owner. It can calculate consumption by question/operation, using a fixed tariff, a ratio, a weighted formula or a stronger model proposed by Opus.
4. The student's wallet is independent for each Telegram bot/product. ParmarthAI is a standalone bot. Do not share balances, top-ups, grants or transactions between ParmarthAI and another bot. If multiple bots ever use a common Worker, storage or account, isolation must still be enforced by an explicit bot/deployment scope.
5. The Owner needs a provider-capacity purchasing dashboard that answers: how much FreeModel capacity remains, how fast it is being consumed, when it is likely to run out, and how much additional capacity should be purchased to avoid interruption.
6. Preserve the existing student question pipeline, answer quality, model routing, retries, Queue behavior, Telegram delivery, and current latency characteristics.
7. Do not add a new synchronous network hop, external API call, D1 query/write, Durable Object RPC, Queue hop or other blocking service call to the question path unless Opus proves it is unavoidable and the Owner separately accepts it.
8. No production deployment, production schema mutation, billing action, model switch or live student experiment is authorized by this review.
9. This is a proposal-strengthening exercise. Opus may reject, replace or substantially redesign any proposed component.

## 3. Current repository facts observed — verify again before design decisions

The following observations were made from main at the baseline commit above. They are a starting inventory, not a substitute for Cline's own live checkout and deployed-state investigation.

### 3.1 Product and runtime

The repository is ashini-x/parmar-ai. ParmarthAI is the SSC GA/GS Telegram tutor. Its runtime uses Cloudflare Workers, a SQLite-backed Durable Object namespace, Cloudflare Queues, D1, Telegram Bot API and Google Vertex AI/Gemini. Parmar-specific features include student profile/context, quiz generation, photo handling and optional Fatman/BRVIN knowledge mode.

The current high-level architecture and detailed runtime documentation are:
- ARCHITECTURE.md
- docs/TELEGRAM_BOT_ARCHITECTURE.md
- docs/AI_PIPELINE.md
- docs/DATA_MODEL.md
- docs/DATA_GOVERNANCE.md
- docs/SECURITY_MODEL.md
- docs/OPERATIONS_RUNBOOK.md
- docs/TEST_PLAN.md
- docs/RELEASE_PROCESS.md
- docs/REPOSITORY_MAP.md
- docs/DOCUMENTATION_POLICY.md

The detailed Telegram architecture explicitly says that source code and deployed Worker configuration are authoritative, and that quota/deduplication belongs in the existing Durable Object transaction. It also describes per-bot isolated infrastructure when creating another standalone Telegram bot from the reusable architecture.

### 3.2 Current webhook and admission path

The Worker entry point is src/index.ts.

The existing getJobStore(env, chatId) helper resolves the JOB_DEDUPE Durable Object by the student's private Telegram chat ID. The question ingress path:
- authenticates the bot webhook;
- handles acknowledgement and typing feedback;
- performs suspension/mode preflight;
- calls the existing Durable Object begin action;
- publishes the accepted job to QUESTION_QUEUE;
- returns after successful Queue publication;
- schedules non-critical state/typing hand-off and analytics work using the existing background mechanisms.

The Durable Object admission implementation is in src/core/job-store.ts, especially beginJob(). It handles duplicate protection, daily/burst admission and pending job creation inside a storage transaction. The D1 unlimited-access entitlement check happens before that transaction.

The Queue consumer lives in src/index.ts and claims the job through the existing Durable Object before context loading and generation. It then calls the current generation path and delivers the validated answer through Telegram.

The existing DO storage is per chat. Job keys include botConnectionId and update ID, but the current rate metadata key is not bot-prefixed. This means job identity and quota identity are not necessarily scoped in the same way. Verify this carefully before proposing any multi-bot wallet or quota key.

### 3.3 Current D1 and operational boundaries

src/analytics/db.ts contains the D1 schema and runtime analytics initialization. D1 is used for users, question and event analytics, provider-usage attempts, bot registry/access overrides, admin controls and other admin features. It is not the authoritative source for active job state or the existing per-chat operational quota counter.

The production Wrangler configuration is wrangler.jsonc. At the inspected baseline it binds:
- D1 database: parmar-ai-admin-prod
- Durable Object binding: JOB_DEDUPE, class JobDedupe, SQLite storage
- Queue producer/consumer: parmar-ai-questions-prod
- Dead-letter Queue and other runtime bindings/configuration

At the inspected main revision, wrangler.jsonc explicitly sets DAILY_QUESTION_LIMIT to 10 and BURST_QUESTION_LIMIT to 5 with BURST_WINDOW_SECONDS 10. The fallback in job-store.ts also defaults DAILY_QUESTION_LIMIT to 10. However, the older locked docs/TELEGRAM_BOT_ARCHITECTURE.md records a daily limit of 20. This is a documentation/config discrepancy that Cline must reconcile against deployed Cloudflare configuration and current release state; do not silently choose either value.

The current job-store deletion path deliberately removes study state while preserving a narrow set of operational quota metadata. Financial or purchased-credit state must not accidentally be deleted by a study-data deletion operation. A ledger requires an explicit retention, portability, privacy and deletion policy.

### 3.4 Current provider path and FreeModel status

At the inspected main revision:
- Production Telegram queue processing in src/index.ts calls generateGeminiAnswer() from src/ai/gemini.ts.
- src/ai/freemodel.ts contains a FreeModel OpenAI-compatible API adapter used by the Standard SSC Model Arena.
- src/config/env.ts describes FREEMODEL_API_KEY as an Arena/staging-only secret.
- The FreeModel adapter already reads usage values such as prompt_tokens, completion_tokens and total_tokens from completion responses. It also derives estimated per-model cost when catalogue pricing is available.
- FreeModel adapter behavior includes model-catalogue retrieval/cache, model timeouts, retry/failover behavior and an HTTP 402 insufficient-allowance error path.
- The current production student Telegram flow has not been proven to use FreeModel at this baseline.

Consequently, existing production Gemini usage analytics cannot be represented as real FreeModel monthly consumption. Arena FreeModel usage is useful for controlled estimates and model comparisons, but it is not the same as actual production traffic. A future FreeModel production migration must explicitly instrument every billable provider attempt and reconcile against provider records.

Cline must inspect the full implementation and current production state rather than relying on this summary.

## 4. Concept: internal ParmarthAI credits

Use a working name such as Parmar Credits (PC) only for discussion. Naming is not final.

The currency is an internal unit of account for ParmarthAI services. Its nominal supply can be increased by the Owner or authorized grant engine. Creating units does not create inference tokens, provider capacity or a guarantee that the service can fulfil every possible redemption during provider outages.

Illustrative scenarios:
- Owner awards 500 credits to a student who submits a confirmed high-value bug report.
- A student receives a one-time onboarding grant.
- A referral reward is issued after its eligibility conditions are verified.
- A subscription payment adds an allocation.
- A Daily Pass issues temporary capacity for a defined period.
- A support incident triggers an apology/compensation grant.
- A confirmed duplicate or failed generation releases/refunds a reservation.
- A campaign issues grants to a cohort.

The Owner should be able to issue a grant even when FreeModel's remaining monthly provider allowance is low. This must not cause the student to bypass the actual provider-capacity guard when trying to use the credits.

### 4.1 Separate internal issuance from provider consumption

Keep three accounting dimensions separate:

A. Internal credits:
- granted;
- purchased (only after a verified payment, once paid products are approved);
- reserved;
- captured/consumed;
- released/refunded;
- expired;
- reversed/adjusted.

B. Provider usage:
- model/provider;
- request and attempt identity;
- input and output tokens;
- total tokens;
- cached/reasoning/image tokens where exposed;
- response status and billable status;
- request timestamp and subscription period;
- actual or estimated provider charge where available.

C. Provider capacity:
- monthly subscription allowance;
- allowance period start/end/reset;
- provider-reported usage/remaining quota, if an authenticated documented API exists;
- internally observed usage;
- reconciliation offset/last verified time;
- projected future usage and safety reserve.

Do not convert one dimension directly into another or assume a universal credit-to-token ratio. Pricing policy may use measured provider cost as one input, but the student credit is still a ParmarthAI-defined unit.

### 4.2 Wallet display and source-specific allocation

The student can see one combined available-credit balance, but Opus should evaluate whether internal accounting should preserve source buckets:
- free/daily allowance;
- subscription allowance;
- Daily Pass;
- purchased top-up;
- promotional/feedback/referral grants;
- support compensation.

Separate source buckets make expiry, refunds, payment reconciliation, promotion analysis and accounting much safer. This is a candidate, not a frozen requirement. The Owner has not yet approved whether source buckets should affect spending priority or only audit/expiry.

No cross-bot balance sharing or transfer is allowed. No peer-to-peer transfer, cash withdrawal or conversion to provider tokens is intended.

### 4.3 Pricing policy alternatives to compare

Opus must rigorously compare at least these approaches:

**Option A — Fixed operation tariff**
- Standard doubt costs a predictable fixed number of PC.
- Follow-up, photo doubt, deeper analysis, quiz generation and other operations have their own tariff.
- Easy to explain and measure; a long or unusually expensive answer may cost the same as a short one.

**Option B — Estimated-workload ratio**
- A pricing function estimates the work before generation based on operation type, selected model, prompt/context size, photo/quiz complexity and configured weights.
- The system reserves an estimated amount, then settles or releases the difference after actual usage is observed.
- Must avoid a surprising final price and avoid requiring a provider-token count before generation.

**Option C — Hybrid tariff**
- Each operation has a base price plus bounded, pre-declared complexity tiers or a bounded usage adjustment.
- Use when input/context size, requested quiz count, image count or model tier materially changes cost.
- Student sees the maximum or predictable price before sending, not a surprise debit.

Opus may recommend another approach. It must explain how pricing works before the provider response exists, what happens if the final model differs due to failover, how to charge for retries, and how to protect students from price volatility.

Example prices must be labelled illustrative, not adopted:
- Standard doubt: 4 PC
- Follow-up: 1 PC
- Deep Solve: 12 PC
- Photo doubt: 8 PC
- 10-question quiz: 10 PC
- 25-question quiz: 20 PC

### 4.4 Ledger integrity and transaction lifecycle

The candidate accounting model is an append-only ledger with a derived wallet balance. Never edit historical transactions to rewrite an error; use compensating transactions.

A robust request lifecycle should consider:
1. A unique request is accepted.
2. The correct bot-specific wallet and pricing version are identified.
3. The maximum/estimated credit amount is checked and reserved atomically.
4. The same request ID/idempotency key prevents duplicate reservation on Telegram webhook retries.
5. The existing Queue and job retry lifecycle remains authoritative for job state.
6. On successful generation, the reservation is captured according to the approved billing rule.
7. On final generation failure or an invalid response, unused reserved credits are released.
8. A temporary Telegram delivery failure should not charge a second time or lose the already generated answer. Define precisely whether a usable persisted answer is chargeable when Telegram delivery needs retry.
9. Crash recovery and Queue redelivery must never duplicate a capture, refund or grant.
10. Expiry, reversal, manual adjustment and account deletion must preserve accounting invariants and audit requirements.

No balance may go negative from a concurrent request race. No reservation may be captured twice. No retry may re-charge a request already settled.

## 5. The latency constraint is a primary architecture gate

This is not a normal optimization preference. It is the hard constraint that may make some otherwise sound wallet designs unacceptable.

### 5.1 Existing latency-sensitive path

The current question path already has a call to the per-chat JobDedupe DO for begin/admission and a later DO claim in the Queue consumer. The same Durable Object stores the job state and rate counters. The Worker awaits Queue publication before responding that the question is queued.

Non-critical analytics and other work are sometimes scheduled using ctx.waitUntil. The current provider usage recording after generation is already scheduled as background work in the consumer rather than being awaited before answer delivery.

See:
- src/index.ts
- src/core/job-store.ts
- src/analytics/db.ts
- docs/TELEGRAM_BOT_ARCHITECTURE.md

### 5.2 Prohibited changes unless disproven and approved

Do not casually add any of the following to the synchronous webhook path:
- an additional Durable Object namespace lookup/fetch;
- a dedicated wallet service or RPC;
- a new D1 read or write;
- a provider account-balance HTTP request;
- an external pricing service;
- a new Queue round trip before existing Queue publication;
- an additional model call or model catalogue lookup;
- serial analytics work that previously ran in the background;
- a database transaction that blocks response completion when the existing logic did not;
- a new awaited configuration fetch;
- any extra processing before the first acknowledgement or before /start welcome delivery.

Do not put provider-capacity monitoring on the student request path. Provider monitoring belongs in Admin-only read flows, scheduled reconciliation or asynchronous metering.

### 5.3 Candidate designs Opus must compare

**Candidate 1 — Shadow-only metering first**
- Calculate hypothetical PC charge from the final operation and usage metadata.
- Add the calculated metric to the existing asynchronous usage/accounting write where possible, rather than creating a second network write.
- Run the projection outside the response-critical path.
- Do not block, reject or debit student questions yet.
- This is the strongest initial candidate for protecting current student latency, but it does not enforce a spendable balance.

**Candidate 2 — Co-locate wallet state within the existing JobDedupe DO**
- Do not introduce another DO namespace or Worker RPC.
- Evaluate bot-scoped wallet keys/state inside the existing per-chat JobDedupe object.
- Potentially combine balance check/reservation with the current begin transaction, or with the existing claim operation. Compare the latency and correctness implications of both positions.
- Use a bot/deployment scope in wallet identity. Never assume Telegram user ID alone is enough to isolate different bots.
- Review key growth, DO storage/transaction characteristics, contention, actor hot spots, alarms, retention and deletion behavior.
- This avoids a new network hop but adds storage/computation to a synchronous operation. It is therefore not automatically latency-neutral.

**Candidate 3 — Separate wallet DO**
- Assess it only as a comparison/control case.
- It is likely to introduce an additional RPC in the student path if admission needs a synchronous credit check.
- Do not choose it merely because it is cleaner in isolation. It conflicts with the no-new-hop requirement unless an alternative is proven.

**Candidate 4 — Post-generation asynchronous settlement**
- Meter and debit after generation without delaying the webhook response.
- Evaluate race conditions, overspending, concurrency, duplicate questions, account balance checks and crash recovery.
- It may preserve webhook response latency but can still delay answer delivery if settlement is awaited before Telegram delivery.
- If settlement is entirely asynchronous, there is a window where a student may use more service than their balance permits. Explain whether that is acceptable and how to bound it. Do not present it as strict pre-paid enforcement without solving that problem.

**Candidate 5 — Other architecture proposed by Opus**
- Explore in-memory caching, local admission, precomputed grants, durable reservations, co-located ledgers or other approaches only with explicit crash/restart/race analysis.
- Never mistake a warm in-memory cache for durable financial truth.
- If the latency and correctness constraints cannot both be met, say so and recommend the safe compromise rather than hiding the conflict.

### 5.4 Required latency evidence

Opus must define a rigorous plan that compares baseline and candidate builds using the same traffic shape, production prompts, same model/provider, same deployment class, comparable load and equivalent observability.

At minimum measure:
- webhook authentication and admission stages;
- existing DO begin duration;
- total webhook time until successful Queue publication/response;
- Queue wait time;
- Queue consumer claim duration;
- time from claim to provider request start;
- provider generation time;
- time to final Telegram answer delivery;
- P50, P90, P95, P99 and tail/max distributions;
- errors, retries, queue depth and provider rate-limit pressure.

Separate request-visible latency from ctx.waitUntil background execution time. Do not compare invocation wall time when one run contains additional background work unless the response-visible metrics are isolated.

Use repeated paired tests, adequate sample size, warm/cold cases, concurrency and confidence intervals. A small local unit test or one successful request does not establish no regression.

The acceptance standard from the Owner is no additional measurable student-facing latency. If even a 1 ms regression is observed, or the measurements cannot rule out a regression within the agreed tolerance, mark the enforcement design NO-GO and retain shadow-only accounting. Opus must also explain the fundamental limit: adding synchronous state checks/writes cannot honestly be guaranteed to take exactly zero additional time.

Do not run billable load tests against production or send real student messages without explicit approval. Prefer deterministic local tests and isolated staging.

## 6. Bot-specific isolation

The Owner explicitly rejects shared credit across Telegram bots.

The design must use one of these isolation models, with Opus deciding which matches the actual deployment:
- **Independent deployment model:** each standalone bot has its own Worker, D1 database, Queue, Durable Object namespace, secrets, provider account/configuration and wallet. Physical resource separation prevents cross-bot balances.
- **Shared runtime / multiple bot connections:** wallet identity must include an explicit bot/deployment identifier as well as the Telegram user identity. All ledger, pricing, grants, balance reads, reservations, payment references and reports are scoped by that identifier.

Do not create one global Telegram-user wallet. Do not allow a grant or top-up made for one bot to be redeemed in another.

The current registry schema and active-bot constraints must be inspected. The repository's existing design guide says standalone bots should get isolated Cloudflare resources, while the current credential registry also has its own active-connection model. Cline must determine what is deployed today and avoid assuming a future multi-bot topology is already implemented.

## 7. Provider Capacity Monitor — Admin-only

This capability is independent of student credit issuance. It must tell the Owner when FreeModel capacity is at risk, even if the internal credit supply is large.

### 7.1 Dashboard requirements

A dedicated Admin Panel section should show:

**Subscription configuration**
- Provider and subscription/plan name.
- Purchased monthly token allowance (Owner-confirmed configured input unless a documented provider API supplies it).
- Billing period start, end and reset timezone.
- Last manual/provider reconciliation timestamp.
- Safety reserve percentage or reserve-token target.
- Whether the configured allowance has been verified against the provider account.

**Measured consumption**
- Total provider tokens observed during the current billing period.
- Input and output tokens, model-wise.
- Per-operation and per-day usage.
- Billable attempts, retries, failovers and failed attempts when provider reports usage.
- Average daily usage and rolling 7/14/30-day trends.
- Tokens remaining according to internal metering.
- Reconciliation difference versus provider dashboard/API.
- Data completeness and last telemetry time.

**Forecast and recommendation**
- Estimated exhaustion date.
- Projected use by subscription renewal/reset.
- Projected monthly shortfall.
- Recommended amount of extra capacity to purchase.
- Recommended purchase date / urgency.
- Forecast confidence and assumptions.
- Scenarios for rising usage, campaign spikes or more students.
- Warnings when telemetry is incomplete or the plan allowance is unverified.

**Operational protection**
- Monthly allowance guard.
- Safety reserve.
- Short-window RPM/TPM status, kept distinct from monthly quota.
- Model-specific usage and rate-limit errors.
- Queue backlog and current demand pressure.
- A clear warning before provider exhaustion.
- A configurable soft-degradation/stop-new-inference policy, requiring Owner approval, to avoid provider exhaustion unexpectedly breaking existing service.

Do not automatically purchase capacity. The first version should inform the Owner and link to the provider's official account/usage page where appropriate. Purchase remains a human decision.

### 7.2 Forecast calculation

A candidate conceptual calculation is:

- Monthly observed usage = sum of recorded provider token usage for every actual billable attempt within the provider's actual billing period.
- Average daily usage = rolling average, with 7-day and 14-day views and anomaly handling.
- Projected remaining demand = forecast daily usage multiplied by days until the provider's actual renewal/reset boundary.
- Required additional capacity = max(0, projected remaining demand + safety reserve − internally measured remaining allowance).

This must be refined for:
- seasonal growth and exam dates;
- recently acquired students;
- model-specific changes in average tokens;
- input/output token weighting, if the quota is not a simple total-token allowance;
- retry/failover cost;
- provider usage that is absent from successful response bodies;
- provider billing-period timezone;
- token overage or plan add-ons;
- provider-side rounding, caching and billing rules.

Do not label an internal estimate as an authoritative provider balance.

### 7.3 FreeModel usage and quota source must be verified

The current FreeModel adapter can read token usage from completion responses. This is useful for internal metering after FreeModel is in the production path.

However, do not assume:
- the API exposes remaining monthly subscription tokens;
- the rate-limit remaining header is the monthly subscription balance;
- the provider's 1-billion-token monthly allowance is verified by code;
- Arena's usage equals future production usage;
- every failed or timed-out request has zero billable usage.

Cline/Opus must research the current official FreeModel API documentation, pricing/plan documentation, usage dashboard and Terms of Service. Determine whether there is an authenticated, documented account-usage endpoint that returns monthly plan quota and consumption. If not, specify a safe owner-entered quota and reconciliation flow, and label the dashboard as internally measured/forecast rather than live provider balance.

Treat the Owner's stated 1-billion-token-per-month plan as an unverified planning assumption until checked against the exact subscribed plan and its reset terms. Do not invent an endpoint or scrape private dashboards without authorization.

### 7.4 Subscription stop / capacity guard

The system must not allow a large amount of internally issued PC to imply unlimited provider inference. The provider capacity governor and student credit wallet are independent controls.

Opus should design how the system behaves when:
- monthly allowance is nearly exhausted;
- the provider returns HTTP 402;
- FreeModel returns 429 for a short-window limit;
- one model becomes unavailable but failover models remain;
- the monthly allowance renews;
- usage telemetry is delayed or incomplete;
- the provider dashboard disagrees with local metering.

Define fail-closed/fail-open behavior carefully. Existing queued jobs, already accepted requests and in-flight generations need a policy that avoids charging students for provider failures.

## 8. Owner Admin Panel controls

Candidate owner-only controls:
- provider subscription plan/allowance and billing-period settings;
- verified/unverified plan status and last reconciliation;
- token-usage and projection dashboard;
- safety reserve and alerts;
- credit pricing rules and version history;
- manual credit grant and reversal;
- grant reasons/categories and optional expiry;
- student wallet inspection and transaction history;
- credit reservation/capture/refund status;
- bot-specific scope selector if more than one bot is managed in the same deployment;
- promotional grant campaigns with dry-run/preview, eligible cohort, maximum grant count and idempotency;
- audit history with actor and timestamp;
- emergency disablement of credit enforcement without disabling question generation by accident.

Every owner mutation must be authenticated, authorized, CSRF/Origin protected as appropriate, validated, idempotent and audited. Never expose wallet mutation routes to a student-facing bot API without strict authorization.

A student deleting study history must not silently erase purchased-credit records. Define personal-data deletion versus accounting retention separately.

## 9. Financial, payment and commercial boundaries

The initial proposal can include free, promotional and owner-issued credits without building a payment system.

Paid subscriptions and top-ups are future work. Do not implement them in this review.

Before accepting money:
- verify FreeModel's current commercial-use, embedded-service, redistribution and resale terms in writing;
- confirm whether using an API subscription as the backend of a paid student service is permitted;
- obtain appropriate India-specific legal/accounting advice on paid service credits, refunds, expiry, GST, consumer protection and payment processing;
- maintain payment idempotency and reconciliation if a payment provider is eventually integrated.

Credits should be described as closed-loop ParmarthAI service credits, not bank deposits, cryptocurrency, cash, investment or transferable money. This is a product-intent description, not a legal conclusion.

Purchased credits, promotional credits and subscription entitlements may require different expiry/refund treatment. Opus should identify decisions that need legal/financial review instead of stating that the proposed system is automatically exempt from regulation.

## 10. Security, correctness and recovery invariants

Opus must red-team at least these scenarios:

- repeated Telegram webhook update;
- two simultaneous requests that each attempt to spend the last available credits;
- Queue redelivery after successful provider generation;
- Worker crash after reservation but before Queue publication;
- Worker crash after Queue publication but before cosmetic queued-state update;
- Queue retry after answer packet persistence;
- provider success but invalid AnswerPacket;
- provider failure with usage metadata;
- HTTP 402 after a reservation;
- HTTP 429 and model failover;
- successful answer persisted but Telegram delivery fails;
- refund retry and duplicate refund;
- duplicate admin grant click;
- malicious or replayed payment callback in a future payment phase;
- an admin grants an extremely large credit quantity;
- expiry while credits are reserved;
- student study-data deletion;
- bot disconnect/reconnect or bot credential rotation;
- another bot uses the same Telegram user ID;
- delayed/out-of-order D1 projection events;
- ledger event arrives twice or out of order;
- D1 unavailable while wallet DO remains available;
- DO storage unavailable while analytics is available;
- provider usage telemetry missing or provider dashboard mismatch.

Required invariants:
- wallet balance cannot become negative through concurrent spending;
- every reservation has one terminal settlement or safely recoverable pending state;
- a request is charged at most once;
- a refund is applied at most once;
- administrative credits can be traced to an authenticated actor/reason;
- one bot's credits can never be spent by another bot;
- provider capacity cannot be inferred from PC issued;
- accounting history is not removed by routine study-data deletion;
- analytics projection failure cannot corrupt the authoritative wallet;
- provider telemetry gaps are visible to the Owner.

## 11. Data storage options to compare — do not prematurely lock

Potential homes:
1. Existing JobDedupe Durable Object storage, with bot-scoped wallet state co-located in the existing per-chat actor and reservation merged into an existing operation.
2. A separate wallet Durable Object, likely cleaner but potentially adding a synchronous RPC and violating the no-extra-hop requirement.
3. D1 as authoritative wallet, which may create a shared write bottleneck and require additional synchronous database I/O.
4. Another architecture recommended by Opus.

If considering co-location, investigate:
- current JobDedupe storage API patterns;
- SQLite-backed configuration versus actual use of DO storage KV/transaction APIs;
- ledger growth and storage query/read costs;
- per-chat actor hot spots;
- deletion and retention methods;
- bot scoping;
- transaction concurrency;
- compatibility and migration risk for existing DO objects.

If considering D1, evaluate serialization/bottlenecks, consistency boundaries, D1 quotas, indexes, writes per question and the effect on response latency.

If considering an external database/service, explain the new network hop and why it does not break the hard constraint. Do not select architecture based only on conceptual elegance.

## 12. Rollout proposal for Opus to critique

A tentative sequence:

**Phase 0 — Repository and production discovery**
- Read all required documentation and source modules.
- Verify latest main, open PRs/issues, deployment state, current D1/DO/Queue bindings and real production settings.
- Reconcile stale documentation.
- Establish baseline latency using current measurements.

**Phase 1 — Capacity visibility**
- Implement an owner-only dashboard design and usage reconciliation plan.
- Use Arena/controlled usage only until FreeModel production usage exists.
- Do not touch the student request path.

**Phase 2 — Shadow credit metering**
- Calculate hypothetical PC prices without enforcing them.
- Prefer reusing existing asynchronous provider-usage writes.
- Compare proposed prices, per-operation margins and token consumption distribution.
- No balance check and no debit on the student path.

**Phase 3 — Correctness and performance proof**
- Build local concurrency, dedupe, reservation and settlement tests.
- Benchmark candidate co-located wallet designs against production-like baseline.
- Reject any proposal that violates the latency gate.

**Phase 4 — Owner-controlled grants and wallet visibility**
- Only after the data model and deletion/audit boundaries are accepted.
- Initially no paid purchases.
- Consider shadow balances before spending enforcement.

**Phase 5 — Controlled credit enforcement**
- Only after explicit Owner approval, written latency evidence and safe rollback.
- Feature flag by isolated staging deployment, then a limited cohort if approved.
- Retain a kill switch and safe existing behavior.

**Phase 6 — Paid products**
- Separate legal/provider permission, payment reconciliation, tax and consumer-policy approval.

Opus may recommend a different sequence or conclude that enforcement should not be built under the current latency constraint.

## 13. Test and acceptance matrix

At minimum, Opus should propose tests for:

**Unit**
- pricing version selection;
- PC calculation for each operation;
- max reservation and settlement delta;
- source-bucket expiry;
- no-negative-balance invariants;
- grant idempotency;
- provider quota period and forecast arithmetic;
- failover and billable-attempt aggregation.

**Durable Object / storage**
- concurrent spends against one wallet;
- concurrent webhook duplicate handling;
- reservation + job state atomicity;
- restart/eviction recovery;
- alarm/recovery behavior;
- ledger growth;
- deletion preservation;
- bot isolation.

**Worker and Queue integration**
- no new synchronous network call;
- no new D1 call in webhook admission;
- current Queue publication ordering retained;
- failure after reservation before enqueue;
- retry with already-settled job;
- delivery retry after successful generation;
- usage metrics are recorded once per billable attempt.

**Admin**
- owner-only authorization;
- audit event for every grant/reversal/config change;
- no student-facing mutation route;
- provider allowance configuration and reconciliation;
- forecast labels distinguish actual, configured, estimated and stale data.

**Latency**
- baseline and candidate paired repeated runs;
- warm and cold Worker/DO cases;
- low, normal and high concurrency;
- webhook response-visible P50/P95/P99;
- queue-to-answer P50/P95/P99;
- confidence interval / variance reporting;
- do not treat a passing functional test as performance acceptance.

## 14. Open decisions — intentionally not finalized

Opus must return an explicit recommendation for each:

1. Is exact zero added end-to-end latency technically achievable while enforcing a durable pre-paid wallet? If not, what is the closest safe design and what trade-off is unavoidable?
2. Should the initial release be shadow metering only?
3. If wallet enforcement is eventually approved, should reservation be merged into existing begin admission or existing Queue claim?
4. Can the existing JobDedupe DO hold the authoritative ledger safely without unbounded growth or retention conflicts?
5. Is a different wallet storage architecture necessary despite the network-hop constraint?
6. Is a fixed, ratio-based or hybrid PC pricing model most suitable for SSC operations?
7. How should we reserve against model failover and variable input/output usage without surprising students?
8. Which credits expire, and in which order are source buckets consumed?
9. What is the exact deployed bot topology? Separate workers/namespaces or multiple connections under one Worker?
10. What is the exact FreeModel subscription allowance, billing reset boundary and documented usage API capability?
11. How accurate can the provider exhaustion forecast be with the available telemetry?
12. How should the Owner receive a purchase recommendation and emergency-capacity warning?
13. What provider Terms permission is required for commercial student-facing use?
14. Which parts should be deferred because of cost, complexity, risk or latency?

## 15. Required output from Opus

Return a critical engineering review, not just an endorsement.

1. **Repository discovery report:** actual branch/commit, production architecture, exact request path, provider path, admin structure, storage boundaries and test coverage.
2. **Fact correction list:** every claim in this draft that is stale, incorrect, ambiguous or unsupported, with file/line evidence.
3. **Latency feasibility verdict:** clear GO / CONDITIONAL / NO-GO for (a) shadow metering and (b) enforced credit wallet under the strict constraint. Explain every new synchronous operation and expected latency impact.
4. **At least three architecture options:** trade-offs, data flows, storage placement, idempotency and failure handling.
5. **Recommended architecture:** only if the requirements can be reconciled. Clearly distinguish what is proven from what is a hypothesis.
6. **Provider Capacity Monitor design:** exact metrics, authoritative versus estimated data, API availability, forecast equation, renewal-period boundaries, alerts and purchase quantity recommendation.
7. **Credit economics and pricing design:** examples and unit economics using explicitly labelled assumptions, not invented provider billing facts.
8. **Data model and transaction state machine:** bot-specific identity, ledger, wallet, reserve/capture/release/refund/grant semantics, expiry and deletion policy.
9. **Failure and abuse analysis:** include all cases in Section 10 and any others discovered.
10. **Performance test plan:** reproducible baseline/candidate methodology and strict acceptance gates.
11. **Phased plan and rollback:** isolate low-risk capacity visibility/shadow metering from any future enforcement.
12. **Questions requiring Owner decision:** only genuinely unresolved decisions; do not ask the Owner to repeat facts already documented or verified.

Do not modify source code, schemas, migrations, production configuration, secrets, billing or deployment during this review. Do not create a PR or deploy. You may recommend amendments to this draft, but leave the final design decision to the Owner.

---

## Appendix A — Current code locations to inspect first

| Concern | Initial source |
|---|---|
| Telegram ingress, webhook and Queue consumer | src/index.ts |
| Durable Object identity and request helper | src/index.ts — getJobStore |
| Durable Object admission, quota, dedupe and job lifecycle | src/core/job-store.ts |
| D1 schema, access overrides and usage analytics | src/analytics/db.ts |
| Runtime environment and bindings types | src/config/env.ts |
| Production bindings and quota variables | wrangler.jsonc |
| Telegram bot registry and connection identity | src/telegram/bot-store.ts |
| Gemini/Vertex production generation | src/ai/gemini.ts |
| FreeModel adapter, response usage and error handling | src/ai/freemodel.ts |
| Admin routes, authentication and dashboard | src/index.ts, src/admin/auth.ts, src/admin/dashboard.ts |
| Queue / Durable Object / D1 regression tests | test/ — discover all relevant tests, not only these examples |
| Standard SSC Arena docs and staging boundary | docs/STANDARD_SSC_MODEL_ARENA_STAGING_HANDOFF.md and docs/STANDARD_SSC_MODEL_ARENA_ENGINEER_SPEC.md |

## Appendix B — Important document authority

The detailed runtime guide is intended to describe the as-built Telegram baseline, but it may lag behind current configuration. Use the following precedence:
1. Live production deployment/configuration and the exact code deployed there for deployed facts.
2. Current source code and tests on the verified branch for implementation behavior.
3. Current repository docs for intended invariants and operating procedures.
4. This proposal only for Owner-stated goals and hypotheses under review.

Record contradictions explicitly. Do not silently update code to match stale documentation or assume an unmerged proposal is already implemented.
