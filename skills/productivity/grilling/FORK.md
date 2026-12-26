# Grilling: fork rules

Fork-owned rules for `grilling`, loaded before each round from [SKILL.md](SKILL.md).

## Before each round

- **Inspect the environment** for facts that settle frontier questions.
- **Recheck volatile facts** (plan, login, quota, branch, PR, running services) immediately before recommending or acting; record check time and source.
- **Recall history first:** before recommending on an inherited, deferred, or cancelled decision, call the Skill tool with `"catch-up"` (decision-recall mode, where installed) and cite what you found with sources and dates; recommending before recall is a guess.
- **Read per-repo guardrails** (protected paths, required companions, merge gates, push rules) from `AGENTS.md`, `CLAUDE.md`, or equivalent before recommending or acting.

Use host-specific tools only when present. Without an explicit unattended policy, wait for the user before deciding.

## Asking rounds (HITL: user present)

- **Check for a pending round first:** use the host's pending-question API where offered; if one is pending, point the user to it instead of re-asking (restarts and model switches do not cancel pending rounds).
- **Use the question tool:** recommended option first; in orchestrator threads, use a durable round where offered.
- **Multi-pick vs single-pick:** use `multiSelect: true` or offer a combined option when choices are not mutually exclusive; keep single-pick for mutually exclusive choices.
- **Clarify ambiguous replies:** if a reply (such as "do b") does not uniquely identify one option, ask before acting.

## When the user is away (AFK)

- **Reversible, repo-local choices:** proceed on the recommended default so work does not stall, record the assumption (spec, issue, or working notes), and queue the open question in a durable round where offered. This is the only exception to grilling's closing "do not act until the user confirms" rule.
- **Blockers (stop and queue):** never proceed on a default for irreversible/destructive steps, merges (unless pre-authorized by repo or standing instructions), public/upstream pushes, cross-repo scope changes, or secrets/credentials/auth. Stop, state the blocker, and queue for human approval.
- **HITL gates:** an acceptance criterion marked `[HITL]` or a blocking wayfinder HITL ticket waits for a human even if reversible. Finish independent reversible work, record assumptions, and queue the gate question in a durable round; keep the gated criterion open.
