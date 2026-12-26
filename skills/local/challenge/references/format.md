# Reply format

Layout, question-tool mapping, and worked examples for `challenge`. Write in the task's own language; omit lens names unless the user uses them.

## `--ambitious` layout

1. **Outcome:** one sentence restating the original outcome and scope in force.
2. **Options:** up to three, each grounded in a concrete signal with five fields (**Value**, **Cost**, **Risk**, **First check**, **When**).
3. **Counterpoint:** at least one skeptical line challenging an option or arguing for the original scope.
4. **Question:** one question via the host's question tool, recommended option first with `(Recommended)`, and **Keep the original scope** always offered. Without a question tool, print a numbered list and wait.

### Worked example (`--ambitious`)

> **Outcome:** users can export orders as CSV; scope is this endpoint and its tests.
>
> | Option | Value | Cost | Risk | First check | When |
> |---|---|---|---|---|---|
> | Stream the export | Large accounts (40k-row account in support log) stop timing out | ~half a day | Low; same output, new code path | Time current endpoint on a 50k-row fixture | Now |
> | Golden-file contract test | Spreadsheet users stop seeing silent column changes | ~1 hour | Low | Diff today's output against a saved sample | Now |
> | Scheduled exports | Finance stops manual weekly pulls (3 requests last month) | 2-3 days + job runner | Medium; standing automation | Ask finance if weekly email replaces requests | Later |
>
> **Counterpoint:** scheduled exports add a job to monitor and an email path to secure; three requests a month may not pay for that.

Question tool options: `Stream the export (Recommended)`, `Golden-file contract test`, `Scheduled exports`, `Keep the original scope`.

## `--skeptic` layout

1. **Steel-man:** one or two sentences stating the strongest version of the plan.
2. **Challenges (up to three, ranked by impact):** each names the verified evidence, **`Fails if:`** + kill criterion, and **Cheapest falsifying test**. (Or a 1-2 line **Zero-finding verdict** when the plan is sound.)
3. **Question:** one question via the host's question tool (recommended adjustment first with `(Recommended)`), with **Proceed as planned** always offered.

### Worked example (`--skeptic`)

> **Steel-man:** a custom PR-routing daemon would assign reviewers by file ownership and cut review latency across three repos.
>
> 1. **Null hypothesis (stock CODEOWNERS):** `CODEOWNERS` plus GitHub's native auto-assign already covers file-based routing in all three repos (verified in `.github/`). **Fails if:** routing actually needs dynamic load-balancing data GitHub cannot express. **Kill criterion:** fewer than 20% of PRs need dynamic routing. **Cheapest test:** sample the last 30 merged PRs in 15 minutes and count how many `CODEOWNERS` would have misrouted.
> 2. **Pre-mortem (silent webhook drift):** a self-hosted daemon with no on-call owner stalls silently when a token rotates, delaying every PR. **Fails if:** there is no dead-man alert and fallback to native assignment. **Cheapest test:** check who owns token rotation today before writing code.

Question tool options: `Sample 30 PRs against CODEOWNERS first (Recommended)`, `Add fallback and ownership before building`, `Proceed as planned`.
