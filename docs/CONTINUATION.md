# Release policy bootstrap

Installed in this branch only: base-owned release classification; main push routes Arena-only changes to persistent staging, never production. Unknown and mixed changes fail closed. Normal production paths retain their existing credentials. No deployment on a PR.

- [ ] Validate policy-only PR and confirm no deployment from the bootstrap. Then integrate SIE separately.
