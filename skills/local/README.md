# Local skills

- [challenge](./challenge/SKILL.md): Challenge a plan, spec, or outcome with `--ambitious` (up to three grounded bigger or deeper versions plus a counterpoint) or `--skeptic` (adversarial stress-test of assumptions, failure modes, and hidden complexity), then let the user pick.
- [t3-harness-setup](./t3-harness-setup/SKILL.md): Set up isolated provider profiles and inspect their usage, account separation, and local harness health.
- [council](./council/SKILL.md): Convene a bounded council of independent agents, across providers where the budget allows, on one material decision, and keep the dissent.
- [communicating](./communicating/SKILL.md): Choose a direction and form for reports, briefs, RCAs, responses, and analysis written for another person or agent, and how to pass context to an agent.
- [delivery-handoff](./delivery-handoff/SKILL.md): Hand delivery work between two environments with a pinned-head packet (decisions carry over, machine state is re-verified in the target), run a fast fail-fast check ladder, and review in independent batches whose verdicts are re-issued when the head moves.
- [t3-workflows](./t3-workflows/SKILL.md): Author, edit, run, and debug durable T3 Code workflows for multi-step automation and workflow run management.
- [catch-up](./catch-up/SKILL.md): Re-enter or clear old threads, triage unsettled threads across linked environments, and recall prior decisions with dated sources and deciders (saving only when authorized), under the host's authorization rules.
- [chief-of-staff](./chief-of-staff/SKILL.md): Coordinate delegated work with fresh subagents and capture its lessons in a dated wiki. Model invocation does not authorize dispatch or wiki writes; ask first when the user has not authorized them.
- [leaving-pr-comments](./leaving-pr-comments/SKILL.md): Format agent-authored GitHub PR and issue comments with accurate model attribution and secret checks (adapted from `t3dotgg/tstack`).
- [modernize](./modernize/SKILL.md): Evaluate intent and base-branch drift before rebasing or reworking an old PR, without pushing or closing unasked (adapted from `t3dotgg/tstack`).

## Name ownership against sibling repos

- `council` here is the decision council that weighs one material decision and keeps the dissent. The tstack skill with the same name is a code-review loop and is a different skill; never install both into one scope without renaming one.
- `t3dotgg/tstack` is never installed wholesale (exact collisions on `council` and `catch-up`, plus `full-send` autonomy conflicts). Only selectively vetted skills (`leaving-pr-comments`, `modernize`) are ported here under repo authorization guardrails.
- `chief-of-staff` is this fork's version. Upstream renamed its own to [`ea`](../in-progress/ea/SKILL.md), which is kept in git and excluded from default installs via `scripts/distribute/denylist.json`.
- `t3-workflows` is a pinned copy of the canonical skill in `pingdotgg/t3code`, tracked by `upstream.json` and checked by `npm run check-upstream-sync`. There is no second copy in this repo.

