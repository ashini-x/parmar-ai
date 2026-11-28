# Arena recovery

Arena deployment recovery: a main-only preflight dispatch verifies the environment credential against the dedicated database identity and a zero-row write. It cannot migrate or deploy. Rerun the failed deployment only after this check passes; require the original exact target guard and independently verify paused state.

- [ ] Verify preflight and retry run 46120209066. No scheduler activation.
