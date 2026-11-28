# Release Process

**Production line: 2.8.0**

Parmar AI releases are controlled changes, not ad-hoc source uploads.

## 1. Change definition

Start with a defined change set and a clear acceptance condition.

Do not mix unrelated feature work into reliability or security releases.

## 2. Engineering review

Review:

- affected source files
- data-model impact
- authentication/authorization impact
- provider/API impact
- migration requirements
- backward compatibility
- rollback plan

## 3. Automated validation

Run the repository's configured type-check, test, and format checks.

For production changes, the exact artifact intended for deployment must be the artifact validated.

## 4. Documentation review

Update the affected:

- changelog
- release notes
- project status
- security/privacy documentation
- operations/test documentation

## 5. Deployment

Deploy the exact verified artifact and record the provider-side deployment/version identifier.

## 6. Live release acceptance

Run `node scripts/production-release-acceptance.mjs` after deployment and before declaring the release accepted. The script is read-only and requires `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.

It must confirm:
- the newest `parmar-ai` deployment has exactly one version at 100% traffic;
- the newest `brvin-service` deployment has exactly one version at 100% traffic;
- the public root endpoint identifies the परमार्थAI Worker;
- `/health` is healthy, its BRVIN binding is connected, Fatman retrieval is ready, and at least one authorised source exists.

The script writes `dist/production-release-manifest.json` and appends a GitHub Actions summary. The manifest contains deployment/version IDs, source revision, workflow run, endpoint checks, and timestamp; it must not contain secrets or student data. A manual `workflow_dispatch` run performs the same read-only check without deploying.

## 7. Smoke test

At minimum, validate:

- Worker health
- Telegram webhook behavior
- one factual question
- one follow-up
- admin login
- affected administrative action
- relevant state/analytics changes

## 8. Rollback

Rollback to a previously verified Cloudflare version.

Do not reconstruct a rollback manually from memory or from an edited working directory.

## 9. Post-release review

Confirm:

- production behavior matches the release;
- critical logs are clean;
- analytics are updating;
- no secret material entered the repository;
- documentation describes the released state.

## 10. Emergency changes

Security and outage fixes may prioritize stabilization first, but they still require a formal change record and documentation review before the next normal release.

## Release isolation and cycle recovery — 2026-11-28 (local only)

The 15-minute deadline is now an inspection threshold, not eviction. `4c71995` retains a slot through running, queued, waiting, paused, rollback and unknown states, including a status outage. Recovery requires a terminal status from the exact Workflow instance and an update conditional on the same active cycle ID. Never restart a retired Workflow ID. The dispatcher and funded inference steps are not yet connected.

`d07cf2c` integrates the separately prepared, base-revision release classifier. Install the policy-only local branch `sie/release-policy-bootstrap` (`49398cea8c0f986c1c6507b13d7eb216642ad966`) separately before integrating implementation. Unknown/mixed ownership fails closed. Shared production sources are not staging exemptions. The bootstrap-to-implementation tree diff classified as `arena`; this is a local result, not a GitHub deployment decision. After bootstrap lands, merge the accepted main revision into the implementation branch without dropping work and validate the real PR range.

Checks: TypeScript passed, Worker tests 589/589, Node suite 67/67, release scope tests 19/19, staging dry-run passed. No push, CI, infrastructure provisioning, live migration, deployment, inference or spend. S1 remains incomplete. PR #422 remains independent.

Read-only GitHub evidence: main reported `protected:false`; production environment reported `protection_rules:[]` and `deployment_branch_policy:null`. Cloudflare trigger list returned 401. Do not publish until owner confirms branch isolation. Before merge ensure production Git integration cannot deploy main outside Actions, and verify main protection, environment approvals and credential isolation (see Operations Runbook).

## Current publication checkpoint (supersedes earlier prerequisites)

Branch previews are authorized; new rulesets or Environment approvals are not prerequisites for staging. Bootstrap `a4a6de35147f860eafab68751542365923373b94` preserves the existing main-push release path and secret names. Scope, main ref, event type and SHA must match. The dedicated Arena D1 migration is no longer skippable by commit message. All 21 local release-policy tests passed. GitHub rejected both authenticated push attempts with HTTP 403. No bootstrap PR, CI, deployment, model calls or spend. Restore session write access for contents, workflow updates and PR creation in this repository, then publish the policy-only branch first. Verify persistent Arena behavior separately after the implementation merge.
## Arena and production release scope

Branch previews are allowed and are not staging acceptance. Actions selects a target from the full change range using base-revision ownership. Main pushes with the reviewed Arena target deploy only the dedicated Arena configuration; shared runtime modules remain production-owned. Unknown paths need separate registration. Policy-only installation deploys nothing through Actions. A separate Git-connected Cloudflare main build is not governed by Actions.

## Arena foundation release — main-targeted CI

PR #423 (release policy) and #422 (canonical baseline) merged in order. The owner verified that the production main build uses `wrangler versions upload` (inactive artifact, not a live deployment); it is not a release blocker. Do not exercise production Version URLs. PR #424 now targets main; its Arena-only migrations leave the scheduler paused with no budget. Verify the dedicated deploy workflow and ledger after merge. No qualification or inference claimed.
