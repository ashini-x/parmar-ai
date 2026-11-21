# New-chat continuation prompt — Standard SSC Model Arena / Arena Engineer

Continue implementation and staging acceptance in `ashini-x/parmar-ai`. PR #409 is merged, E1–E5 code is in main, and the exact E1 migration is applied and ledger-verified in the isolated Arena staging D1. The remaining work is to deploy the Arena Worker through the explicit pre-applied-migration recovery path, verify the live Worker, then complete authenticated feature acceptance.

## Required source reading

Read in full before further repository changes:
1. `AGENTS.md`
2. `docs/STANDARD_SSC_MODEL_ARENA_ENGINEER_SPEC.md`
3. `docs/STANDARD_SSC_MODEL_ARENA_STAGING_HANDOFF.md`
4. This continuation prompt.
5. `docs/README.md`

Recheck current main, PRs, CI/workflows, exact deployment state and live Cloudflare Worker/D1 before acting. Never retrieve, print or expose any Cloudflare secret value.

## Current verified checkpoint — 2026-11-22 IST

- PR #409 merged to main at `b88dbff3d76e7007034a6c653d287d0bfd5227d1`.
- Merge subject: `[staging-only] Implement persisted Standard SSC Model Arena Engineer`.
- PR #409 pre-merge Release validation `44941608109` passed; M14 compatibility `44941608045` passed; Cloudflare preview build `7b79bb2c-d6ce-44cb-830d-a5c0d89835ad` passed.
- Main push Release run `44941931289`, M14 run `44941931397`, Arena staging deploy run `44941931365`. Recheck their final status.
- Release production-scope classifier passed; production Worker deploy jobs were skipped.
- Arena deploy run `44941931365`: target guard passed, Arena Wrangler dry-run passed, D1 migration step failed with Cloudflare API `7403` (“account is not valid or is not authorized to access this service”). Worker deploy and login smoke were skipped.
- Dedicated staging D1: `parmar-ai-arena-staging`, ID `30df9bf6-e852-4f15-8fd7-43bd96cb1cdf`, APAC.
- The failed migration had not partially applied. Direct D1 query showed 33 original tables and no migration ledger or Arena tables.
- I applied the exact merged SQL migration directly through the connected Cloudflare account to that one dedicated D1. Post-write verification confirmed:
  - `d1_migrations` row `0001_arena_engineer.sql`, `applied_at=2026-11-21 19:41:05` UTC.
  - Tables `arena_runs` and `arena_engineer_reports`.
  - No benchmark rows were created; no other D1 was touched.
- The Arena Worker has not been deployed yet. Its latest live version remains 14 at 100% traffic.
- The GitHub Actions Cloudflare token is present but the D1 query endpoint returned code 7403. No token or secret value was read. Future normal GitHub Actions migrations require D1 Read and D1 Write (D1 Edit) on that token.
- Recovery branch `fix/arena-staging-preapplied-migration-recovery` is prepared. PR #410 will introduce a one-time `[arena-migration-applied]` commit marker and manual-dispatch option `migration_action=skip-already-applied`. Both skip only the already-applied migration step. Normal pushes and manual dispatches default to applying migrations.

## E1–E5 implementation already merged in PR #409

- Staging-only D1 migration and Wrangler migration directory.
- Durable run records saved before exposing run IDs; bounded data and 90-day retention.
- Judge accepts only the saved run ID, reads canonical D1 evidence and preserves blind A/B, rubric, model and tie policy.
- Server-derived Engineer eligibility; no browser-supplied score or evidence is trusted.
- Separate on-demand Gemini Engineer, structured report validation, prompt-injection boundary and saved diagnosis/coding-agent prompt.
- History/detail/delete APIs, responsive UI, report reopening and copyable complete prompt.
- Tests cover persistence/eligibility failure paths, fake browser evidence, auth/CSRF and production/staging boundaries.
- Engineer is advisory-only; it never edits code, creates PRs or deploys.

## Production safety — still mandatory

The staging-only release scope prefix is required for any recovery merge. PR #409 demonstrated the classifier works: it passed, and production deployment jobs were skipped.

The next recovery PR must squash-merge with an exact commit subject beginning:
`[staging-only] [arena-migration-applied] `

The `[arena-migration-applied]` marker is an explicit assertion that the exact staging D1 migration has already been applied and its ledger row independently checked. The recovery deployment workflow must skip only the Wrangler migration step for that marked push, still validate the exact Worker/D1 target, still dry-run the staging config, and then deploy only `parmar-ai-arena-staging`. Ordinary pushes and manual dispatch default to normal migrations. Do not use the marker for any other migration or database.

## Next execution — continue autonomously

1. Recheck PR #410 branch/CI status. It should contain only the Arena deploy workflow recovery condition and synchronized docs.
2. Create/maintain PR #410 and wait for Release validation, M14 compatibility, and Cloudflare preview build to pass.
3. Squash-merge PR #410 with commit subject beginning exactly `[staging-only] [arena-migration-applied] `; verify no changed path falls outside the staging-only release allowlist.
4. Confirm main-branch Arena deployment workflow:
   - exact staging Worker and D1 target guard passes;
   - Arena Worker config dry-run passes;
   - migration step is skipped only because the explicit marker was present and the D1 ledger was already independently verified;
   - staging Worker deploy succeeds;
   - admin login page smoke returns HTTP 200.
5. Re-read Cloudflare Worker version/traffic/settings and D1 schema/ledger. Confirm `arena_runs` and `arena_engineer_reports` remain on the dedicated D1, migration row remains present, and only the Arena Worker version advanced.
6. Check the main Release validation result. Production-scope classifier must be successful with production deploy jobs skipped.
7. Do not call the workflow “fully accepted” based only on login smoke. Complete authenticated generation → persisted judge → eligibility → Engineer → saved report → reopen/copy → delete only via an approved authenticated session. Do not read runtime secret values or weaken admin auth. If the available tools cannot securely use an owner-authenticated browser session, record precisely that gate as pending.
8. Update the spec, handoff, continuation prompt and README with the exact PR #410 result, merge SHA, workflow IDs, deployed Worker version, D1 schema and remaining owner acceptance.

## Acceptance reporting

Keep these separate:
- PR #409 CI/merge.
- E1 D1 migration applied and ledger verified.
- PR #410 recovery CI/merge.
- Main Arena workflow migration skip due explicit marker.
- Staging Worker deploy and login smoke.
- Live Cloudflare Worker/D1 verification.
- Authenticated real generation/judge/Engineer/report acceptance.

The owner authorized autonomous implementation, tests, PR creation, merge and staging-only deployment. Do not ask the owner to run routine GitHub workflows or make any production changes.
