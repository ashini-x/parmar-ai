# AI Pipeline

**SIE foundation (2026-11-28):** No SIE provider invocation is wired into student generation. [Current staging receipt and next test](CONTINUATION.md).


## Input contract

The Worker accepts private Telegram text or photo messages; video uploads and mixed photo/video albums are rejected. Albums over five photos are rejected and the bot explains the limit in chat. Captions are bounded by `MAX_QUESTION_LENGTH`. A single photo is processed directly; photo-only Telegram album updates are staged for a 2.5-second quiet period and combined into one doubt (maximum 5 photos).

The text question and optional caption are passed to the Queue as a versioned `QuestionJob` containing:

- optional requested quiz count (1–10)

- `updateId`
- `chatId`
- `question`
- `messageId`
- `requestId`
- `createdAt`
- optional Telegram status message ID
- optional canonical Telegram user ID for analytics continuity

Photo file IDs are stored in the per-chat Durable Object job record for retries and are not included in Queue messages. At processing time, the consumer retrieves the photos from Telegram, validates JPEG/PNG/WebP type and size, then sends them to Gemini as inline image parts in message order. Downloads are capped at 7 MB per image and 12 MB total. The application does not persist the image bytes.

## Telegram runtime and latency boundary

The webhook and answer pipeline are separate stages:

- Webhook authentication uses the hashed secret in the dedicated `telegram_bots` table. Its schema initializer creates only that table and the active-connection index.
- `/start` sends the existing welcome directly before first-seen analytics, start-event analytics, command-menu synchronization or Google OAuth prefetch. The latter tasks run after the welcome through `ctx.waitUntil`.
- A normal question receives an early acknowledgement/typing action, then passes suspension and mode checks, idempotent acknowledgement reservation, and Durable Object admission.
- The Durable Object transaction owns duplicate checks, daily/burst counters and pending-job creation. The Worker awaits `QUESTION_QUEUE.send` before returning a queued response.
- Once the Queue accepts the job, the normal path schedules the Durable Object's `mark_queued`/typing hand-off in the background. A Queue consumer is allowed to claim the job while its Durable Object state is still `pending`.
- D1 runtime analytics and access checks use `ensureRuntimeAnalyticsSchema`, which creates only `users`, `events`, `questions`, `ai_access_overrides`, `ai_usage_attempts`, `admin_user_controls` and their runtime indexes. It is cached per D1 binding and does not run BRVIN migrations. Admin/BRVIN operations retain the full `ensureAnalyticsSchema` initializer.

The per-chat Durable Object remains authoritative for job state, quota, burst protection, leases, profile, recent conversation and recovery. D1 is a projection/access layer, not the primary operational job store.

## Queue-to-model processing

The Queue consumer confirms the bot connection is still active, claims a lease through the per-chat Durable Object, then loads the student profile and recent conversation concurrently. Each read has its own safe fallback. Google OAuth prefetch is started alongside those independent reads.

A validated answer packet is written back to the Durable Object under the active lease before final delivery. This allows a Queue retry to reuse already-generated content rather than needlessly regenerate it. Profile updates are lease-fenced and idempotent, but profile failure must not prevent a valid answer from reaching Telegram.

The Queue consumer is configured with batch size 1, 1-second batch timeout, up to 10 retries, 15-second retry delay, concurrency up to 50, and a dead-letter queue. The Durable Object serializes active jobs for each chat, even while different chats are processed concurrently.

## Context assembly

Before Gemini execution, the consumer builds a `ProfileContext` containing:

- target exam,
- recent topics,
- recent subjects,
- attention topics,
- revision queue,
- up to twelve recent completed in-scope conversation turns.

The context is deliberately bounded to avoid unbounded prompt growth.

## Question interpretation

The answer pipeline uses the recent context to resolve short follow-ups such as:

- `iska`
- `isko`
- `isme`
- `ye`
- `same`
- `phir se`
- `simple mein`

Explicit confusion and weakness wording is treated differently from ordinary factual questions so the personalization system does not manufacture false signals.

## Unsupported requests, uncertainty and language matching

Parmar AI must automatically match the language and natural register of the student's current message for every response, including answers, quizzes, clarifications, unsupported-feature notices and source abstentions. This is not limited to English, Hindi/Hinglish or Assamese; use any language the selected model can understand and generate. For mixed-language messages, mirror the dominant language and natural code-switching. Do not default to the bot's existing Hindi/English copy or Telegram's UI language.

If a request is outside the supported SSC GA/GS scope, asks for a feature/mode/command that is not explicitly documented as available in this student Telegram bot (including an undocumented request such as "Ranker Mode"), or cannot be answered confidently from reliable knowledge or permitted source evidence, the model must not guess. It sets `answerScope="out_of_scope"` and returns a short, naturally translated Version 1 feedback notice. The notice says the bot is currently Version 1, identifies that the requested topic/feature is not supported or known yet, asks the student to share what should be added or improved, and directs them to send feedback to the Telegram admin **@projectbrain**. The handle remains exactly `@projectbrain`.

The shared answer sanitizer preserves that model-written localized notice, removes quiz/takeaway/profile side effects from unsupported answers, and normalizes any unsupported quiz classification to text. This also applies in Fatman Mode: an explicit unsupported/no-evidence classification remains `out_of_scope` rather than being overwritten as `ssc_support`. Unsupported Fatman responses do not receive citations for unrelated retrieved pages. When there is no matching book evidence but the SSC question is otherwise answerable, the model includes a concise source-availability note in the student's language. Supported Fatman answers continue to use text mode and are classified as SSC support. Approved Parmar/BRɅIN identity questions remain in scope.

## Response mode

The model decides the presentation mode semantically. Ordinary open-ended doubts remain text responses. A genuine student-supplied MCQ, an explicit request to be tested, a request to generate an MCQ, or a clearly ongoing MCQ task produces responseMode=quiz and a Telegram-ready question, options, correct option ID and compact explanation.

An MCQ must have a topic anchor: the current request, a recent stored SSC topic, or the immediately preceding Parmar exchange when the bot asked the student to choose an MCQ topic. A fresh generic request such as “mcq” or “quiz” is intercepted before the Gemini call and answered with a topic-selection prompt instead of allowing the model to invent a random topic. A topic supplied in the direct reply can then continue as the MCQ task.

The application validates the quiz payload before delivery. Student-submitted options are preserved where practical, with four options preferred for generated SSC quizzes. Multiple-MCQ requests produce a bounded batch of independent native Telegram quizzes (maximum 10), each with its own answer session. Telegram's native quiz result remains the student-facing feedback surface; Parmar does not send a second result message. Quiz outcomes are retained in conversation context so later follow-ups can refer to the exact question and selected answer.

## Structured output

Gemini is expected to return an `AnswerPacket` with fields for:

- answer,
- SSC takeaway,
- scope,
- subject,
- topic,
- question mode,
- exam relevance,
- difficulty,
- profile signal/note,
- revision topic,
- detected exam,
- time sensitivity,
- thinking level/grounding metadata.

Malformed, incomplete, or terminal `MAX_TOKENS` output is rejected according to the retry policy.

## Thinking policy

The configured environment value is a **maximum ceiling**, not a fixed instruction for every question.

The runtime chooses among:

- LOW: direct factual or very simple questions,
- MEDIUM: ordinary concepts/comparisons,
- HIGH: difficult, ambiguous, confused, or trap-style questions.

## Grounding policy

Google Search grounding can be enabled for questions that the classifier considers time-sensitive/current. Static historical and conceptual questions should not be grounded merely because grounding is available.

## Streaming and Telegram progress resilience

When a partial-answer handler is available, Vertex AI is called through `streamGenerateContent?alt=sse`. The stream reader incrementally extracts the JSON `answer` field only after `responseMode` is identified as text. The complete response is still validated against the structured `AnswerPacket` contract; partial text is not treated as a final answer.

The same Telegram status message carries contextual phase labels and then cumulative answer chunks. Status edits have a 500 ms minimum interval; answer chunks are coalesced at 850 ms. Phase variants rotate every 2.5 seconds, and a writing state appears after a 2.3-second idle pause.

A cosmetic progress edit uses one Telegram API attempt with a 1-second timeout. The progress updater retries transient failures on the normal cadence; after three consecutive failures it disables only progress updates and resolves its waiters. It never disables Gemini generation or final answer delivery. The updater is stopped and any in-flight edit settled before the final answer/quiz replaces the status message.

## Answer post-processing

Before Telegram delivery:

- literal escaped newline/carriage-return/tab sequences are normalized,
- code-fence wrappers are stripped where appropriate,
- redundant or malformed answer packets are rejected upstream,
- the final answer is kept bounded for Telegram delivery.

## Usage accounting

After each successful Vertex HTTP response, Gemini usage metadata is normalized into an `AiUsageRecord`. The record stores prompt/input, candidate/output, thoughts/reasoning, tool-use, cached-input and total token counts plus the selected model, thinking level, grounding state and estimated cost.

When the model requires an internal retry, each genuine model attempt is recorded. Accounting uses `(update_id, queue_attempt, attempt)` as a duplicate-safe key so queue redelivery cannot double-count the same model attempt.

The usage ledger is asynchronous and isolated from answer delivery; analytics failure must not prevent a valid answer from reaching Telegram.



## Separate BRɅIN Intelligence Owner provider

The Owner workspace has an independent general-purpose request path. Its provider adapter accepts plain multi-turn text content and an optional Owner system instruction, calls the selected Vertex publisher model with the server-side service account and normalizes response text and usage metadata. It does not call the student question classifier, SSC system prompt, `AnswerPacket` parser, student profile context, student queue/quota, student usage ledger, Google Search grounding, Fatman or BRɅIN retrieval. BRɅIN context remains a future explicit opt-in and is not attached to general Owner messages.

The server-side candidate registry contains Gemini 4 Hydrogen, Carbon and Argon; Gemini 3.8, 3.7 and 3.6 Flash; and Gemini 3.5 Flash and Flash-Lite. These are candidates, not a claim that the production project is entitled to all of them. The catalogue probes each candidate at the configured project/location with Vertex Count Tokens; only a successful response marks it selectable. It caches successful catalogue results for 90 seconds, limits probes to three concurrent calls and applies an 8-second per-model timeout.

Model token limits and thinking metadata are recorded per model. Gemini 4 has a unified 1,048,576-token input/output budget; the adapter caps each request to its recorded single-request output limit (65,536 for Hydrogen and 32,768 for Carbon/Argon). Gemini 3.8/3.7/3.6/3.5 candidates use separate 1,048,576 input and 65,536 output limits. The adapter rejects models which have not passed the recent project/location check, clamps requested output to the model's single-request API limit, and never falls back to another model.

M4 binds the selected model and its model-specific thinking level to Vertex `generationConfig.thinkingConfig.thinkingLevel`. The Owner UI populates the thinking selector only from the selected registry entry's supported levels and default; the server independently validates the same choice and rejects unsupported values instead of downgrading them. The Owner generation route uses `streamGenerateContent?alt=sse`, emits `meta`, `delta`, `done` and sanitized `error` events, and filters provider parts marked as thought so internal thought text is not rendered as an answer. The browser Stop action aborts its request; request cancellation is forwarded to Vertex. Assistant text is stored in the dedicated Owner message table as it streams, with `pending`, `partial`, `complete` or `error` status. Model ID, thinking level, returned token usage and elapsed time are stored in the Owner-only `owner_intelligence_generation_metadata` table. Manual Regenerate and Edit/resubmit are supported; edits and regenerations remove subsequent turns to keep conversation order coherent. Automatic in-place stream reconnection is not implemented; saved partial text remains available when the conversation is reopened.

For transient Vertex capacity/rate-limit responses while opening the initial `StreamGenerateContent` request, the adapter retries HTTP 408, 429 and 5xx with exponential backoff and jitter, at most two retries (three attempts total), respecting a bounded `Retry-After` hint. The production configuration already uses the `global` endpoint. Retries happen only before a successful SSE response is accepted; no retry occurs for permanent 4xx or after response text has begun. Stop cancels the retry wait. The same model, thinking level, request contents and output cap are retained. This is resilience against transient shared-capacity contention, not a way to override sustained quota/billing limits.


## BRVIN central knowledge

BRVIN is the platform-level knowledge service. A PDF is ingested once into the central repository, assigned to a collection, OCR-processed, indexed by page and made eligible for retrieval only after page-grounded QA succeeds. The original Fatman 2nd Edition remains in its reviewed legacy namespace; no source is re-uploaded or silently re-keyed during the compatibility migration. In Fatman Mode, an explicit request such as "explain page 200" is resolved to the exact authorised page item when available, including its scanned image when the source is image-based.

The administrator-only BRVIN console is at `/admin/brvin`. It manages:
- **Knowledge sources:** book/document registry, fingerprint, page count, indexed-page count, processing state and error state.
- **Collections:** logical groups of documents. Collection membership alone does not grant every project access.
- **Projects:** explicit project identities and access grants.
- **Governance:** direct book-to-project grants and project-to-collection grants. A project has no knowledge access by default.
- **Operations:** append-only specialist-stage telemetry for secure upload, Vision OCR, page indexing, monitor/repair, recovery, retrieval QA and readiness. The browser refreshes the operational view every five seconds from D1.

New PDFs use private resumable GCS objects under `brvin/imports/{importId}/`, and BRVIN-owned AI Search keys under `brvin/books/{bookId}/pages/`. Existing additional Fatman book keys under `fatman/books/{bookId}/pages/` remain resolvable during migration; the built-in reviewed source remains under `fatman/pages/`. OCR outputs and cleanup derive their object prefix from the import's stored source path, so legacy and BRVIN jobs do not cross-delete one another. Previously indexed pages under the former `vrain/books/{bookId}/pages/` prefix remain readable without re-indexing; new imports write only BRVIN-prefixed keys. In-flight uploads retain their stored GCS object paths so cleanup remains correctly scoped.

The existing Cloudflare Workflow remains the durable execution engine: async Google Vision OCR, page batches, bounded retry/repair, index monitoring, distributed page-grounded retrieval probes and temporary OCR-object cleanup. A book is marked `ready` only after all expected pages are indexed and retrieval QA passes. Failures remain visible for administrator recovery and do not become retrieval evidence.

Retrieval is project-scoped server-side. A request resolves an active BRVIN project, computes its directly assigned books and books in assigned collections, then admits only `ready` sources with `indexed_pages = page_count`. Search hits are filtered again against the allowed source prefixes before passages/citations are returned. Fatman uses its own `fatman` BRVIN project grants. If no page evidence is retrieved, Fatman Mode still calls the normal SSC mentor prompt to answer from established knowledge and clearly marks that no book passage was verified; it no longer blocks the answer with a canned retrieval message. When page evidence is available, Gemini explains it in its own words and preserves the normal SSC Focus takeaway. Future products should call the shared BRVIN retrieval service with their own registered project slug; they must not query the shared AI Search namespace directly.

The current implementation uses the existing D1 database, GCS bucket, Cloudflare Workflow and shared AI Search namespace to avoid resource duplication. Project access is isolated logically at the service boundary and index-key prefix; deployments that require hard tenant isolation can later allocate a dedicated namespace/bucket without changing the project/collection model.
## Owner Gemini Intelligence — separate text-generation and session accounting path

The private Owner workspace is not part of the student Telegram answer pipeline described above. It uses its own Owner-only D1 conversations/messages and server-selected Vertex Gemini provider path. The Owner selects the exact verified model and supported thinking level; no student SSC prompt, response contract, profile context, student quota admission or automatic BRɅIN retrieval is applied.

Each Owner conversation has a cumulative 200,000-token lifetime budget, independent of the model's context window and independent from other chats. Before persisting a new, edited or regenerated prompt, the Worker calls Vertex CountTokens for the exact bounded conversation contents. It atomically reserves the prompt count plus the allowed output token capacity in D1. Only after the reservation succeeds does it commit the prompt change and start the Vertex stream. The output allowance is capped by the remaining session budget and the provider's configured per-request output limit.

On a final stream event, the reservation is settled using Vertex `usageMetadata.totalTokenCount`; this total is the usage figure persisted for the generation. If no final usage metadata arrives (for example, a stream is interrupted), the reservation is charged conservatively rather than treated as zero usage. Edit and Regenerate do not refund tokens already consumed by previous generations. Legacy conversations initialize their usage row from available assistant generation totals; historical usage that was never recorded cannot be reconstructed. Starting a new chat creates a separate fresh budget. The budget is an application-level Owner safeguard, not a replacement for project billing controls, provider quotas, context windows or rate limits.

When the available budget cannot fit a prompt and at least one output token, the existing conversation is locked read-only. The workspace displays its usage, reserved and remaining counts and reminds the Owner to create a GitHub Markdown checkpoint and manually paste that link into a new chat. It does not automatically retrieve or import GitHub content.
