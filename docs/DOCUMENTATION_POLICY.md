# Documentation Policy

**Owner:** Parmar AI project maintainer  
**Status:** Controlled project documentation  
**Production line:** 2.8.x

## Purpose

Documentation is a production control surface. It should make deployed behavior understandable without publishing secrets, private user data, confidential vendor information, or false claims about unreleased features.

## Required review

Review documentation whenever a change affects:

- authentication or authorization
- Owner/Admin roles
- Telegram lifecycle
- Queue, Durable Object, or retry behavior
- D1 schema or retention
- AI provider behavior
- quotas or access controls
- privacy or deletion
- administrator workflows
- production configuration
- incident response
- release or rollback procedures

## Source of truth

Code is authoritative for implemented behavior.

Documentation must describe the code accurately and must not be used to claim behavior that is absent from the deployed release.

## Version discipline

Where applicable, keep the following aligned:

- package.json
- wrangler.jsonc
- CHANGELOG.md
- RELEASE_NOTES.md
- PROJECT_STATUS.md
- affected operations/security/privacy documents

## Sensitive information

Never publish:

- secrets
- production exports
- raw private logs
- real student conversations
- private incident evidence
- credentials
- confidential vendor information

## Review standard

Before release, confirm that documentation:

1. matches actual behavior;
2. marks unsupported features clearly;
3. uses placeholders in examples;
4. does not expose sensitive information;
5. preserves relevant version history;
6. distinguishes estimates from provider billing truth.

## Controlled publication

Public repository visibility is not permission to republish the documentation elsewhere. Repository licensing governs permitted use.


## SIE Autopilot documentation lifecycle

For every SIE implementation, experiment-runner, qualification, registry or runtime-routing change, update documentation in the same pull request:

- Keep docs/SSC_INTELLIGENCE_ENGINE_AUTOPILOT_SPEC.md current with implementation state, decisions, acceptance gates, evidence and a dated change log.
- Refresh docs/SSC_INTELLIGENCE_ENGINE_CONTINUATION_PROMPT.md with the exact next-session entry point, latest branch/PR/commit, completed work, CI/test/staging evidence, unresolved blockers and next task.
- Update docs/README.md when canonical links or status change.
- Update affected AI pipeline, Telegram architecture, test, operations, security and Arena documents whenever their source-of-truth behavior changes.
- Mark every item as proposed, implemented, tested, deployed or owner-accepted. Never infer deployment or acceptance from a passing build.
- Keep provider secrets, private student data and unredacted benchmark payloads out of documentation, commits and workflow logs.
- A behavior-changing SIE PR is not ready to merge while its specification and continuation prompt are stale.


## SIE dual-handoff and checkpoint-link rule

The SIE workstream maintains three synchronized documents: the canonical Autopilot specification, the Cline implementation handoff, and the ChatGPT discussion continuation prompt. After every SIE milestone, commit/PR checkpoint, CI/test result, staging deployment, benchmark/qualification event, registry promotion/demotion/rollback, production deployment/cutover or incident, update all three in the same PR/change and update the documentation index.

Every Cline checkpoint/final response must include current direct GitHub links to both handoff prompts and the active PR. Links must point to the current branch files, not an outdated local revision. The ChatGPT prompt must accurately reflect the latest Cline-reported state while distinguishing owner-reported claims from independently verified evidence.
