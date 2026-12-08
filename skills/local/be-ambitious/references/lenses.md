# Lenses

Questions for step 2 of `be-ambitious`, and the tests that separate real ambition from a bigger pile of work. Use the lenses that fit; an empty lens contributes nothing.

## Altitude: the goal behind the goal

- What should be true after this is done, and what decision or next step does it feed?
- Would a standing version beat a one-off? (Keep the app crash-free, rather than fix this crash.) List the plumbing a standing version needs: data access, a way to reproduce, a way to verify.
- Who else consumes the outcome (a teammate, a later session, a dashboard), and what would make it useful to them without extra work?

Test: the higher outcome is still the user's outcome. A goal the user never stated is a guess; frame it as a question in the option, not a premise.

## Depth: the same task, done the way the best would do it

- **Instruments**: name the field's real tools (a profiler, a property test, a load test, a schema migration tool, a statistical test), not a markdown table or "best practices".
- **Raw material**: start from the rawest material the project's rules allow (logs, traces, the actual data), not a digest of it.
- **Hard target**: propose a specific number that would impress an expert (p99 under 200 ms, zero flaky tests over 100 runs), with room for an honest "not reached".
- **Outside check**: a judge other than the agent: tests, a frozen baseline, a scorer, a second tool, a person. Fix it before the work starts.
- **Challenge the premise**: can the belief the task rests on be reproduced from raw data?

Test: an option that only adds volume (more files, more features, more pages) without a better method, target or check is bigger, not deeper. Drop it.

## Range: methods from other fields

- Describe the deliverable by what it must achieve, as a verb phrase, not by its form ("a migration" becomes "move live data with zero lost writes and a tested way back"). Then ask which field is best at that verb: SRE, finance, security, logistics, research, design.
- Borrow that field's concrete move: an SRE's error budget, an auditor's reconciliation, a red team's abuse cases, a researcher's held-out split.

Test: delete the field's name from the option. If no new check, number or artifact is left, it was role play. Drop it.

## Stack sweep

Think the way a full-stack platform engineer would, across every layer the outcome touches: users and UX, API and contracts, data and migrations, CI and tests, deploy and rollback, observability, security and access, cost and quota, docs and handoff to the next session. A gap in one layer is often the cheapest real improvement.

## Skeptic prompts

For the counterpoint in step 4, run each surviving option past:

- **What not**: what does this make worse, slower or harder to change?
- **Why not**: is the gain real or projected? What evidence would show it is not worth it?
- **When**: is now the cheapest time, or does it fit better after the current deliverable ships?
- **How**: who maintains it, and what does it cost every week after launch?
- **Reversibility**: if the first check fails, how much is lost?

An option that survives these keeps its place. An option that does not is dropped, or becomes the counterpoint itself.
