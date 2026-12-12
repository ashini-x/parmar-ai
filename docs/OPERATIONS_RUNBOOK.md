# Operations Runbook

**SIE foundation (2026-11-28):** Keep the Arena scheduler paused, Cron empty and the budget unseeded during dispatcher development. [Current staging receipt and next test](CONTINUATION.md).


## First-contact `/start` latency
- The `/start` welcome text is intentionally unchanged.
- Webhook authentication provisions only the dedicated `telegram_bots` table/index; it must not trigger the full analytics/BRVIN schema initializer.
- First-seen and `/start` analytics writes run after the welcome has been delivered. Command-menu sync and Google OAuth token prefetch remain background preparation.
- Use `telegram_webhook_authenticated.authenticationMs` and `telegram_start_welcome_delivery.deliveryMs` in Worker logs to separate authentication/D1 latency from Telegram's outbound message latency.
- Do not move full analytics migrations, BRVIN readiness checks, Gemini generation, or command-menu sync back in front of the welcome.

## Question latency diagnosis

Use the same `requestId` / `updateId` across Worker, Queue and completion logs. Do not diagnose latency from generic invocation wall time alone.

| Log | Inspect | Meaning |
|---|---|---|
| `telegram_question_queued` | `totalWebhookMs`, `acknowledgementReservationMs`, `acknowledgementDeliveryMs`, `suspensionAndModeLookupMs`, `quizStateMs`, `jobAdmissionMs`, `queuePublishMs` | Webhook admission through durable Queue publication |
| `telegram_question_marked_queued` | `durationMs` | Background Durable Object state/typing hand-off |
| `question_processing_started` | `queueWaitMs`, `attempts` | Delay between enqueue and Queue consumer processing |
| `question_context_loaded` | `contextReadMs` | Parallel profile and conversation reads |
| `question_answer_generated` | `answerPipelineMs`, `model`, `thinkingLevel`, `grounded` | Retrieval/model answer-generation pipeline |
| `question_completed` | `attempts`, `answerLength` | Final processing and delivery completed |
| `telegram_partial_answer_stream_failed` | `error` | Cosmetic Telegram progress edit failure |

Interpret the stages in order:
1. High `totalWebhookMs`: inspect acknowledgement reservation/delivery, suspension/mode lookup, quiz state, job admission and Queue publish separately.
2. Low webhook time but high `queueWaitMs`: inspect Queue consumer health, concurrency, backlog, retries and Durable Object ordering/recovery.
3. High `contextReadMs`: inspect D1/profile and Durable Object conversation reads.
4. High `answerPipelineMs`: inspect Gemini/Vertex latency, thinking level, grounding, prompt size, images or optional retrieval.
5. A progress-edit warning is not proof that Gemini failed. The progress editor retries transient failures and disables only cosmetic progress after three consecutive failures; final answer delivery has its own Telegram retry path.

The normal question path awaits `QUESTION_QUEUE.send`; after that succeeds, `mark_queued` and the Durable Object-owned typing hand-off run through `ctx.waitUntil`. Generic Worker `wallTimeMs` may include this background work after the user-facing webhook response path has returned. Use the explicit stage timings above.

For `/start`, compare `telegram_webhook_authenticated.authenticationMs` with `telegram_start_welcome_delivery.deliveryMs` and `delivered`. The original welcome is sent before first-seen analytics, `/start` event logging, command-menu sync and Google OAuth prefetch. Do not interpret full Worker wall time as welcome-delivery latency.

## First checks
1. Confirm Worker configuration.
2. Confirm Queue consumer and Durable Object.
3. Send one SSC question.
4. Confirm typing starts and stops.
5. Confirm answer delivery.
6. Confirm `/admin` analytics update.
7. Test Telegram connection from the dashboard.

## Telegram not responding
Check dashboard bot status, webhook info, Worker logs, Queue consumer, recent question-processing events, and Telegram delivery errors.

## Typing remains active
Inspect Queue retries, Durable Object leases/recovery, AI timeouts, and Telegram delivery failures. Typing must be bounded by recovery logic.

## Dashboard not interactive
Check the deployed revision, browser console, and generated dashboard JavaScript. Redeploy the exact verified revision if necessary.

## Student access action failure
For Grant/Revoke/Suspend/Unsuspend, verify admin session, same-origin request, `/admin/api/action` response, D1 state, and dashboard refresh. These mutations are server-side and verified.

## Telegram Test connection
The test action must not require a student Telegram ID. It should call Telegram `getMe` and `getWebhookInfo`. An `invalid_user_id` response indicates a regression in generic admin-action validation.

## Queue backlog
Check consumer health, retries, DLQ, Durable Object alarms, AI provider timeouts, and Telegram delivery. Do not delete state blindly.

## Secret rotation
Rotate at the provider, update Cloudflare, and validate the affected integration.

## Rollback
Use the last verified Cloudflare version. Do not treat an ad-hoc edited working directory as a rollback artifact.

## BRVIN knowledge operations

For the complete current administrator workflow, see [BRVIN_ADMIN_RUNBOOK.md](BRVIN_ADMIN_RUNBOOK.md). For detailed engineering/operator troubleshooting, see [BRVIN_OPERATIONS_RUNBOOK.md](BRVIN_OPERATIONS_RUNBOOK.md).

Use the administrator-only **BRVIN** console at `/admin/brvin` (also linked from `/admin`). The former `/admin/fatman/books` address redirects to BRVIN.

### Add a knowledge source
1. Enter a source title and choose a collection. The title defaults from the PDF filename if left blank.
2. Optionally select one or more projects to grant direct access. Leaving the selection empty does not grant the book to any project.
3. Choose the PDF. The browser validates the PDF header, calculates its SHA-256 fingerprint and reads its page count. Current upload guardrails are 1 GB and 2,000 pages per PDF.
4. Confirm the Google Cloud Vision OCR cost notice and start the secure resumable upload.
5. Keep the page open until transfer completes. OCR, indexing, recovery and retrieval QA continue in Cloudflare Workflows after the transfer is complete.

### Observe live specialist work
The right-hand BRVIN operations console refreshes every five seconds from the D1 event ledger. It shows real workflow events (not simulated agent activity): secure upload milestones, Vision OCR submission/completion, page-index progress and repairs, retrieval QA, recovery and readiness. Open **Operations** for a book to inspect its per-import event history and live Vision/Workflow status. The books list shows the registry status and indexed/expected pages.

### Manage project knowledge boundaries
- A collection organises sources but does not make them globally searchable.
- Assign a collection to a project to grant that project access to every verified book in that collection.
- Direct book grants can be managed independently for exceptions.
- Access is additive: a project can see a book through a direct book grant or through a collection grant.
- A newly created project has no book access until an administrator assigns sources.
- Fatman is pre-registered as a BRVIN project. Its existing reviewed 538-page source and the previously managed Fatman reference books are migrated into its grants. Newly uploaded documents are not automatically added to Fatman's knowledge unless selected or added to one of Fatman's assigned collections.

### Recovery and failure handling
If the browser closes during transfer, select the same PDF again so the fingerprint can resume the secure upload or start a fresh transfer if the GCS session expired. If the upload completed but indexing failed, use **Resume** from the job's operations controls when the saved Vision OCR result is available. If retrieval QA fails, the book remains unavailable to project retrieval until it passes.

Do not give administrators GCP credentials or direct bucket access. Do not mark a source ready manually or bypass its retrieval verification. The BRVIN console and APIs require the existing admin session; mutating API requests enforce same-origin CSRF checks. The shared D1 registry is migrated idempotently when analytics schema initialization runs.

The legacy `/admin/fatman` importer and `/admin/fatman/monitor` remain for the original reviewed Fatman PDF. They do not become the generic BRVIN ingestion surface.

## SIE release bootstrap: owner prerequisites

1. Workers & Pages → parmar-ai → Settings → Build → Branch control. Confirm the production branch, disable Enable Preview Builds, save, and verify the setting persists. Before merging, disconnect or otherwise verify that the production Git trigger cannot upload/deploy on main independently of the protected Actions release. Do not test by pushing. Preserve the running deployment.
2. GitHub Settings → Rules → Rulesets: protect main, require independently reviewed PRs and checks for release policy changes, disallow direct/force pushes and uncontrolled bypass. Settings → Environments → production: require independent reviewers, prevent self-review, restrict deployments to main.
3. Scope production deployment and verification credentials to production, and staging credentials to their own environments. Remove generic production-capable secrets from repository/organization access. Verify without exporting secret values. If independent authorization or credential isolation is unavailable, keep deployments disabled.
4. Only after confirmation, validate the policy-only PR; no deployment job may run. Recheck production version/traffic and stage the implementation separately.

## Current publication checkpoint (supersedes earlier prerequisites)

Branch previews are authorized; new rulesets or Environment approvals are not prerequisites for staging. Bootstrap `a4a6de35147f860eafab68751542365923373b94` preserves the existing main-push release path and secret names. Scope, main ref, event type and SHA must match. The dedicated Arena D1 migration is no longer skippable by commit message. All 21 local release-policy tests passed. GitHub rejected both authenticated push attempts with HTTP 403. No bootstrap PR, CI, deployment, model calls or spend. Restore session write access for contents, workflow updates and PR creation in this repository, then publish the policy-only branch first. Verify persistent Arena behavior separately after the implementation merge.

## S1 reservation ledger — implemented and tested, not deployed

[Implementation commit](https://github.com/ashini-x/parmar-ai/commit/b43806fea8e410d5d9e2ee1cc2458950dc7dd519) on [PR #424](https://github.com/ashini-x/parmar-ai/pull/424); [policy #423](https://github.com/ashini-x/parmar-ai/pull/423) at `818160e` passed [release validation](https://github.com/ashini-x/parmar-ai/actions/runs/46117350258). Staging migration 0003 pins approved limits when a cycle is admitted. A single conditional D1 insert checks active state, pause, deadline, request/model counts, concurrency and worst-case tokens/micro-USD per cycle and model. Replay cannot authorize another call; releasing a slot does not refund its budget. No policy is seeded. This ledger is not yet connected to a provider. Never reserve estimated average usage in place of a verified worst-case bound.

Tests: tsc passed, Worker 589/589, Node 70/70, scope 21/21, staging dry-run passed. Disposable local Wrangler D1 applied 0001–0003: paused=1, approved policies=0. Persistent Arena D1 read-only ledger has 0001 only. No workflow run, snapshot, qualification or inference; spend $0. Production build trigger lookup returned 401, so Actions classification alone does not establish main-push isolation. No merge or persistent deployment. Next: wire reservation to the durable staging dispatcher with a trusted price ceiling, provider timeout and persisted attempt result.

S1 control-only Workflow: Arena config binds `SIE_WORKFLOW` to `parmar-ai-arena-staging-sie`. Its inspection step closes only an admitted exact-ID cycle; a completed Workflow may return a failed cycle. It neither calls a provider nor qualifies a model. See [current runtime evidence](CONTINUATION.md).
