# Lenses

Lenses and guardrails for `challenge`. Use only the lenses that fit; an empty lens contributes nothing.

## `--ambitious` lenses

### Altitude: the goal behind the goal
- What should be true after this ships, and what decision or next step does it feed?
- Would a standing version beat a one-off, and what plumbing (data, repro, verifier) would it need?
- Who else consumes the outcome, and what makes it immediately useful to them?
- **Test:** the higher outcome is still the user's outcome; frame any unstated goal as a question, not a premise.

### Depth: the same task done the way the best would do it
- **Instruments:** name real tools (profiler, property test, load test, schema diff, statistical check), not markdown tables.
- **Raw material:** start from the rawest allowed source (logs, traces, real data), not a digest.
- **Hard target:** propose a specific measurable bar with room for an honest "not reached".
- **Outside check:** fix a judge other than the agent (tests, frozen baseline, scorer, second tool, person) before starting.
- **Test:** adding volume without a better method, target, or check is bigger, not deeper. Drop it.

### Range: concrete moves from other fields
- Rephrase the deliverable as a verb ("move live data with zero lost writes and a tested rollback") and borrow a concrete move from the field best at it (SRE error budget, auditor reconciliation, red-team abuse cases, held-out split).
- **Test:** delete the field's name; if no new check, number, or artifact remains, it was role play. Drop it.

### Stack sweep & skeptic prompts
Sweep users/UX, API/contracts, data/migrations, CI/tests, deploy/rollback, observability, security/access, cost/quota, and docs/handoff. Run each surviving option past: **What not** (what gets worse), **Why not** (real vs projected gain), **When** (now vs later), **How** (weekly maintenance), and **Reversibility**.

## `--skeptic` lenses

### Verification gate (anti-false-positive)
- Inspect the actual file, config, commit, or live output before claiming a gap or defect.
- Respect settled decisions unless genuinely new evidence overturns them.
- If no verified, material risk survives, emit a zero-finding verdict instead of padding.

### Load-bearing assumptions & kill criteria
- Identify the 1-3 premises that, if false, invalidate the entire plan.
- Pair each with **`Fails if:`** (the observable condition that breaks it), **kill criteria** (when to stop or revert), and the **cheapest falsifying test** (measurable in minutes or hours, not weeks).

### Pre-mortem (Klein)
- Assume the project shipped and failed badly six months later. Trace the most plausible concrete failure chain (operational, coupling, migration, quota, ownership, or rollback failure) back to a decision being made today.

### Null hypothesis & Bitter Lesson (Sutton)
- **Null hypothesis:** what happens if we ship nothing, keep the existing tool, or solve 80% with a 10-line config or stock CI check?
- **Bitter Lesson:** is this plan encoding brittle hand-crafted machinery, custom routers, or wrapper layers that simpler general-purpose tools or model improvements will obsolete? If so, name what can be deleted or deferred.
