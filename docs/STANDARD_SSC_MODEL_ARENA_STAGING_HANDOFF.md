# Standard SSC Model Arena — Staging Handoff

**SIE foundation (2026-11-28):** The SIE foundation deployment supersedes earlier Arena version receipts; it is not acceptance of Auto qualification. [Current staging receipt and next test](CONTINUATION.md).


**Status:** PRs #409/#410/#412/#415/#416/#418 merged; Engineer v2 and bounded Auto-Router deployed to Arena staging Worker v18 at 100%; CI and login smoke passed; repeated benchmark and authenticated report acceptance pending  
**Checkpoint:** 2026-11-22 IST  
**Repository:** https://github.com/ashini-x/parmar-ai  
**Environment:** Isolated Cloudflare staging Worker only

This is the authoritative Arena staging handoff. PRs #409/#410/#412/#415/#416/#418 are merged. Engineer v2 and PR #418's bounded staging Auto-Router/telemetry are deployed to Arena Worker v18 at 100% traffic. The dedicated staging D1 schema remains applied and ledger-verified; the v18 admin login smoke passed. Repeated representative Arena comparisons and real authenticated v2 Engineer report/browser acceptance remain open. Secret values have not been retrieved.

## 1. Current status — 2026-11-22 implementation checkpoint

Historical E0 baseline (not current main):
- E0 main SHA before Arena Engineer: `12ed70ddbfd69837b2d3de9b13e43f11786cd181` (PR #408 merge).
- Current main after PR #409: `b88dbff3d76e7007034a6c653d287d0bfd5227d1`.
- PR #408 is merged; its documentation Release validation succeeded.
- PR #409 merged E1–E5 at `b88dbff3d76e7007034a6c653d287d0bfd5227d1`.
- PR #410 merged the migration recovery at `72ffe1c50b2969d319fba8f3b873f9bf8c926dcb`.
- PR #412 merged the progress/retry UX at `8c2ef4ba539f9633413e6baffe1454bb93cd355c`.
- PR #415 merged Engineer v2 at `bc25eab53568763ad12e8fe6003ea82b4d775c38`; PR #416 merged the recovery trigger at `aecfb57007c77b6c08eae4bba38b3e92964a19e1` (latest main).
- PR #409 Release validation `44941608109`, M14 compatibility `44941608045`, PR #410 Release validation `44942662102`, PR #412 PR validation `44954182684` and main Release validation `44955722706` passed. Relevant Cloudflare preview builds passed.
- Each Arena-related squash merge used the required `[staging-only]` marker; the release production-scope classifier passed and production deployment jobs were skipped.

**Live admin URL:** https://parmar-ai-arena-staging.thenewtongs.workers.dev/admin/login

| Area | Verified state |
|---|---|
| Main baseline | PR #409 merged at `b88dbff3d76e7007034a6c653d287d0bfd5227d1` with `[staging-only]` subject |
| Arena implementation | E1–E5 merged in PR #409; progress/retry UX merged in PR #412; Engineer v2 merged in PR #415; deployed to staging |
| Arena Worker at latest recheck | `parmar-ai-arena-staging`, version 17 (`d76d6ceb-db9c-4b6e-92e3-b0aa8c794038`), 100% traffic; PR #415 bundle deployed via PR #416 recovery |
| Staging D1 at E0 | `parmar-ai-arena-staging`, ID `30df9bf6-e852-4f15-8fd7-43bd96cb1cdf`, APAC |
| Staging D1 schema after E1 | 36 tables: 33 pre-existing + `d1_migrations`, `arena_runs`, `arena_engineer_reports`; migration ledger verified |
| Staging Worker DB binding | DB points to the dedicated staging D1 |
| workers.dev route | Enabled |
| preview route | Live Cloudflare read-back says `previews_enabled=true`; this contradicts the older PR #401 remediation note below. Do not repeat the older false value as current. |
| Runtime secrets | Six secret names present; values not read: ADMIN_DASHBOARD_PASSWORD, ADMIN_SESSION_SECRET, GCP_CLIENT_EMAIL, GCP_PRIVATE_KEY, GCP_PRIVATE_KEY_ID, FREEMODEL_API_KEY |
| Engineer model | Branch configuration defaults `ARENA_ENGINEER_MODEL=gemini-3.8-flash`; separate request/prompt/budgets, but not a distinct stronger model |
| Production impact | No production deployment/resource mutation. Main release classifier passed; production deploy jobs were skipped for PR #409. Shared Worker source has staging-guarded Arena handlers and production HTML stripping. |

The following feature code is merged into main and deployed to the Arena staging Worker. The authenticated feature flow has not yet been exercised:
- `migrations/arena-staging/0001_arena_engineer.sql` creates `arena_runs` and `arena_engineer_reports`.
- `wrangler.arena-staging.jsonc` configures `migrations_dir` only for the dedicated staging D1 `DB` binding.
- The staging workflow validates the exact Worker, ENVIRONMENT, database name/ID and migration directory before applying migrations.
- Generation stores each run before returning the opaque run ID.
- Judging accepts only the run ID, reloads canonical candidate data from D1, retains blind randomization/rubric/tie policy and persists the scorecard before declaring it saved.
- Engineer accepts only a run ID, rechecks canonical eligibility, then generates and saves structured analysis and the complete coding-agent prompt.
- History/detail/delete APIs and responsive history/report UI are present.
- Automated tests also cover D1 run-write failure and judge-scorecard-write failure; these fail closed so no unsaved record can enable Engineer.
- Full Release validation (TypeScript, Vitest, Node and Worker dry-runs) and M14 compatibility workflows passed at the current branch head. The preview build passed.

**Not yet verified:** authenticated admin session, real Vertex/FreeModel generation, persisted blind judge, eligible Engineer action, real Gemini Engineer report, prompt copy and report reopen after reload. The Worker deployment and login-page smoke passed, but login smoke alone does not prove the authenticated feature works.

### Deployment and acceptance sequence
1. Confirm PR #410's staging-only recovery merge and workflow run `44942783069` remain successful; no further migration rerun is needed for E1.
2. Re-read the live Worker version, 100% deployment, route, staging environment and exact D1 binding.
3. Re-read the D1 migration ledger and schema; confirm `0001_arena_engineer.sql`, `arena_runs` and `arena_engineer_reports` remain present.
4. Complete authenticated browser acceptance: generate a real comparison, judge it, verify the saved scorecard, confirm Engineer enablement only for eligible evidence, run Engineer, reopen the report, copy the prompt and delete the run.
5. The GitHub Actions Cloudflare token needs D1 Read/Write (D1 Edit) for future normal migration runs. The one-time recovery marker must not be reused for future migrations unless the exact migration was separately applied and verified. Do not read or expose the token value.
6. Do not retrieve runtime secret values or weaken admin auth to automate acceptance.
7. Update this handoff, specification, continuation prompt and README with real run/report IDs and exact remaining acceptance outcome.

## 2. GitHub implementation and release history

### PR #400 — Standard SSC Model Arena

- PR: https://github.com/ashini-x/parmar-ai/pull/400
- Merged commit: 2fdf95af9d585ccb5bd0ba2187a67132d9ad7051
- Commit title: [staging-only] Add Standard SSC Model Arena

Implemented the Arena inside the existing admin dashboard. It uses the production SSC prompt builder and shared AnswerPacket validation. Vertex AI/Gemini is the baseline; FreeModel is the candidate. Both receive the same production-built user prompt.

The FreeModel side includes catalogue discovery, candidate model selection, configured primary model, Auto-Router/failover, and handling for unavailable models, rate limits, server errors, timeouts and malformed responses. JSON response mode is requested only where model capability metadata advertises support. The implementation does not force a reasoning-effort parameter onto candidate models.

The UI includes side-by-side outputs, model catalogue refresh, Auto-Router and individual model selection, fact/comparison/follow-up/quiz/identity/scope presets, Telegram-style formatted previews, raw AnswerPacket inspection, latency/token/thinking/estimated-cost metrics, browser-session turns, local winner/tie voting and JSON benchmark export.

Historical E0 behavior: Arena generation and judging were stateless; temporary comparison data lived only in the browser. PR #409 replaces that baseline with staging-only D1 persistence on its implementation branch. Until the PR is merged and the migration/deployment workflow succeeds, the live staging Worker still has the old behavior.

### PR #401 — Initial manual staging deploy and route isolation

- PR: https://github.com/ashini-x/parmar-ai/pull/401
- Merged commit: 2262bb93b00fbb83942667dfd452d91ef70abac0
- Commit title: [staging-only] Add safe manual deployment for Model Arena

At the time PR #401 was merged, .github/workflows/arena-staging-deploy.yml used workflow_dispatch only, with a confirmation input defaulting to do-not-deploy. This is historical: PR #406 later added a narrowly path-filtered push-to-main trigger for Arena source/config/workflow changes. Manual workflow_dispatch remains as a fallback and still requires selecting deploy-arena-staging.

The workflow checks out the selected branch, installs dependencies, verifies the existing GitHub Cloudflare deployment credentials, performs an Arena-config dry-run, deploys only the isolated Arena Worker and smoke-tests its admin login page.

GitHub Actions deployment credentials were present and passed validation:
- CLOUDFLARE_API_TOKEN
- CLOUDFLARE_ACCOUNT_ID (repository secret or repository variable)

These are GitHub deployment credentials, not Worker runtime variables. Do not add them to the Cloudflare Worker.

The staging route guard in src/index.ts allows only /admin and /admin/* paths when ENVIRONMENT is staging. Other paths, including root, health and Telegram webhook/setup paths, return 404. test/arena-staging-route-guard.test.ts verifies /admin/login remains available and paths such as /health return 404.

**Scope note:** this is an admin-path boundary, not a newly isolated Arena-only router. The shared admin application code is reused. Use the staging Worker for Arena acceptance; do not assume every legacy admin subpage has its production dependencies in staging.

### Validation and deployment evidence

- PR #401 pre-merge validation passed typecheck, Vitest, Node tests, Worker dry-runs including the Arena config, and production-scope checks.
- Post-merge Release validation passed: https://github.com/ashini-x/parmar-ai/actions/runs/44805623907. Production deployment jobs were skipped for the staging-only change.
- Arena staging deploy workflow: https://github.com/ashini-x/parmar-ai/actions/runs/44806050579.

The first deployment attempt failed after Worker script upload. Cloudflare returned error 10007 when Wrangler queried the script's workers.dev subdomain: “This Worker does not exist on your account.” The account-level thenewtongs workers.dev subdomain existed and the Arena script had been uploaded, but the script's own workers.dev route was disabled.

The remediation was performed directly in Cloudflare:
- POST /accounts/{account_id}/workers/scripts/parmar-ai-arena-staging/subdomain
- Historical response at PR #401 remediation time: enabled=true, previews_enabled=false. A later E0 live read-back reported previews_enabled=true; see the current state table at the top of this handoff.
- A follow-up GET confirmed that the route was enabled.

The failed GitHub job was re-run. Deployment and the “Verify the Arena admin login page” smoke test both succeeded on attempt 2. Final run conclusion: success.

This was a Cloudflare route-provisioning issue, not an Arena code, D1 schema or model-provider failure. It did not require changing production configuration.

## 3. Cloudflare staging resources

### Worker

| Setting | Value |
|---|---|
| Worker | parmar-ai-arena-staging |
| Config | wrangler.arena-staging.jsonc |
| Entrypoint | src/index.ts |
| Environment | staging |
| Hostname | parmar-ai-arena-staging.thenewtongs.workers.dev |
| Login | /admin/login |
| workers.dev | Enabled, confirmed by Cloudflare API |

The staging config has workers_dev=true and keep_vars=true. Keep the dashboard-managed runtime variables/secrets intact during Wrangler deployments. Do not casually remove or change keep_vars.

### Dedicated D1

| Setting | Value |
|---|---|
| Name | parmar-ai-arena-staging |
| Database ID | 30df9bf6-e852-4f15-8fd7-43bd96cb1cdf |
| Region | APAC |
| Worker binding | DB |

This is a dedicated staging database, not production parmar-ai D1. The staging config binds only this database. It does not bind the production Telegram Queue, production Durable Object namespace, production BRVIN service, production AI Search or production D1. The E1 branch adds an Arena-only migration directory on this D1 binding; do not deploy/apply it before PR merge and the exact-target workflow guard.

### Plain configuration values in wrangler.arena-staging.jsonc

| Variable | Configured value |
|---|---|
| APP_VERSION | arena-staging-1 |
| ENVIRONMENT | staging |
| GCP_PROJECT_ID | project-90db7be4-619f-4ed7-89b |
| GEMINI_MODEL | gemini-3.8-flash |
| GEMINI_LOCATION | global |
| GEMINI_THINKING_LEVEL | HIGH |
| ENABLE_GOOGLE_SEARCH_GROUNDING | true |
| MAX_OUTPUT_TOKENS | 1200 |
| MAX_QUESTION_LENGTH | 4000 |
| VERTEX_TIMEOUT_MS | 25000 |
| AI_INPUT_USD_PER_MILLION | 0.75 |
| AI_CACHED_INPUT_USD_PER_MILLION | 0.075 |
| AI_OUTPUT_USD_PER_MILLION | 3.75 |
| ADMIN_DASHBOARD_USER | arena-admin |
| FREEMODEL_PRIMARY_MODEL | claude-sonnet-5-5 |

The AI cost-rate variables are used for Arena estimates. They are not authoritative provider invoice amounts.

### Live Worker binding-name inspection

A Cloudflare settings read during this handoff confirmed the following names and types. Secret values were not retrieved.

| Binding | Type |
|---|---|
| ADMIN_DASHBOARD_PASSWORD | secret_text |
| ADMIN_SESSION_SECRET | secret_text |
| GCP_CLIENT_EMAIL | secret_text |
| GCP_PRIVATE_KEY | secret_text |
| GCP_PRIVATE_KEY_ID | secret_text |
| ADMIN_DASHBOARD_USER | plain_text |
| GCP_PROJECT_ID | plain_text |
| GEMINI_MODEL | plain_text |
| GEMINI_LOCATION | plain_text |
| GEMINI_THINKING_LEVEL | plain_text |
| ENABLE_GOOGLE_SEARCH_GROUNDING | plain_text |
| FREEMODEL_PRIMARY_MODEL | plain_text |
| DB | d1 |

**Correction from the 2026-11-22 live settings read:** FREEMODEL_API_KEY is now present by name as a secret_text binding. The value has not been retrieved or verified; a live authenticated inference request is still required.

## 4. Provider credentials — exact checkpoint

Never put actual credentials, keys, passwords, tokens or full credential files in GitHub documentation, source code, issues, PR comments or chat.

### Admin login

The user confirmed adding:
- ADMIN_DASHBOARD_PASSWORD
- ADMIN_SESSION_SECRET

Cloudflare settings API independently confirmed both secret binding names exist. The username is already configured as ADMIN_DASHBOARD_USER=arena-admin.

The password and session secret must be unique to staging and different from each other and from production values. Their values are intentionally not recorded.

**Not verified:** interactive sign-in. The GitHub smoke test only verified that the login page returned HTTP 200 with expected page text.

### Google Vertex AI

Cloudflare currently lists these secret names:
- GCP_CLIENT_EMAIL
- GCP_PRIVATE_KEY
- GCP_PRIVATE_KEY_ID

Their values and validity are not inspectable through the settings read. The service-account identity, role grant and API enablement must be checked in Google Cloud if not already completed.

Intended Google setup:
- Project: project-90db7be4-619f-4ed7-89b
- Dedicated service account: parmar-ai-arena-staging
- Required IAM role: Vertex AI User (roles/aiplatform.user)
- API: Vertex AI API (aiplatform.googleapis.com)
- JSON field client_email maps to GCP_CLIENT_EMAIL.
- JSON field private_key maps to GCP_PRIVATE_KEY.
- JSON field private_key_id maps to GCP_PRIVATE_KEY_ID.

GCP_PRIVATE_KEY_ID is optional in the current code, but it is useful and already appears as a secret binding. The private key must be the full PKCS#8 PEM value including its BEGIN/END markers. src/auth/google.ts converts escaped newline sequences to actual newlines before importing the key with Web Crypto.

**Not verified:** the service account exists in the intended project, has Vertex AI User, Vertex AI API is enabled, billing is active, and the current secret values belong to that service account. A real Vertex generation request is the acceptance test.

If the service account or role has not been created, create/verify it in Google Cloud rather than making another project or reusing production credentials. Keep any downloaded JSON key private; never commit it.

### FreeModel key and account choice

Screenshots supplied by the user showed two active FreeModel keys:
- “Free Tier Key”, masked ending ea63.
- “Default API Key”, masked ending fab7.

Both screenshots showed the same visible permissions: inference, models:read, embeddings and 60 rpm. Actual key values are not recorded.

The usage screenshot showed 236K used, 764K remaining, 23.6% of the free allowance used and a $0.00 prepaid balance at the time of capture. It is a historical screenshot snapshot, not a live account reading.

The recommendation changed during the conversation: an earlier answer suggested the Free Tier Key; the latest recommendation was the **Default API Key** as the primary Arena key because the two dashboard labels do not prove that the Free Tier Key will inherit a future paid-plan entitlement. This is a conservative recommendation, not a verified provider guarantee. Keep both active; do not revoke either as part of setup.

The current Worker requires:
- FREEMODEL_API_KEY — Cloudflare Secret

A Cloudflare settings read on 2026-11-21 confirms this binding is present as `secret_text`. The user's browser also displayed the FreeModel model catalogue. This confirms model-catalogue access, not successful inference for every listed model. The key's actual value and whether it is the dashboard's Default API Key are not visible through the settings inspection. The user was last advised to use the Default API Key; this remains a recommendation unless the user confirms which key was copied.

Current code behavior:
- src/ai/freemodel.ts reads one credential from env.FREEMODEL_API_KEY.
- Default API base URL is https://freemodel.in/v1.
- Default primary model is claude-sonnet-5-5, also configured in staging.
- Model catalogue is read from the FreeModel API.
- src/admin/dashboard.ts presents Auto-Router and catalogue-discovered individual models.

**Important distinction:** the current Arena dropdown selects an AI model by model name/ID. It does not select among multiple FreeModel API keys or named accounts. There is one runtime FreeModel API key binding.

The user wants a future option to name and select API connections inside the Arena (for example, a main account and a secondary account). Record this as a future enhancement, not delivered functionality. Multiple named credentials must remain server-side; the browser should see only safe connection names/status, never key values.

The user also asked whether the same key automatically receives paid-plan entitlements after upgrading. The conversation did not conclusively verify that for the differently labelled keys. Do not promise it. After a future upgrade, verify actual usage limits/catalogue using the existing key and provider account. Replace/rotate the key only if the provider requires it. A subscription upgrade alone should not trigger a code change.

## 5. Arena behavior

### Left side — baseline
- Provider: Google Vertex AI / Gemini.
- Configured model: gemini-3.8-flash.
- Location: global.
- Thinking configuration: HIGH.
- Google Search grounding is enabled in staging for prompts meeting the existing grounding conditions.

### Right side — candidate
- Provider: FreeModel OpenAI-compatible API.
- Model catalogue is discovered at runtime.
- Configured primary candidate: claude-sonnet-5-5.
- UI supports Auto-Router or an individual available model.
- Availability, cooldown and rate limits depend on the provider.

### Prompt/answer parity
The Arena reuses the production Standard SSC prompt builder and shared AnswerPacket validation. Both sides receive the same production-built user prompt. The Arena uses a neutral profile (SSC not specified) and browser-session conversation turns; it does not load a real student's saved profile.

For current-fact prompts, Vertex may additionally invoke configured Google Search grounding. FreeModel does not have an equivalent search tool attached. This difference is shown in the Arena UI and must be considered when judging factual outputs.

### Persistence and evaluation
- An Arena comparison does not create a backend D1 history row.
- Run outputs return to the browser.
- Session turns remain browser-side and bounded.
- Votes are stored only in browser localStorage.
- Benchmark votes can be exported as JSON.
- Student Telegram traffic, saved student profiles, production quotas and production D1 are outside Arena runs.

## 6. Exact next steps

Continue in this order. Do not deploy production and do not change the production Worker.

### Step 1 — Review the seven user-run Auto-Router comparisons

The user's next chat will contain the seven result screenshots or an Arena benchmark JSON export. **Inspect the uploaded evidence before asking the user to perform more tests.**

For each of the seven questions:

1. Capture the exact user question.
2. Inspect the left Vertex AI/Gemini result and right FreeModel result independently.
3. Record success/failure status and safe error code, if shown.
4. Record the actual FreeModel model ID used by Auto-Router (`modelUsed`) and any failover information.
5. Inspect the raw AnswerPacket and determine whether required fields/quiz structures are valid.
6. Review factual correctness, completeness, SSC relevance, language and Telegram-style formatting.
7. Record latency, tokens and displayed estimated cost only when visible.
8. Assign PASS, REVIEW or FAIL with a short reason. Use UNVERIFIED where the screenshot/export does not show enough evidence.

Do not conclude that both providers passed merely because the catalogue loaded. Do not fabricate a benchmark artifact or infer missing outputs.

No result screenshots, exports or test-result artifacts have been uploaded to GitHub as of this handoff.

### Step 2 — Identify the remaining test coverage gaps

The 31-item test plan previously proposed is a future coverage plan, not a completed test record. The seven user-authored Auto-Router comparisons are the only reported initial exercise. After reviewing their evidence, choose only the necessary remaining tests. Likely gaps to consider include:
- SSC subject breadth and statement traps;
- genuine supplied-MCQ solving and independent multi-item quiz generation;
- generic MCQ topic clarification and the topic follow-up;
- multi-turn follow-up and New Session isolation;
- current-fact grounding;
- out-of-scope handling and assistant identity;
- pinned individual FreeModel models versus Auto-Router;
- cooldown/failover behavior if safely testable without deliberately exhausting provider limits;
- vote persistence, JSON export and mobile responsiveness.

Do not ask the user to repeat any of the seven completed runs unless the uploaded evidence is missing or unusable.

### Step 3 — Verify Google configuration only if evidence requires it

The three GCP secret names are present, but their values are not inspectable. Use the seven-run evidence to determine whether Vertex authentication or generation actually failed. If a run shows an authentication/permission error, verify in Google Cloud project `project-90db7be4-619f-4ed7-89b`:
- Vertex AI API is enabled.
- Billing is active.
- Service account `parmar-ai-arena-staging` exists.
- It has Vertex AI User (`roles/aiplatform.user`).
- The Cloudflare secret values correspond to this service account.

Do not create duplicate service accounts or private keys if the existing setup already works.

### Step 4 — Configuration/deployment changes only when justified

At the current checkpoint all six required secret names are present and the user can reach the dashboard and catalogue. Do not add secrets again or redeploy simply because a new chat starts. If evidence identifies a real configuration defect, change only the staging Worker. Apply updated secrets through the Cloudflare Dashboard Deploy action; use the manual staging-only GitHub Actions workflow for code/config changes. Never deploy production for Arena acceptance.

### Step 5 — Continue browser acceptance

Use the staging URL:
https://parmar-ai-arena-staging.thenewtongs.workers.dev/admin/login

Configured username: `arena-admin`. The user has already shown the signed-in dashboard in their browser. Revisit login only if needed.

After the initial seven-run evidence is reviewed, complete only the remaining tests selected from the coverage-gap review. Compare actual output quality and AnswerPacket validity, not just whether a request returned HTTP success.

### Step 6 — Record the acceptance evidence

Record test date/time, question, actual provider/model ID, success/error, safe AnswerPacket validation outcome, factual review, latency, token counts, displayed estimate and vote where shown. Never record passwords, private keys, API keys, cookies or authorization headers.

Do not mark the Arena fully accepted until both provider outputs and the required SSC/prompt behaviors are demonstrated. If a provider fails, preserve safe error codes and sanitized messages, correct the staging issue only, and rerun the smallest relevant test. Production remains untouched.


## 7. Deployment and operational safety

- Never deploy the staging Arena with the production Wrangler config.
- Use .github/workflows/arena-staging-deploy.yml only when code/config changes require a staging Worker deploy. It is manual-only and has an explicit confirmation input.
- Use the Cloudflare Dashboard Deploy action when applying Worker secrets/variables.
- Never commit provider keys or service-account JSON.
- Do not add production D1, Telegram Queue, Durable Object, BRVIN service or AI Search bindings.
- Do not change the production parmar-ai Worker or the student-facing Telegram path as part of Arena testing.
- Keep Arena credentials separate from production credentials.
- Displayed costs are estimates, not provider invoice truth.
- Do not assume a FreeModel plan upgrade changes key behavior without verifying the actual account.
- Do not claim full Arena acceptance until login, catalogue discovery and successful two-provider generation are demonstrated.

## 8. Relevant source files

| File | Purpose |
|---|---|
| wrangler.arena-staging.jsonc | Isolated Worker config and dedicated D1 |
| .github/workflows/arena-staging-deploy.yml | Path-filtered automatic Arena staging deploy plus confirmed manual fallback and login smoke test |
| src/index.ts | Staging route guard and protected Arena API endpoints |
| src/ai/arena.ts | Parallel provider execution, prompt parity and response formatting |
| src/ai/freemodel.ts | FreeModel auth, catalogue, routing and generation |
| src/auth/google.ts | Google service-account JWT/token authentication |
| src/admin/dashboard.ts | Arena UI, model selector, metrics and browser-side state |
| src/config/env.ts | Runtime environment binding types |
| test/arena-staging-route-guard.test.ts | Staging admin-only route regression test |

## 9. New-chat continuation

Use STANDARD_SSC_MODEL_ARENA_CONTINUATION_PROMPT.md as the copyable instruction for the next chat. PRs #409/#410/#412/#415/#416/#418 are merged; Engineer v2 and bounded staging Auto-Router telemetry are deployed in Arena Worker v18 at 100%; the E1 staging migration remains applied and ledger-verified; v18 admin login smoke passed. Continue with repeated representative same-condition Arena comparisons and authenticated stale-run/v2 Engineer report acceptance. No secret values were retrieved or exposed.


## 10. Current checkpoint — blind judge corrections and Arena Engineer next work (2026-11-21)

This section supersedes earlier “immediate next step” wording in this historical handoff. The next chat should continue with authenticated Arena Engineer acceptance; implementation and staging deployment are complete. The earlier seven-question Auto-Router evidence remains historical and is not a reason to postpone the approved feature unless a current acceptance gate requires it.

### Latest Arena implementation PRs

- **PR #404 — Blind judge:** merged commit 51a58cc9fcef81ff2f737570aba04e57c3e72c7b. Added the separate on-demand Gemini 3.8 Flash blind judge, randomized Candidate A/B order, existing weighted rubric and no automatic judging during generation.
- **PR #405 — Judge diagnostics:** merged commit 49c417a6589ea9bd2cef51c98458edc21cc8957b. Surfaced nested judge errors in the dashboard.
- **PR #406 — Timeout and staging deployment:** merged commit d688213d9b01778b0a194fd809b3642b51cb1b7e. Token acquisition now occurs outside the 60-second inference timer, auth/inference/total timings are separate, and the Arena staging workflow automatically deploys only when Arena-specific source/config/workflow paths change on main. Manual dispatch remains available with explicit confirmation.
- **PR #407 — Judge output budget:** merged commit f6b59c96f2fd7938277c81ca3be4319c679a1d0a. Increased judge maxOutputTokens from 2,500 to 8,192, retained Gemini 3.8 Flash and HIGH thinking, and constrained scorecard prose for a complete response.

### PR #407 verification and deployed staging state

- PR #407 CI: https://github.com/ashini-x/parmar-ai/actions/runs/44894288949 — success.
- Staging deployment: https://github.com/ashini-x/parmar-ai/actions/runs/44894387927 — success.
- Post-merge release validation: https://github.com/ashini-x/parmar-ai/actions/runs/44894387886 — success.
- Cloudflare Worker: parmar-ai-arena-staging.
- Version at this checkpoint: **14**, version ID c8154ec7-a1e3-4993-8ea2-636d85d6efbd, 100% traffic.
- Deployment smoke test verified the admin login page, not a complete authenticated model comparison or judge result.
- Production runtime classification passed; production deployment jobs were skipped. No production change was made.

### Blind judge technical state

- Model: Gemini 3.8 Flash.
- Thinking: HIGH.
- Inference timeout: 60,000 ms, started only after Google access-token acquisition.
- Timings: authenticationMs, inferenceMs and totalMs.
- Max output tokens: 8,192.
- Rubric weights remain accuracy 30%, relevance 20%, completeness 15%, SSC fit 15%, clarity 10%, format 10%.
- Candidate order remains randomized; model/provider labels and operational metrics remain excluded from the judge prompt.
- Actual authenticated post-PR #407 scorecard acceptance: **not yet confirmed in this handoff**. Do not describe the judge as fully proven until a real scorecard is observed.

### Historical E0 implementation fact: Arena was stateless before this branch

At the 2026-11-22 E0 baseline, POST /admin/api/arena/run and POST /admin/api/arena/judge were stateless. PR #409 now implements generated-run persistence and a runId-only judge that reloads canonical evidence from the dedicated staging D1. CI is green; merge and staging deployment are still pending.

The staging Worker does have a dedicated D1 binding named DB:
- Database: parmar-ai-arena-staging
- ID: 30df9bf6-e852-4f15-8fd7-43bd96cb1cdf

That binding does not mean Arena benchmark rows are persisted. The Engineer feature must add an explicitly isolated migration path and write only to this database. Do not mistake existing admin/other tables or a successful Worker deployment for Arena run persistence.

### Arena Engineer — v2 merged in main and deployed to staging Worker v17; authenticated report acceptance pending

Read **docs/STANDARD_SSC_MODEL_ARENA_ENGINEER_SPEC.md** as the canonical detailed product and technical specification.

The feature adds:
- Server-side persistence of benchmark inputs, both candidate outputs, safe telemetry and the final blind judge scorecard.
- Durable run IDs and saved-run history.
- A separate, on-demand Gemini agent named Arena Engineer.
- An **Engineer** button enabled only after a valid judge result is saved and Vertex beats FreeModel by weighted score, or when FreeModel fails and Vertex supplies usable judgeable evidence.
- A saved evidence-based engineering diagnosis across answer quality, speed, router/failover, model selection, reliability and architecture.
- A prioritized improvement roadmap with confidence, trade-offs, effort and acceptance tests.
- A detailed, copyable Coding-Agent Implementation Prompt.
- Persisted reports that can be reopened after reload/new session.

The Engineer is advisory and read-only. It does not inspect the complete GitHub repository by assumption, change code, create PRs, access production resources or deploy. The generated coding-agent prompt instructs the actual repository-aware coding agent to inspect AGENTS.md and current source before implementation.

### Required implementation sequence

1. **E0 — Revalidate:** latest main, PRs, CI, staging Worker version, D1 binding and secret binding names. Never retrieve secret values.
2. **E1 — Persistence:** create the Arena-only D1 migration path, save generated runs and add list/load/delete/history.
3. **E2 — Durable judge:** load canonical saved packets by run ID, preserve the blind judge exactly, persist the scorecard and gate Engineer on confirmed D1 writes.
4. **E3 — Engineer backend:** select a supported Gemini reasoning model after verification; add its own prompt, schema, limits, telemetry, safe error handling and persisted reports.
5. **E4 — UI:** Engineer/View Report states, progress/retry, history, report view and copy-prompt controls, responsive layout.
6. **E5 — Acceptance:** test win/loss/tie, generation and judge failures, save failures, duplicate calls, prompt injection, history, deletion and strict staging-only persistence.
7. **E6 — Close:** record implementation, CI, merge, staging deploy, live verification and authenticated acceptance separately.

### Documentation maintenance rule for this workstream

After every material implementation, design, schema, endpoint, prompt, test, PR, merge, deployment or acceptance update:
- Update this Engineer specification with decisions, status and a dated change-log entry.
- Update this staging handoff with verified current state and exact remaining work.
- Update the continuation prompt with the latest checkpoint and next task.
- Update docs/README.md when the entrypoint or status changes.
- Keep all three documents synchronized. Distinguish proposed, implemented, merged, deployed and authenticated behavior.

At the 2026-11-22 checkpoint, PRs #409/#410/#412 are merged; E1–E5 implementation/tests and Engineer progress/retry UX are in main and deployed to Worker version 16 at 100% traffic. Release validation, M14 compatibility, preview build, staging dry-runs, Worker deployments and login smoke passed. The E1 migration is applied and ledger-verified. Authenticated end-to-end feature acceptance remains pending because no owner-authenticated browser session was available in the assistant session.

### PR #409 implementation CI checkpoint — 2026-11-22

- Head: `1f111a7a90f701ca215312e5ec3a0e1eb33adad2`
- PR: https://github.com/ashini-x/parmar-ai/pull/409
- Release validation: https://github.com/ashini-x/parmar-ai/actions/runs/44941608109 — passed.
- M14 staging compatibility: https://github.com/ashini-x/parmar-ai/actions/runs/44941608045 — passed.
- Cloudflare Workers preview build: `7b79bb2c-d6ce-44cb-830d-a5c0d89835ad` — passed.
- Release checks: TypeScript, full Vitest, Node tests, private BRVIN dry-run, production Worker dry-run, Arena Core Worker dry-run and BRɅIN web Worker dry-run all passed.
- M14 checks: TypeScript, M14/M15 regression tests, versioned Vertex/Qdrant setting checks and M14 Worker dry-run passed.
- Production deployment jobs on PR validation were skipped. The release-validation allowlist explicitly covers every PR #409 path; merge must use the exact `[staging-only] ` squash subject prefix.
- GitHub compare confirms zero changed paths outside the allowlist.
- Latest Release validation `44941608109` passed the full test/build job; the M14 compatibility run `44941608045` passed; preview build `7b79bb2c-d6ce-44cb-830d-a5c0d89835ad` passed. The PR is ready for the staging-only squash merge. E6 remains open until the main-branch Arena staging workflow succeeds, live D1/Worker state is rechecked and authenticated feature acceptance is completed or explicitly documented as blocked by unavailable approved access.


### E1 migration recovery evidence — 2026-11-22

- Main commit: `b88dbff3d76e7007034a6c653d287d0bfd5227d1`.
- Main Arena deploy workflow: `44941931365`. Target guard and staging Worker dry-run succeeded. Wrangler D1 migration failed with code `7403` on `/d1/database/30df9bf6-e852-4f15-8fd7-43bd96cb1cdf/query`; deploy/login smoke steps were skipped.
- Direct post-failure read confirmed clean pre-migration state: 33 original tables, no `d1_migrations`, and no Arena tables.
- The exact SQL from `migrations/arena-staging/0001_arena_engineer.sql` was applied using the connected Cloudflare account to only the dedicated staging D1. Wrangler-compatible ledger schema was created and the applied filename was inserted.
- Post-apply verification confirmed `d1_migrations.name=0001_arena_engineer.sql`, `applied_at=2026-11-21 19:41:05` UTC, and tables `arena_runs`, `arena_engineer_reports`, `d1_migrations`.
- The GitHub Actions token value was not read. The D1 API error indicates that this token lacks access to the D1 query endpoint; grant D1 Read and D1 Write (D1 Edit) before future migrations are run from GitHub Actions.
- Recovery branch: `fix/arena-staging-preapplied-migration-recovery`. PR #410 adds a one-time commit-message recovery marker and an explicit manual-dispatch option to skip only a migration that has already been applied and independently ledger-verified. Normal migration behavior remains the default.


### PR #410 recovery deployment evidence — 2026-11-22

- PR #410 merged at main commit `72ffe1c50b2969d319fba8f3b873f9bf8c926dcb`.
- Squash subject: `[staging-only] [arena-migration-applied] Deploy Arena Engineer Worker after D1 schema verification`.
- Arena staging deployment run: https://github.com/ashini-x/parmar-ai/actions/runs/44942783069 — success.
- Exact staging target guard: passed.
- Staging Wrangler bundle dry-run: passed.
- Migration step: skipped only because the recovery marker was present and the exact E1 migration was already applied/ledger-verified.
- Arena Worker deployment: passed; Cloudflare version `15`, ID `660368c9-ad73-4261-a5b5-5a98283afbe6`, 100% traffic.
- Admin login smoke: passed; workflow observed HTTP 200 and expected page content.
- Live runtime config: `ENVIRONMENT=staging`, `APP_VERSION=arena-staging-1`, `ARENA_ENGINEER_MODEL=gemini-3.8-flash`, `ARENA_ENGINEER_TIMEOUT_MS=90000`, `ARENA_ENGINEER_MAX_OUTPUT_TOKENS=8192`, `GEMINI_LOCATION=global`, `GEMINI_MODEL=gemini-3.8-flash`; `DB` remains the dedicated D1.
- Live D1 read-back confirms `d1_migrations` row `0001_arena_engineer.sql` and tables `arena_runs`, `arena_engineer_reports`.
- No production Worker, production D1, Telegram/student path, Queue or Durable Object was deployed or changed.
- Full authenticated generation/judge/Engineer/report acceptance remains pending. Login smoke does not cover this.


## 16. Engineer click feedback correction — 2026-11-22

Owner reported that clicking **Engineer** did not make it clear whether the request had started or was still working. Source inspection confirmed that the handler set a busy flag and sent a synchronous request, but the Judge panel was redrawn with only a disabled control and the general status line was not sufficiently prominent.

PR #412 (`https://github.com/ashini-x/parmar-ai/pull/412`) adds:
- A visible in-panel progress card with spinner, accessible live status and explicit instruction to keep the current tab open until the saved report appears.
- A clear message that the Engineer call is running in the current page; it is not a detached background job.
- A refresh-saved-run path if the page is reopened while D1 still records the Engineer state as running.
- An inline failure reason and an enabled Retry Engineer action after an error.
- A regression test plus a precise staging-only path allowlist entry.

PR CI, merge, staging deployment and real authenticated browser acceptance are pending. The backend, Gemini prompt/model/timeout, persistence schema, admin authentication and production Telegram/student path are unchanged.

## 17. PR #412 progress/retry UX — merged and deployed (2026-11-22)

- PR: https://github.com/ashini-x/parmar-ai/pull/412
- Merge commit: `8c2ef4ba539f9633413e6baffe1454bb93cd355c`.
- Squash subject: `[staging-only] [arena-migration-applied] Show Arena Engineer progress and retry feedback`.
- PR validation: run `44954182684` passed TypeScript, test/build validation and Cloudflare preview build; production deployment jobs were skipped.
- Main Release validation: run `44955722706` passed TypeScript, full Vitest, Node tests and all Worker dry-runs. Production-scope classifier passed; production deploy steps were skipped.
- Arena staging deployment: run `44955722690` succeeded. The already-applied E1 migration was skipped only via the recovery marker; exact target guard, staging dry-run, deployment and login smoke passed.
- Live Worker: `parmar-ai-arena-staging`, version 16, ID `99c6e756-25f9-4a81-8799-3a59c218a52b`, 100% traffic.
- UI improvement: prominent in-panel working state, spinner, accessible live status, keep-tab-open/no-double-click guidance, refresh for a reopened running request, and inline failure/retry state.
- No backend/prompt/model/timeout/schema/auth changes. No production Telegram/student path or production resource changes.
- Authenticated UI and real model calls remain unverified because no owner-authenticated browser session is available in this assistant session.

## 17. PR #412 progress/retry UX — merged and deployed (2026-11-22)

- PR: https://github.com/ashini-x/parmar-ai/pull/412
- Merge commit: `8c2ef4ba539f9633413e6baffe1454bb93cd355c`.
- Squash subject: `[staging-only] [arena-migration-applied] Show Arena Engineer progress and retry feedback`.
- PR validation: run `44954182684` passed TypeScript, test/build validation and Cloudflare preview build; production deployment jobs were skipped.
- Main Release validation: run `44955722706` passed TypeScript, full Vitest, Node tests and all Worker dry-runs. Production-scope classifier passed; production deploy steps were skipped.
- Arena staging deployment: run `44955722690` succeeded. The already-applied E1 migration was skipped only via the recovery marker; exact target guard, staging dry-run, deployment and login smoke passed.
- Live Worker: `parmar-ai-arena-staging`, version 16, ID `99c6e756-25f9-4a81-8799-3a59c218a52b`, 100% traffic.
- UI improvement: prominent in-panel working state, spinner, accessible live status, keep-tab-open/no-double-click guidance, refresh for a reopened running request, and inline failure/retry state.
- No backend/prompt/model/timeout/schema/auth changes. No production Telegram/student path or production resource changes.
- Authenticated UI and real model calls remain unverified because no owner-authenticated browser session is available in this assistant session.

## 18. PR #415 — Engineer v2 output reliability and stale recovery (2026-11-22)

- PR #415 merged at `bc25eab53568763ad12e8fe6003ea82b4d775c38`.
- Release validation `44957681009` passed TypeScript, full Vitest, Node tests and all four Worker dry-runs; preview build `a47b4260-1a1f-4a33-b42c-21e11ece6b46` passed.
- The production runtime classifier passed; production deployment jobs were skipped.
- Engineer v2 asks Gemini for a concise structured diagnosis/roadmap and builds the complete coding-agent prompt on the server from the canonical saved D1 run plus validated diagnosis.
- v2 report schema/prompt versions; specific safe output failure codes; failed report latency/timing/token/cost-estimate telemetry; no raw Gemini response persistence.
- Eligible requests older than 15 minutes can be atomically reclaimed; abandoned report rows become `engineer_stale_recovered`. Active requests show refresh-only; stale requests show explicit retry.
- First main staging deployment run `44957815295` failed at the normal D1 migration with API code `7403`; target guard and Worker dry-run passed, deploy/login smoke skipped. E1 migration remains applied and ledger-verified.
- Live D1 metadata before v2 redeploy: five judged runs (two eligible Vertex wins, two ties ineligible, one availability-only FreeModel/Right win ineligible); two Engineer attempts (one old generic output-validation failure after about 56.7 seconds, one stale running row); no completed report.
- Next deployment must use the `[arena-migration-applied]` marker only for the exact E1 migration already ledger-verified. Do not use it for future migrations without separate apply and verification.


## 19. PR #416 — Engineer v2 recovery and live Worker v17 (2026-11-22)

- PR: https://github.com/ashini-x/parmar-ai/pull/416
- Main merge commit: `aecfb57007c77b6c08eae4bba38b3e92964a19e1`; squash subject `[staging-only] [arena-migration-applied] Record Engineer v2 and redeploy Arena staging`.
- PR Release validation: `44958173519` passed; production deploy jobs were skipped.
- Arena staging deployment: `44959792484` succeeded. Credentials and exact Worker/D1 target checks passed, staging bundle dry-run passed, normal Wrangler migration step was skipped, the explicit already-applied E1 recovery confirmation passed, Worker upload succeeded, and admin login HTTP smoke passed.
- Live Worker: version 17, ID `d76d6ceb-db9c-4b6e-92e3-b0aa8c794038`, deployment `8cd5af6f-98ab-4bf2-826e-ae0f05961e9f`, 100% traffic.
- Live vars: staging environment, app version `arena-staging-1`, Gemini Engineer model `gemini-3.8-flash`, timeout 90 seconds, max output 8,192. DB binding remains the dedicated Arena D1 ID `30df9bf6-e852-4f15-8fd7-43bd96cb1cdf`.
- Live D1 remains 36 tables and records `0001_arena_engineer.sql` in the migration ledger. Both Arena tables remain present.
- Current saved history: 5 runs and 2 v1 report attempts. The eligible blind run `34cd4b8d-648d-4990-93db-558023f123c9` (Vertex 99, FreeModel 88) still has a v1 report `21924655-79fc-4517-ac7d-78623ffcd20f` marked running from before the 15-minute recovery threshold. The v1 report on run `15b38702-753c-4a1d-bfc8-6e812625990d` remains failed. No v2 report has yet been verified.
- Next: open the eligible saved run in the authenticated staging UI and click **Retry stale Engineer request** once. Confirm the old v1 running report becomes `engineer_stale_recovered`, the new report completes, its coding-agent prompt reopens and copies correctly, then test deletion.
- No owner-authenticated browser is connected to this assistant session. Do not claim v2 report or full UI acceptance passed until the owner-authenticated flow supplies real persisted IDs and outcomes.


## 20. Staging Auto-Router budget and telemetry — pre-merge checkpoint (superseded by section 22)

A narrowly scoped routing/measurement improvement is being implemented on branch feat/arena-aut-router-budget-telemetry from main 00e2b2bfa97336bba3950345bb98ea766c7a2a3d.

- The Arena caller explicitly requests a 15,000 ms cumulative budget for staging Auto mode, beginning before model-catalogue lookup. Per-model attempts are capped at 8,000 ms and use the remaining budget when less time remains.
- The policy is ignored outside ENVIRONMENT=staging and for pinned-model requests. Production Telegram behavior and its 15,000 ms per-model timeout are unchanged.
- Candidate order, existing per-model cooldowns, shared production prompt text, AnswerPacket validation, blind judge and persisted schema are unchanged.
- Per-attempt telemetry will persist measured model ID/outcome/duration/timeout/safe error metadata. Vertex candidate telemetry records authentication and request/response processing timings; non-applicable router timing remains null.
- No production or D1 migration is needed. The Arena deploy workflow path filter adds only the two AI source files so their changes trigger the isolated Arena Worker rollout.
- The study-plan prompt/metadata diagnosis remains deferred: changing the shared student system instruction or sanitizer would alter production student-facing behavior, which is outside this staging-only task. The single benchmark does not justify a global prompt rewrite.
- CI, dry-runs, repeated benchmark batches and staging deploy have not yet run for this branch. Do not infer latency improvement from the configured cap.


## 21. PR #418 pre-merge checkpoint — bounded staging Auto-Router and Arena telemetry (2026-11-22; superseded by section 22)

- PR: https://github.com/ashini-x/parmar-ai/pull/418
- Branch: `feat/arena-aut-router-budget-telemetry`; head `5189a14b4084d98fc88111df9928e5a602224de3`; base main `00e2b2bfa97336bba3950345bb98ea766c7a2a3d`.
- Release validation run `44965637628` passed: `npm run check`, full `npm test`, `npm run test:node`, private BRVIN service dry-run, production Parmar AI dry-run, isolated Arena Worker dry-run and isolated website Worker dry-run. Production classifier passed and production deployment was excluded.
- M14 staging operator run `44965637634` passed typecheck, targeted M14/M15 test suite, Vertex/Qdrant settings verification and M14 Worker dry-run.
- PR remains staging-only and open at this checkpoint. No Arena Worker deployment occurred as part of PR validation; live staging remains Worker v17 until the merge-triggered staging workflow completes.
- The new cumulative budget is enforced only for the staging Arena Auto path. It begins before catalogue lookup, totals 15,000 ms, caps each attempt at 8,000 ms and uses only the remaining budget for further candidates. Production Auto and pinned requests retain the existing 15,000 ms model timeout.
- The prompt builder, system instruction, AnswerPacket contract, blind judge, rubric, randomization, tie rule and staging D1 schema are unchanged. The single benchmark does not justify general quality claims or global prompt changes.
- Repeated representative Arena comparisons and authenticated Engineer v2 acceptance remain separate open gates. Do not infer speedup or quality improvement from the configured cap or passing tests.


## 22. PR #418 merge and Arena staging Worker v18 (2026-11-22)

- PR #418 merged at `1269e3bcbc4c9b4ed422a110747900c3ddfbce71` with `[staging-only] [arena-migration-applied]` subject.
- PR validation `44965842953` and M14 compatibility `44965842963` passed. Main Release validation `44965979217` passed; production Worker and website deploy jobs were skipped.
- Arena staging deployment `44965979224` succeeded. Exact staging target guard, dry-run and already-applied E1 migration recovery confirmation passed; only the isolated Arena Worker deployed; admin login smoke passed.
- Live Worker v18 ID `9faabc81-f914-4294-aac1-9507c296199e`; deployment ID `c7898d86-470d-47f5-9d3a-afffec36e684`; 100% traffic.
- Live D1 remains `parmar-ai-arena-staging` / `30df9bf6-e852-4f15-8fd7-43bd96cb1cdf`, 36 tables, with `0001_arena_engineer.sql` as the existing only migration record. PR #418 created no migration and performed no D1 writes.
- The new 15-second aggregate Auto budget and 8-second per-attempt ceiling apply only to the staging Arena Auto path. Production and pinned routes retain the original per-model timeout. Prompt/AnswerPacket/judge contracts are unchanged.
- Remaining acceptance: representative repeated benchmark batches and authenticated Engineer v2 stale-run/report/copy/reopen/delete checks. Passing tests and the budget cap are not evidence of a measured latency or answer-quality improvement.
