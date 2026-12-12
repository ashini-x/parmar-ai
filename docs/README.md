# Parmar AI Engineering Documentation

This directory contains the engineering, operational, security, data, release, and verification documents that describe the implemented Parmar AI system.

The current source baseline is **v2.8.0**.

## Start here

| Document | Purpose |
|---|---|
| [REPOSITORY_MAP.md](REPOSITORY_MAP.md) | Where major source, config, tests, prompts, and operational assets live. |
| [../ARCHITECTURE.md](../ARCHITECTURE.md) | High-level system architecture and failure boundaries. |
| [TELEGRAM_BOT_ARCHITECTURE.md](TELEGRAM_BOT_ARCHITECTURE.md) | Locked as-built Telegram runtime, latency boundaries, operational invariants and reusable blueprint for the next bot. |
| [AI_PIPELINE.md](AI_PIPELINE.md) | Gemini/Vertex execution, response contracts, quiz semantics, and usage accounting. |
| [TEST_PLAN.md](TEST_PLAN.md) | Production-oriented automated and manual verification matrix. |
| [OPERATIONS_RUNBOOK.md](OPERATIONS_RUNBOOK.md) | Diagnosis and recovery procedures. |
| [RELEASE_PROCESS.md](RELEASE_PROCESS.md) | Source approval, verification, deployment, and release recording. |
| [VERSIONING.md](VERSIONING.md) | Version and compatibility discipline. |

## Data and security

| Document | Purpose |
|---|---|
| [DATA_GOVERNANCE.md](DATA_GOVERNANCE.md) | Runtime-data handling, retention, deletion, and repository boundaries. |
| [DATA_MODEL.md](DATA_MODEL.md) | D1 and Durable Object data structures and relationships. |
| [SECURITY_MODEL.md](SECURITY_MODEL.md) | Trust boundaries, authentication, authorization, and secret handling. |

## API and source references

- [API.md](API.md): supported HTTP/webhook/admin surface and request expectations.
- [SOURCE_INVENTORY.md](SOURCE_INVENTORY.md): tracked source/assets and their roles.
- [DOCUMENTATION_POLICY.md](DOCUMENTATION_POLICY.md): documentation maintenance requirements.

## Telegram bot runtime — locked source of truth

**For any future Telegram bot built from this codebase, start with [TELEGRAM_BOT_ARCHITECTURE.md](TELEGRAM_BOT_ARCHITECTURE.md).** It records the production webhook/`/start` fast path, Durable Object admission and recovery, Queue hand-off, runtime D1 schema boundary, Gemini stream, progress retry policy, observability and the reuse checklist. [../ARCHITECTURE.md](../ARCHITECTURE.md) is the short overview only.

The generic Telegram runtime should be copied independently from Parmar's SSC/Fatman/BRVIN business logic. Every new bot gets isolated Cloudflare resources, secrets and application data.

## Standard SSC Model Arena — isolated staging

**Current handoff:** [STANDARD_SSC_MODEL_ARENA_STAGING_HANDOFF.md](STANDARD_SSC_MODEL_ARENA_STAGING_HANDOFF.md). **Engineer specification:** [STANDARD_SSC_MODEL_ARENA_ENGINEER_SPEC.md](STANDARD_SSC_MODEL_ARENA_ENGINEER_SPEC.md). Arena Engineer v2 and PR #418's bounded staging Auto-Router/telemetry are deployed to isolated staging Worker v18 at 100%. Main Release validation 44965979217 and Arena staging deployment 44965979224 passed; admin login smoke passed; the dedicated D1 migration ledger is unchanged. Repeated representative benchmark comparisons and authenticated v2 Engineer report acceptance remain pending.

**Current implementation:** [STANDARD_SSC_MODEL_ARENA_ENGINEER_SPEC.md](STANDARD_SSC_MODEL_ARENA_ENGINEER_SPEC.md) is the canonical specification. PRs #409/#410/#412/#415/#416/#418 are merged staging-only. The exact E1 migration remains applied and ledger-verified in the dedicated Arena staging D1. Engineer v2 and the bounded Auto-Router/telemetry are deployed in Arena Worker v18 at 100% traffic and admin login smoke passed. Production deploy jobs were excluded.

**New-chat prompt:** [STANDARD_SSC_MODEL_ARENA_CONTINUATION_PROMPT.md](STANDARD_SSC_MODEL_ARENA_CONTINUATION_PROMPT.md). PR #418 and its Worker v18 staging deployment are complete. Continue with repeated representative same-condition benchmark comparisons, then finish authenticated stale-run retry and Engineer v2 report → reopen/copy/delete acceptance.

**Arena Engineer and Auto-Router checkpoint (2026-11-22):** PR #418 merged at `1269e3bcbc4c9b4ed422a110747900c3ddfbce71`; staging deploy run `44965979224` deployed Worker v18 (`9faabc81-f914-4294-aac1-9507c296199e`) at 100% and admin login smoke passed. Release validation `44965979217` passed and production deployment was skipped. The 15-second/8-second bounded Auto policy and per-attempt/Vertex timings are staging-only. Repeated benchmark and authenticated Engineer v2 report acceptance remain pending; no measured model improvement is claimed.

## SSC Intelligence Engine — SIE Autopilot

**Canonical specification:** [SSC_INTELLIGENCE_ENGINE_AUTOPILOT_SPEC.md](SSC_INTELLIGENCE_ENGINE_AUTOPILOT_SPEC.md). It defines the four-hour staging discovery/qualification system, D1 canonical registry, KV serving snapshots, existing Arena replacement, shared router, and the staged-to-production migration.

**Cline implementation handoff:** [SSC_INTELLIGENCE_ENGINE_CLINE_HANDOFF.md](SSC_INTELLIGENCE_ENGINE_CLINE_HANDOFF.md). This is the copy/paste coding-agent takeover prompt. It assumes the owner has already configured FreeModel API 6.2 Astra with Medium effort in both Cline Plan and Act Mode; no model setup or re-verification is required. It defines staging-first execution, explicit production gates, and prompt-link updates after every milestone/deploy/success.

**ChatGPT discussion handoff:** [SSC_INTELLIGENCE_ENGINE_CONTINUATION_PROMPT.md](SSC_INTELLIGENCE_ENGINE_CONTINUATION_PROMPT.md). Start a new ChatGPT conversation with this prompt to review Cline's plans/reports, discuss architecture and token/spend trade-offs, and independently verify evidence before costly steps.

**Final production outcome:** FreeModel-only student answer generation after owner-approved cutover, with **no Gemini/Vertex fallback**. Gemini 3.8 Flash HIGH remains the isolated staging benchmark reference. All-FreeModel failure uses bounded Queue recovery and a controlled student-safe failure state. A four-question 4/4 smoke pass is only a full-qualification entry gate; production requires independent parity across Quant, GS, English and Reasoning, separate vision qualification and latency/reliability acceptance.

**Current status:** The paused Arena foundation is deployed. Durable S1 dispatch and persisted attempt outcomes are next; keep Cron empty and inference disabled. See the [deployment and D1 receipt](CONTINUATION.md).

**Historical planning record:** [SSC_INTELLIGENCE_ENGINE_PLAN_AUDIT.md](SSC_INTELLIGENCE_ENGINE_PLAN_AUDIT.md). Treat it as historical/read-only; do not resume its superseded plan-only workflow.

## BRVIN — current source of truth

**For every new BRVIN chat, start with [BRVIN_2_MASTER_PLAN.md](BRVIN_2_MASTER_PLAN.md).** It is the current continuation handoff, not an archive or aspirational plan. It points to the only active product-scope, architecture, contract and operator references.

| Active document | Purpose |
|---|---|
| [BRVIN_2_MASTER_PLAN.md](BRVIN_2_MASTER_PLAN.md) | Single current-state and new-chat continuation entry point. |
| [BRVIN_2_PRODUCT_SCOPE_AND_FINAL_MILESTONES.md](BRVIN_2_PRODUCT_SCOPE_AND_FINAL_MILESTONES.md) | Approved product boundary and active M6–M17 milestone/acceptance ledger. |
| [BRVIN_SYSTEM_REFERENCE.md](BRVIN_SYSTEM_REFERENCE.md) | Current as-built architecture, infrastructure, D1 model, trust boundary and production state. |
| [BRVIN_2_ARCHITECTURE_DECISIONS.md](BRVIN_2_ARCHITECTURE_DECISIONS.md) | Accepted architecture decisions; historical evidence is labelled and is not a task list. |
| [BRVIN_RETRIEVAL_PROVIDER_MIGRATION.md](BRVIN_RETRIEVAL_PROVIDER_MIGRATION.md) | Approved M12–M17 provider modernization plan, current implementation/acceptance status, unified math-aware hybrid retrieval, compatibility and rollback gates. |
| [BRVIN_SCALE_AND_SEMANTIC_CACHE_PLAN.md](BRVIN_SCALE_AND_SEMANTIC_CACHE_PLAN.md) | Approved 1,000-DAU capacity target, Qdrant economics, semantic-cache design, quota redesign and load/rollout requirements. |
| [BRVIN_NEW_CHAT_CONTINUATION_PROMPT.md](BRVIN_NEW_CHAT_CONTINUATION_PROMPT.md) | Copyable, self-refreshing new-chat prompt that recovers current status from GitHub and Cloudflare. |
| [BRVIN_2_RPC_V2_CONTRACT.md](BRVIN_2_RPC_V2_CONTRACT.md) | Current private v2 retrieval and connection-proof contract. |
| [BRVIN_INTEGRATION_GUIDE.md](BRVIN_INTEGRATION_GUIDE.md) | One-time integration of a same-account consumer Worker. |
| [BRVIN_ADMIN_RUNBOOK.md](BRVIN_ADMIN_RUNBOOK.md) | Day-to-day administrator instructions. |
| [BRVIN_OPERATIONS_RUNBOOK.md](BRVIN_OPERATIONS_RUNBOOK.md) | Engineering/operator procedures, API references and troubleshooting. |
| [BRVIN_PRIVATE_RETRIEVAL_API.md](BRVIN_PRIVATE_RETRIEVAL_API.md) | Legacy v1 contract for existing Fatman compatibility only. |
| [BRVIN_M15_V2_AUTHORIZATION_STAGING_RUNBOOK.md](BRVIN_M15_V2_AUTHORIZATION_STAGING_RUNBOOK.md) | Protected Core v2 Qdrant authorization/revocation operator action and persisted receipt (passed 8/8). |
| [BRVIN_M15_MULTI_SOURCE_CORE_V2_STAGING_RUNBOOK.md](BRVIN_M15_MULTI_SOURCE_CORE_V2_STAGING_RUNBOOK.md) | Protected second-source preparation and paired Core v2 AI Search/Qdrant staging evaluation. |
| [BRVIN_SYSTEM_REFERENCE.md](BRVIN_SYSTEM_REFERENCE.md) | Current as-built architecture and verified Core/Teachers/Cloudflare deployment snapshot, including M15 staging. |

The active architecture is the shared `parmar-ai` admin/ingestion plane plus private `brvin-service` retrieval Worker. New consumers use the v2 trusted application/environment identity and project grants. Consumer applications own end-user authentication and model generation.

**Superseded plans:** the autonomous Project Factory proposal and the old M3 connector/reference-client design were removed from the active documentation tree. Do not recreate their milestones or the retired `brvin-test-client`. Past text remains recoverable from Git history, not as active requirements.

## BRVIN Teachers — downstream application platform

**BRVIN Teachers** is the separate downstream multi-tenant application platform in `ashini-x/brvin-teachers`, not BRVIN core and not a replacement for Parmar AI. Its protected Operator Console, Core management binding and private v2 retrieval binding are deployed; the real Physics source has passed useful retrieval, page provenance, grant-revocation denial and retrieval restoration acceptance. Student-facing channel/model runtime remains a separate workstream. Its application architecture and UI are maintained in that repository.

The BRVIN retrieval-provider modernization is coordinated across both repositories: Core owns Vertex AI/Qdrant ingestion and retrieval; Teachers preserves the same Operator Console and student-facing contract without direct provider access. See [BRVIN_RETRIEVAL_PROVIDER_MIGRATION.md](BRVIN_RETRIEVAL_PROVIDER_MIGRATION.md) and the consumer's [provider compatibility plan](https://github.com/ashini-x/brvin-teachers/blob/main/docs/BRVIN_RETRIEVAL_PROVIDER_COMPATIBILITY.md). The existing Parmar AI SSC application remains standalone; no code or production-data transfer is part of this project.

## Owner Gemini Intelligence — private Owner workspace

**Current handoff:** [OWNER_INTELLIGENCE_WORKSPACE_CONTINUATION_PROMPT.md](OWNER_INTELLIGENCE_WORKSPACE_CONTINUATION_PROMPT.md). Read the [Owner Intelligence roadmap](OWNER_INTELLIGENCE_WORKSPACE_ROADMAP.md) first. **M4.3 and M4.4 are fully accepted and closed.** M4.5 rollover/handoff (PR [#375](https://github.com/ashini-x/parmar-ai/pull/375)) and the Owner Gemini response-reliability correction (PR [#386](https://github.com/ashini-x/parmar-ai/pull/386)) are merged and production deployed. The latest paired Worker release passed; the authenticated Owner M4.5 rollover/read-only continuity walkthrough remains the final closure gate. See [M4.5 acceptance](OWNER_INTELLIGENCE_M4_5_ACCEPTANCE.md) and the [provider policy](OWNER_INTELLIGENCE_PROVIDER_AND_INFRASTRUCTURE_POLICY.md) for release versions and generation-limit boundaries.

The Owner-only workspace uses Google Gemini through Vertex AI as its sole inference provider; Cloudflare Workers/D1 are the deterministic backend and canonical transcript/usage store. Preserve the exact 200,000-token cumulative budget per conversation. Workers Free is the Owner-confirmed current plan; account-wide headroom remains unmeasured. M4.6-P0 capacity/durability readiness is required before M4.6, but does not block M4.5.

| Active document | Purpose |
|---|---|
| [OWNER_INTELLIGENCE_WORKSPACE_ROADMAP.md](OWNER_INTELLIGENCE_WORKSPACE_ROADMAP.md) | Authoritative current state, milestone gates, decisions and task log. |
| [OWNER_INTELLIGENCE_WORKSPACE_CONTINUATION_PROMPT.md](OWNER_INTELLIGENCE_WORKSPACE_CONTINUATION_PROMPT.md) | Copyable new-chat prompt with exact current checkpoint and next task. |
| [OWNER_INTELLIGENCE_M4_3_ACCEPTANCE.md](OWNER_INTELLIGENCE_M4_3_ACCEPTANCE.md) | Completed M4.3 live acceptance, production D1/GitHub reconciliation, PR/CI and deployment evidence. |
| [OWNER_INTELLIGENCE_M4_4_ACCEPTANCE.md](OWNER_INTELLIGENCE_M4_4_ACCEPTANCE.md) | M4.4 manifest implementation, CI/deployment evidence and completed authenticated Owner attach/read + Scratchpad-isolation acceptance. |
| [OWNER_INTELLIGENCE_M4_5_ACCEPTANCE.md](OWNER_INTELLIGENCE_M4_5_ACCEPTANCE.md) | M4.5 rollover implementation, CI/deployment evidence, D1 handoff/outbox and Owner verification status. |
| [OWNER_INTELLIGENCE_MEMORY_AND_CONTEXT_ARCHITECTURE.md](OWNER_INTELLIGENCE_MEMORY_AND_CONTEXT_ARCHITECTURE.md) | M4.4 Project Memory implementation and approved M4.5–M4.8 continuity/Owner Context Replicator design. |
| [OWNER_INTELLIGENCE_AI_COLLABORATION_PROTOCOL.md](OWNER_INTELLIGENCE_AI_COLLABORATION_PROTOCOL.md) | Owner/Gemini/ChatGPT role split, hub hierarchy and approval process. |
| [OWNER_INTELLIGENCE_PROVIDER_AND_INFRASTRUCTURE_POLICY.md](OWNER_INTELLIGENCE_PROVIDER_AND_INFRASTRUCTURE_POLICY.md) | Sole Vertex provider, Cloudflare Free/Paid limits and M4.6-P0 gate. |

M4.3's successful live save/preservation test must not be repeated. M4.4 code, hub manifests, automated tests, production deployment and authenticated Owner attach/read + Scratchpad-isolation acceptance are complete. M4.5 code is merged/deployed; complete the remaining authenticated Owner rollover/read-only successor acceptance recorded in [M4.5 acceptance](OWNER_INTELLIGENCE_M4_5_ACCEPTANCE.md) before closing it. The student-facing परमार्थAI runtime remains outside this Owner workspace.

**Historical implementation timeline (retained for provenance; not the current M4.3 status).** For authoritative current state and next task, use the roadmap, continuation prompt and M4.3 acceptance record above.

M0–M3 are complete and deployed, including the live Owner-session model-picker check. M4 implementation is merged and deployed in commit `2912d55cde147c48d1cc608b4b318b51487697ba`; workflow [44168257509](https://github.com/ashini-x/parmar-ai/actions/runs/44168257509) passed TypeScript checks, 482 Vitest tests, 62 Node tests, three Worker dry-runs, paired production deployment, root/health smoke tests, BRVIN/Fatman readiness and release acceptance. Deployed versions: `brvin-service` `44acfa29-199c-4468-8b4a-23fefeaef363`; `parmar-ai` `10c630d6-ec4c-4407-8059-39193290e1ba`. Release manifest artifact: `14367310746`. Authenticated production generation is verified on Gemini 4 Carbon HIGH and Hydrogen HIGH/XHIGH; automatic in-place stream reconnection is not implemented and is deferred. The 2026-11-18 model-picker liveness fix is deployed in commit `15c2de6c484af03e0ca1a06d34d1f81ce5f04c58`; workflow [44175875966](https://github.com/ashini-x/parmar-ai/actions/runs/44175875966) passed. Model discovery now has 12-second token, 8-second per-probe and 45-second browser deadlines, plus a Retry state. The frontend startup fix is also deployed in commit `df48b707cfc953b68cc6e099818b5c68965e6c58`; workflow [44179978046](https://github.com/ashini-x/parmar-ai/actions/runs/44179978046) passed. The workspace app is now a protected same-origin `/admin/intelligence.js` asset (no inline app script); conversation API requests have a 15-second deadline and the history/New chat UI shows retryable errors. The 2026-11-18 chat UX/activity improvement is deployed in commit `dff54f783d660c7ac397b6f6670b7eee92ecaf98`; workflow [44188273089](https://github.com/ashini-x/parmar-ai/actions/runs/44188273089) passed. The workspace now uses user bubbles, assistant cards, model/thinking badges, observable request/stream activity, green completion status and response metadata. Expired catalogue checks now re-verify only the selected model before generation. The cross-model history fix is deployed in commit `252622df4a8429448252471dd61ce0cc48adc092`; workflow [44195976369](https://github.com/ashini-x/parmar-ai/actions/runs/44195976369) passed. Generation now removes failed/empty turns, normalizes role order and sends a bounded recent transcript while preserving the full D1 history. Model-list Count Tokens eligibility is explicitly distinguished from GenerateContent permission. The follow-up PR #331 (`9acd131b48336f0584cd9173837017651741a4e6`) is deployed in workflow [44200720507](https://github.com/ashini-x/parmar-ai/actions/runs/44200720507); it distinguishes Count Tokens probe failures from GenerateContent failures and surfaces only safe Google status/reason/permission codes. Production context verification succeeded on Hydrogen HIGH and XHIGH in the same conversation after a failed Carbon HIGH attempt; the post-PR #333 Carbon retry initially failed with Worker 502 from upstream Vertex 401/403, but a later Carbon HIGH request in the same conversation succeeded at 00:50:52 UTC on 2026-11-18; D1 confirms 7,673 prompt tokens, 61 output tokens, 8,011 total tokens and 11,486 ms elapsed. The earlier denial's exact stage/reason remains unknown. The 200,000-token cumulative per-chat budget is now merged and deployed by PR [#335](https://github.com/ashini-x/parmar-ai/pull/335), merge commit `109e21b155b794ec2ac1cc29274d5513e56c6762`. Exact CountTokens preflight, D1 prompt/output reservation, Vertex usage settlement, legacy usage backfill, read-only enforcement and a visible meter with manual GitHub Markdown checkpoint handoff are live. Each new chat receives a fresh budget; GitHub checkpoint import remains manual. PR validation [44221814569](https://github.com/ashini-x/parmar-ai/actions/runs/44221814569) passed typecheck, 494 Vitest tests/72 files, 62 Node tests/9 files and three Worker dry-runs. Production release [44222082173](https://github.com/ashini-x/parmar-ai/actions/runs/44222082173) passed paired deploy, root/health smoke, BRVIN service binding, Fatman retrieval readiness and release acceptance. Versions: `parmar-ai` `e94b142b-5ddf-448e-a51b-0c9709bfb7f1`; `brvin-service` `44547ea0-830e-41f8-97cb-95594959cae2`; manifest artifact `14391366648`. Owner-reported authenticated production acceptance has since passed for M4 waiting/streaming, Stop/partial retention, Edit/resubmit, Regenerate, usage-meter/in-flight reservation and cross-tab concurrency (independent chats may run in parallel; same-chat simultaneous generation is blocked). The exact 200,000-token hard-boundary test remains outstanding. PR #333 (`46d8d4a738d7f2d6d9c2fe37d9899caf8d8c6bd5`) is now deployed in workflow [44205352694](https://github.com/ashini-x/parmar-ai/actions/runs/44205352694). Owner errors name `StreamGenerateContent` precisely and safely extract a permission/reason from Google's formatted error message when supplied. The post-PR #333 Carbon HIGH retry occurred at 00:24:02 UTC on 2026-11-18 in the same conversation and failed with zero tokens; the matching Worker generation request returned HTTP 502 after 7,339 ms on deployed version `8ae9c848-28a1-4ec7-9c5a-001f8380d7f9`. The Worker mapped that failure from upstream Vertex 401/403, but D1/Cloudflare telemetry did not retain the response, so the exact stage and denied permission/reason remain unknown. A later Carbon HIGH call succeeded; the old denial is intermittent and does not justify a blind IAM change.
## Current feature documentation

The v2.8.0 implementation includes:

- Telegram-first SSC doubt solving.
- Durable Object conversation and job state.
- Cloudflare Queue processing with retry/DLQ behavior.
- Structured Gemini/Vertex answer generation and validation.
- Semantic native Telegram quiz mode.
- Generic-MCQ topic clarification without random topic invention.
- Independent native Telegram quiz batches of up to 10 items.
- Per-quiz answer/session persistence.
- Quiz-result conversation context for follow-up explanations.
- D1 AI usage and analytics accounting.
- Protected admin controls and auditability.

### Native quiz contract

The current native quiz flow is intentionally different from ordinary text answers:

1. A genuine quiz intent is classified as quiz mode.
2. A generic quiz request without a topic anchor is intercepted before model generation and asks for a topic.
3. A topic reply continues the original requested quiz quantity.
4. The model returns validated quiz item(s).
5. Each batch item is delivered as its own Telegram native quiz/poll.
6. The selected answer is persisted against the quiz session.
7. Telegram's native result/explanation remains the student-facing vote result; Parmar does not send a duplicate result message.
8. The result is retained in short conversation context for subsequent explanation/follow-up questions.

## Documentation maintenance rule

Documentation must describe **deployed behavior, not aspirations**.

Whenever a change affects security, data handling, access control, Telegram behavior, persistence, AI contracts, quota/limits, admin operations, testing, or release procedures, update the relevant documentation in the same release.

Do not document unshipped Battle Arena, squad, social graph, ranking, economy, or other future systems as current product capabilities.

For repository-wide legal/security rules, see:

- [../LICENSE](../LICENSE)
- [../SECURITY.md](../SECURITY.md)
- [../PRIVACY.md](../PRIVACY.md)
- [../AI_USAGE_POLICY.md](../AI_USAGE_POLICY.md)
- [../TRADEMARKS.md](../TRADEMARKS.md)
- [../GOVERNANCE.md](../GOVERNANCE.md)
- [../CONTRIBUTING.md](../CONTRIBUTING.md)
- [../SUPPORT.md](../SUPPORT.md)

## Owner Intelligence — approved central Memory Hub and AI collaboration design

The live Owner Memory Hub stores curated project memory and document-mediated Gemini/ChatGPT collaboration; it does not move or copy application source code, and each source-code repository remains independent. Gemini Owner Intelligence is the architecture/planning/review workspace; ChatGPT Software Engineer is the separately authorized code/test/PR/merge/deploy executor; the Owner makes final decisions. The hub, hierarchical manifests and M4.4 pinned context loader are implemented; automated and authenticated Owner acceptance are complete. See [OWNER_INTELLIGENCE_AI_COLLABORATION_PROTOCOL.md](OWNER_INTELLIGENCE_AI_COLLABORATION_PROTOCOL.md), [OWNER_INTELLIGENCE_MEMORY_AND_CONTEXT_ARCHITECTURE.md](OWNER_INTELLIGENCE_MEMORY_AND_CONTEXT_ARCHITECTURE.md), and the [Owner roadmap](OWNER_INTELLIGENCE_WORKSPACE_ROADMAP.md). The original 200K per-chat limit and M4.6 fixed-B/O(N) context acceptance remain mandatory.
### Current hub and Owner App status (2026-11-19 IST)

The repository [`ashini-x/owner-memory-hub`](https://github.com/ashini-x/owner-memory-hub) is verified **Private**. The Owner App's selected-only installation and M4.3 Save/read-back/Conflict acceptance are complete. M4.4 is also accepted: the Owner attached the Owner Gemini Intelligence project from a Scratchpad, verified the pinned repository/branch/commit and active-file provenance, observed Gemini read the attached memory, and confirmed that a separate unattached Scratchpad could not access it. See the [M4.4 acceptance record](OWNER_INTELLIGENCE_M4_4_ACCEPTANCE.md).

**M4.4 production checkpoint (2026-11-19 IST):** Worker PR #361 and Owner Memory Hub PR #1 are merged. Release workflow [44568064917](https://github.com/ashini-x/parmar-ai/actions/runs/44568064917) passed 521 Vitest tests/76 files, 62 Node tests/9 files, TypeScript, three Worker dry runs, paired production deployment, root/BRVIN health and release acceptance. The Owner subsequently passed the authenticated Project Context attach/read and independent Scratchpad-isolation walkthrough; screenshots and precise observations are recorded in [OWNER_INTELLIGENCE_M4_4_ACCEPTANCE.md](OWNER_INTELLIGENCE_M4_4_ACCEPTANCE.md). The release smoke itself remains distinct from the authenticated browser acceptance. M4.4 is closed; M4.5 is next.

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

PR #433 merged the exact-ID dispatch helper. The guarded Arena deployment and login smoke passed; no Workflow binding, inference or Cron was enabled. See the [live receipt and next S1 gate](CONTINUATION.md).

S1 control-only Workflow: Arena config binds `SIE_WORKFLOW` to `parmar-ai-arena-staging-sie`. Its inspection step closes only an admitted exact-ID cycle; a completed Workflow may return a failed cycle. It neither calls a provider nor qualifies a model. See [current runtime evidence](CONTINUATION.md).
