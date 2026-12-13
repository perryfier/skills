# Grilling: fork rules

Fork-owned rules for `grilling`. Loaded before each round from [SKILL.md](SKILL.md).

## Before each round

- **Inspect the environment** for facts that can answer the frontier's questions.
- **Recheck volatile facts** such as plan, login, quota, branch, PR, and running service immediately before a recommendation or action. Record the check time and source.
- **Recall history first:** before recommending on a decision that was inherited, deferred, or cancelled earlier, call the Skill tool with "recall" (where installed) and cite what you found; a recommendation made before that recall is a guess.
- **Read per-repo guardrails** (protected paths, required companions, merge gates, push rules) from the repo's agent instructions (`AGENTS.md`, `CLAUDE.md`, or equivalent) before recommending or acting.

Use host-specific examples below only when the corresponding tools exist. Without an explicit policy for unattended work, wait for the user before making a decision.

## Asking rounds (HITL: user present)

- **Check for a pending round first:** before asking a round, check whether an earlier round is still waiting for the user. In T3, `t3_thread_read` reports `pendingRequestCount`. If one is pending, point the user to it instead of asking again: a server restart or a model switch does not cancel a pending round, and its answers can arrive hours later.
- **Use the question tool:** ask every question with the host's question tool, putting the recommended option first. In orchestrator threads, use a durable question round where the host offers one (in T3, the question-round workflow).
- **Multi-pick vs single-pick:** when options are not mutually exclusive, let the user pick several (`multiSelect: true`) or offer the combination as its own option; keep single-pick for options that truly exclude each other.
- **Clarify ambiguous replies:** if a reply such as "do b" does not identify exactly one option, ask which one they mean before acting.

## When the user is away (AFK)

- **Reversible, repo-local choices:** proceed on the recommended default so work does not stall. Record the working assumption (in the spec, issue, or working notes) and queue the open question in a durable question round where the host offers one (in T3, the question-round workflow), so the user can review or override it later. This AFK default is the only exception to grilling's closing "do not act until the user confirms" rule, and it covers only reversible, repo-local steps.
- **Blockers (stop and queue):** never proceed on a default when the decision involves:
  - Irreversible or destructive steps
  - Merges, unless the repo's agent instructions or the user's standing instructions pre-authorize them
  - Public or upstream pushes
  - Cross-repo scope changes
  - Secrets, credentials, or authentication
  Stop, state the blocker clearly, and queue the decision for human approval.
- **HITL gates:** an acceptance criterion marked `[HITL]`, or a wayfinder HITL ticket that blocks the current one, is a gate that a human decides. An AFK run holds the gate for the human even when the decision looks reversible. It finishes the reversible work that does not depend on the gate, records its assumptions (in the spec, issue, or working notes), and queues the gate's question in a durable question round where the host offers one (in T3, the question-round workflow). The gated criterion stays open, and work that depends on it waits for the answer.
