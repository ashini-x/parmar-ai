# Cline Task — Opus 4.8 Independent Architecture Review: ParmarthAI Credits + FreeModel Capacity

You are operating in the repository **ashini-x/parmar-ai**. You have no reliable prior knowledge of ParmarthAI. Do not assume the product, architecture, deployments, code paths, limits or earlier discussion are already in your context. Reconstruct them from this repository and the currently deployed configuration before giving design advice.

## Your assignment

Perform an independent, adversarial architecture review of:

**docs/PARMA_CREDITS_AND_PROVIDER_CAPACITY_PROPOSAL.md**

This is a discussion draft, not an approved spec. Strengthen it, correct it, identify flaws and suggest better architecture. Do not simply agree with it. The Owner explicitly wants Opus 4.8 to discover problems or propose a superior solution before anything is finalized.

The core idea is an internal ParmarthAI credit currency, independent from FreeModel's provider-token balance; owner-controlled grants/bonuses; configurable charge calculation per question/operation; an Admin Panel that forecasts FreeModel capacity and recommends when/how much to buy; independent credit economies per Telegram bot; and an exceptionally strict requirement that production student latency must not regress. The Owner says even +1 ms would cancel the plan.

**Your most important task is to determine whether credit enforcement can coexist with that latency requirement. Do not hide the trade-off.** No new external network hop does not automatically mean zero additional latency: synchronous storage reads/writes and additional computation can still add time. If durable prepaid enforcement cannot satisfy the hard gate, recommend shadow-only metering or state clearly what must be relaxed.

## Mandatory phase 0 — recover repository and production context

Before recommending anything, verify:
- the repository root and correct repository;
- current branch, commit SHA, working-tree status and uncommitted changes;
- latest main and relevant open PRs/issues/commits;
- current production deployment revision and Worker version/traffic state where your authorized tools permit;
- current live Worker configuration/bindings and deployment environment without reading secret values;
- current D1, Durable Object, Queue and DLQ identities/names;
- which provider is actually used by production student requests today;
- whether FreeModel is still staging/Arena-only or has already been promoted;
- actual daily/burst limits and any discrepancy between code, docs and deployed configuration.

Never disclose or print secret values. Inspect secret binding names only when useful. Do not guess production facts from local files alone.

## Mandatory reading — read complete files, not snippets

Read these repository documents fully before concluding:

1. AGENTS.md
2. README.md
3. ARCHITECTURE.md
4. docs/README.md
5. docs/TELEGRAM_BOT_ARCHITECTURE.md
6. docs/AI_PIPELINE.md
7. docs/DATA_MODEL.md
8. docs/DATA_GOVERNANCE.md
9. docs/SECURITY_MODEL.md
10. docs/OPERATIONS_RUNBOOK.md
11. docs/RELEASE_PROCESS.md
12. docs/TEST_PLAN.md
13. docs/REPOSITORY_MAP.md
14. docs/DOCUMENTATION_POLICY.md
15. docs/API.md
16. docs/STANDARD_SSC_MODEL_ARENA_STAGING_HANDOFF.md
17. docs/STANDARD_SSC_MODEL_ARENA_ENGINEER_SPEC.md

If a listed path does not exist, locate the current equivalent and report the substitution. Also inspect any additional docs referenced by these files that materially govern the Telegram runtime, latency, analytics, deletion, Admin Panel, FreeModel adapter, Arena isolation or deployment safety. Read nested AGENTS.md files relevant to any directory under investigation.

Do not assume docs are current. Compare every relevant statement with the current source, tests, wrangler configs and live deployment. The proposal notes one possible discrepancy: current main's wrangler.jsonc/job-store fallback appeared to specify a daily limit of 10, while docs/TELEGRAM_BOT_ARCHITECTURE.md recorded 20. Verify deployed truth.

## Mandatory code inspection

Inspect the complete relevant logic, not just names or search excerpts:

- src/index.ts — webhook, /start, acknowledgements, preflight, begin admission, Queue publication, Queue consumer, provider generation, answer persistence, Telegram delivery and usage recording.
- src/core/job-store.ts — JobDedupe Durable Object identity, storage model, begin/claim/complete/retry/recovery, transactions, quota, dedupe, alarms, deleteData and retention.
- src/analytics/db.ts — full/runtime schemas, ai_usage_attempts, recordAiUsage, access overrides, analytics writes and deleteUserData.
- src/config/env.ts — relevant bindings and runtime types.
- wrangler.jsonc and every relevant Wrangler config — Worker names, environment bindings, D1, Durable Objects, Queues, concurrency, migrations, limits and production/staging separation.
- src/telegram/bot-store.ts — bot registry, identity, connection uniqueness, active/disconnected semantics and whether multiple bots can coexist in one deployment.
- src/ai/gemini.ts and src/auth/google.ts — actual production Vertex/Gemini request path, usage data, retries and timeouts.
- src/ai/freemodel.ts — complete FreeModel adapter, model catalogue, model selection, retries/failover, all attempts, usage fields, error codes, timeouts and estimated pricing.
- src/admin/dashboard.ts, src/admin/auth.ts and relevant admin route handlers in src/index.ts — current Admin Panel structure and auth/audit conventions.
- all relevant tests for webhook latency, admission, DO transactions, quota, Queue lifecycle, idempotency, answer accounting, deletion/retention, bot registry and FreeModel/Arena.

Search the entire repository for references to:
- getJobStore / jobStoreRequest / beginJob / claim
- QUESTION_QUEUE and consumer handler
- recordAiUsage / ai_usage_attempts / total_tokens / prompt_tokens
- generateGeminiAnswer / generateFreeModelAnswer
- DAILY_QUESTION_LIMIT / BURST_QUESTION_LIMIT / hasUnlimitedAiAccess
- deleteData / deleteUserData / retention / wallet / credits / billing / pricing
- admin authentication, audit logging, payment and provider usage capabilities.

Read package scripts and test commands. Understand what existing tests measure and what they do not prove.

## External verification

Check current official FreeModel documentation, plan terms, API reference, usage/rate-limit documentation and Terms of Service. Verify, do not assume:
- the exact subscription allowance and reset period for the Owner's plan;
- whether monthly usage/remaining quota is available from a documented authenticated API;
- what usage headers mean (do not confuse per-minute TPM with monthly quota);
- whether completion response usage includes prompt + output + all billable usage;
- how failed requests, retries and model failover are billed;
- whether FreeModel permits the proposed commercial embedded student-facing use;
- whether API access can be used behind ParmarthAI subscriptions/top-ups.

The Owner mentioned a 1-billion-token monthly subscription as a planning scenario. Treat it as unverified until confirmed from the exact subscribed plan. Never invent undocumented API endpoints or report an internal estimate as the provider's authoritative balance. Cite URLs and capture the retrieval/check date in your report.

## Architecture questions you must answer

1. Is exact zero added end-to-end latency technically achievable while durably enforcing a prepaid credit wallet?
2. What can be achieved by extending the existing begin transaction without a new DO lookup/RPC? What extra storage operations and compute does it add, and how can that affect milliseconds?
3. Would reserving during the existing Queue consumer claim preserve webhook latency but delay answer generation? Quantify the implications for user-perceived latency.
4. Can shadow metering be added to existing asynchronous provider-usage recording without adding another D1 call or blocking answer delivery?
5. Is JobDedupe the right place for an authoritative ledger, considering actor contention, growth, 48-hour job retention, deletion behavior, and its existing keying by chatId?
6. Is a separate DO, D1 wallet or another store viable under the no-new-hop constraint?
7. How should bot-specific wallet identity work? The Owner says ParmarthAI is standalone and credits must never be shared with another bot. If multiple bot connections use one deployment, prove isolation by bot/deployment ID plus Telegram user ID. If each bot has separate resources, prove that topology and ensure no accidental sharing.
8. How does the credit model avoid overspending under concurrent questions, webhook duplicates, Queue retries, DO restarts and provider failover?
9. Which pricing method is defensible: fixed operation pricing, estimated workload reservation/settlement or hybrid complexity tiers?
10. What exactly should the capacity monitor show, what source makes each number authoritative, and what confidence can be claimed for the exhaustion and purchase forecast?
11. What happens on provider 402, 429, outage, reset, telemetry gap or inaccurate plan configuration?
12. What must remain outside the student request path?

## Required outputs

Return:

A. **Discovery report** — repo SHA/branch/status, architecture and deployment facts, current production provider, current limits, admin structure and exact question request sequence. Cite paths/line ranges.

B. **Proposal audit** — a table of each important statement in the draft marked verified / stale / incorrect / assumption / unresolved, with evidence and corrected text.

C. **Latency feasibility matrix** — separate shadow metering and enforced wallet. Identify every awaited operation/storage operation/network hop added by each candidate. Give an honest GO / CONDITIONAL / NO-GO and explain whether exact zero milliseconds can be guaranteed.

D. **At least three design alternatives** — include current-DO co-location, separate wallet DO and asynchronous/post-generation settlement. Include data flow, correctness, crash windows, storage growth, performance and operational trade-offs. Add superior alternatives if found.

E. **Recommended architecture** — only after red-team analysis. Distinguish proven facts, hypotheses and decisions that require Owner approval.

F. **Provider Capacity Monitor** — documented data sources, monthly period semantics, token accounting, retries/failovers, reconciliation, forecast equation, safety reserve, purchase quantity/date, alerts, and failure/stale-data presentation. Explain how recommendation quality changes before versus after FreeModel is used by actual production traffic.

G. **Credit economics** — sample PC pricing calculations, reservation/settlement, source buckets, expiry and grant policy. Clearly label every assumed rate and never equate PC to FreeModel tokens.

H. **Data and transaction design** — wallet identity, bot isolation, immutable journal, reservation state machine, idempotency, refund, expiry, owner grants, deletion and audit.

I. **Threat/failure review** — cover every scenario in Section 10 of the proposal and identify additional abuse, concurrency and recovery cases.

J. **Test plan** — deterministic unit/integration tests, local DO/D1 tests, staging performance experiments, statistically credible baseline/candidate comparison and strict no-regression gates.

K. **Phased plan and rollback** — explicitly separate capacity visibility, shadow accounting and any future enforcement. Identify what may be done safely without changing student runtime.

L. **Owner decision list** — ask only questions that cannot be answered through code/docs/provider verification.

## Review conduct / boundaries

- Be adversarial and technically honest. Do not rubber-stamp the proposal.
- Do not finalize the design on the Owner's behalf.
- Do not implement anything in this task.
- Do not edit production source, schemas, migrations, pricing, admin UI, secrets or provider routing.
- Do not deploy, run live student tests, invoke billable provider inference at scale, or make provider purchases.
- Do not create a PR or merge anything.
- Do not alter the working tree's existing uncommitted user changes. First inspect git status.
- If you add review findings to a document, create a separate review artifact or propose a patch for Owner approval; do not silently overwrite the original proposal.
- Do not assume an architecture is latency-neutral because it has no external HTTP call.
- If the strict latency requirement conflicts with durable accounting correctness, state the conflict clearly and recommend a safe pause rather than inventing a zero-cost solution.

Start with repository discovery and mandatory reading. Do not start by editing code.