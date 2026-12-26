---
name: software-factory
description: "Use when designing a software factory to name the tasks it runs and the services it integrates."
---

A **software factory** is a system of agents turning tickets, PRs, and schedules into merged, deployed code. Use these canonical terms exclusively when designing one; when the user uses an _Avoid_ word, name the canonical term.

## Domain vocabulary

### Tasks and runs

- **Task:** work defined once and run many times (`review`, `explore`, `implement`, `ratchet`) on a ticket, PR, or repo. _Avoid:_ job, workflow, action (CI files wire up a task; they are not the task).
- **Trigger:** the event starting a run (ticket/git change, orchestrator clock, or another run).
- **Run:** one black-box execution of a task on one runner. A run never waits for a human: it finishes, and later human changes trigger a new run. _Avoid:_ session.
- **Runner:** the disposable machine executing a run. Nothing on it survives; state lives only in the ticket tracker, git host, and orchestrator. _Avoid:_ server, host, box, compute, sandbox.

### Services

- **Ticket tracker:** where tickets live and humans schedule work, comment, and trigger runs. _Avoid:_ issue tracker, ticket manager, project board.
- **Ticket source:** external intake creating tickets (feedback button, monitor, error tracker, inbox). _Avoid:_ data source, trigger source, intake.
- **Git host:** where branches, PRs, and reviews live. _Avoid:_ code host, forge, repo.
- **Orchestrator:** receives triggers, starts runs on runners, and tracks run state. _Avoid:_ dispatcher, scheduler, control plane.
- **Observability platform (optional):** stores runner logs, traces, and status. A run never acts on it until written to the ticket tracker or git host. _Avoid:_ observability, logs, monitoring, dashboard.

## Designing a factory

Start from the user's concrete problem, not the machinery. Read [EXAMPLE-TASKS.md](EXAMPLE-TASKS.md) when mapping problems to tasks.

### Start slow (three brakes)

Every trigger is an accelerator; without brakes it is a slop cannon:

- **Automated checks:** deterministic gates (types, lint, tests) every run must pass.
- **Automated review:** a separate cold run reviewing the diff against standards and ticket.
- **Human review:** human approval before merge; findings feed back into deterministic checks and sharper automated review.

Add one throttled trigger at a time with human review on every PR; widen throttle only as brakes earn trust, and cap every loop of runs at a few tries before escalating to a human.

### Fill every slot

Buy off-the-shelf services; build the tasks. One product can fill multiple slots:

| Service | All on GitHub | Linear tickets | Own tracker |
| --- | --- | --- | --- |
| Ticket tracker | GitHub Issues | Linear | own app |
| Ticket source | feedback button | feedback button, monitor | feedback button, monitor |
| Git host | GitHub | GitHub | GitHub |
| Orchestrator | GitHub Actions | own server + database | own app |
| Runner | Actions runner | Actions, E2B, Daytona, VPS | own app, sandboxes |
| Observability platform | none (Actions pages suffice) | LLM tracing platform | own app |

Read the matching slot survey before choosing a product, then research current options: [TICKET-TRACKERS.md](TICKET-TRACKERS.md), [GIT-HOSTS.md](GIT-HOSTS.md), [RUNNERS.md](RUNNERS.md), [OBSERVABILITY-PLATFORMS.md](OBSERVABILITY-PLATFORMS.md).

### Completion criteria (question every task)

For each **task**, answer:
1. What triggers it?
2. What does it do, and which services does it read and write?
3. What does it trigger next?
4. Where does a human re-enter?
5. What stops two runs doing the same work?

For each **ticket source**, answer: what stops it filing the same ticket twice?

Design is done when every slot names a product (or deliberate `none` for observability) and every task and ticket source answers every question above.
