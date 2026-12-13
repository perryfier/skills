# Context window

How context reaches another agent's **context window**: how it is passed, how a **brief** is built, what the window already holds, and how to keep it bounded. Both a person briefing an agent and an agent briefing an agent use this file; [h2a](h2a.md) and [a2a](a2a.md) keep only tone and examples.

Managing your own session (continue, `/clear`, `/compact`, `/handoff`, subagent) is the `ask-matt` skill's `PHASE-BOUNDARIES.md`. This file covers only what crosses from one agent's window to another's.

## Passed

A brief lives inline in the message by default, and the thread history is the record. For tracked work the brief is an issue in the issue tracker and the message carries its link. Write a file only for a portable handoff to a new harness, directory or colleague (the `handoff` skill).

### Send modes

`t3_thread_send` takes one mode, plus an optional `freshContext`:

| Mode             | What it does                                                                                            | Use it when                                                                                                   |
| ---------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| **steer**        | Delivers into the target's running turn. Fails with `thread_not_sendable` when no turn is running.      | The target is acting wrongly right now, or is blocked on your answer. Also when the message supersedes earlier queued ones, so it lands first. |
| **queue**        | Starts a new turn after any running turn ends.                                                          | New work, scope additions, FYI facts.                                                                         |
| **auto**         | The default. Steers a running turn; starts a new turn on an idle thread.                                | Urgent, and you do not know whether the target is running. It never fails for lack of a running turn.        |
| **restart**      | Stops the running turn and runs this message in its place. Fails like steer when no turn is running.    | The target's plan is obsolete.                                                                                |
| **freshContext** | Starts a new provider session without the thread's earlier context, like `/clear`. Never steers: a steer or restart becomes a queue. | A continuation handoff in the same thread, or independent work that must not inherit the thread's context. |

Facts (`skills/local/t3-harness-setup/scripts/t3-facts.json`, `probe: agent`): `t3.mcp.threadSend.modes` (verified on T3 `0.1.16-nightly.20261208.5941`, 2026-12-09), `t3.mcp.threadSend.freshContext` (verified on T3 `0.1.16-nightly.20261208.5941`, 2026-12-09), `t3.mcp.threadSend.notSendableError` (verified on T3 `0.1.16-nightly.20261208.5941`, 2026-12-08).

### State-aware sending

Read the target before choosing a mode: whether a turn is running or the thread is idle, its pending questions, its queued items and where its current work has reached. `t3_thread_read` reports the status and `pendingRequestCount`; `t3_pending_request list` and `t3_queue list` name what is waiting.

This pointer-and-queue regime governs agent-to-agent sends. A user steering an agent always steers.

- **Busy on its current work:** steer a pointer of 10 lines or fewer, saying when to apply it, such as "apply at your next checkpoint", and queue the substance. New work and FYIs queue.
- **Independent and not time-sensitive:** queue.
- **Idle:** start a new turn.
- **Plan obsolete:** restart, but only once the progress so far is saved. If it is not, steer the save first.

On a long generation, a busy agent that receives a steer finishes its current coherent answer first, then adds a brief addendum for the steer. It restarts only when the plan is obsolete and the progress so far is checkpointed; until then it applies the steer at the next checkpoint.

### Stale pending questions

A pending question blocks the target, so settle it before sending new work. Answer with `t3_pending_request respond`, using a decision the user already made and cited with its date, or the words `superseded by <link>` when later work replaced the question. Never invent an answer the user has not given. When neither applies, escalate it under needs-you and leave it open.

### Stale queues

`t3_queue list` shows what has waited behind earlier turns. Cancel or edit the items that later work superseded, and `promote_to_steer` the ones that are now urgent, passing the active run as `targetRunId`. Groom only the items this sender or the orchestrator sent; another sender's queue is theirs to clear. For an always-busy target, the sender keeps its own queued items groomed as later work lands and expires stale ones visibly, with a `superseded by <link>` note where the target can see it, rather than leaving them to run out of context.

Fact (`skills/local/t3-harness-setup/scripts/t3-facts.json`, `probe: agent`): `t3.mcp.threadStateTools` (verified on T3 `0.1.16-nightly.20261208.5941`, 2026-12-09).

### Other channels

- **Issue link:** tracked work. The issue holds the brief; the message is one line with the link.
- **Portable handoff file:** a new harness, directory or colleague. Use the `handoff` skill.
- **Delegated agent:** where the host offers T3-native `delegate_task`, use it to start the brief; otherwise use the host's native subagent. Start it with a fresh context window, not a fork of this one. The brief is everything the target sees, so it carries every field under Built.

### Silent delegates

A delegated worker stays silent while its work runs and makes one final return to its parent when done. The parent relays that result to the user once, as a digest. Silence governs the return to the parent: when the user enters the worker's thread directly, the worker converses normally there.

Batch FYIs together and keep each to one line, grouped into a single queued item or a single relayed line, rather than sending each as its own message.

### Standing crew posture

When the user says to "loop in" a named model (and optional effort) for the work in a thread, read it as a standing posture for the rest of the thread, not a one-off review or pre-grill. Act as crew manager:

- **Consult on every major step:** bring the named model in as helper, guide, and reviewer on every major decision and piece of work, not only at the final review gate.
- **Reuse live delegates first:** before starting a new delegate, check `t3_thread_list` (with `includeSubagents`) for an active delegate of that model belonging to the current thread (`parentThreadId` matching `currentThreadId`), read its state with `t3_thread_read`, and steer or send it the next question or task. Every new code review or re-check still gets a fresh `delegate_task` per global rules. When opening a new delegate through the T3 delegation layer at the named effort, check `~/.agents/bin/route` first.

### Starting a skill in another agent

When an existing skill already holds the process the target should follow, start that skill in the target's thread instead of restating its steps in prose. The skill body loads into the target's window; your brief carries only the delta. This also reaches user-invoked skills (`disable-model-invocation: true`): that flag exists to save context load (`writing-for-agents` skill, `SKILL-MECHANICS.md`), not to limit who may run the skill (decided 2026-12-08, issue #50 in the issue tracker).

Put `/name args` on the first line of the message and the brief on the lines after it. To keep momentum, an agent may queue `/name` to its own thread so the next turn starts with that skill.

| Harness | Syntax                          | Status                                                                                                                                                                                                                                                                                                 |
| ------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Claude  | `/name` starts the message      | Verified on T3 `0.1.16-nightly.20261208.5941` (2026-12-08, issue #50 in the issue tracker, fact `t3.adapter.claude.skillExpansion`, `probe: agent`): `t3_thread_send` to another thread and a self-queued send both expanded the skill. `delegate_task` failed, because T3 prefixes the task text and `/name` no longer starts the last text block. |
| Codex   | `$name` mention in the message  | Unverified as of 2026-12-08: no Codex test has run yet.                                                                                                                                                                                                                                                |

The stored message keeps only the slash line; the skill body appears in the target's window but not in the thread history. Check that the skill ran by its output, not by the transcript.

## Built

A brief carries everything a fresh window needs:

- **Goal:** the observable outcome wanted.
- **Decisions:** the user's decisions with dates, written `decided <date>, pending <owner>` until they ship, and the approaches already ruled out.
- **Scope and side-effect limits:** what is in and out, and what the target may change, push, send or close.
- **Evidence:** links, file and line, log rows, each with its date and source. Give evidence and let the target diagnose; label every inference.
- **Output shape:** what the reply contains and in what form.
- **Stop condition:** when the target is done, and when it must stop and ask.

The `council` skill's [member brief](../../council/references/member-brief.md) is a worked example.

### Matching the brief to the model

Phrase the target behaviour positively: say what the agent does, such as "when `--json` is given, print the paths as a JSON array", and keep a prohibition only as a hard guardrail with its positive target beside it. The Negation failure mode in [writing-for-agents](../../../productivity/writing-for-agents/SKILL.md) explains why: a prohibition brings the forbidden behaviour into context. Size the rest of the brief to the receiving model's capability:

- **Strong model:** intent, pointers (the files, conventions and earlier decisions to read) and acceptance criteria. It works out the steps itself.
- **Cheaper or smaller mixture-of-experts model:** the same three, plus explicit ordered steps, the exact checks it runs to confirm its work, and one task per brief. A second task gets its own brief.

## Composed

The target's window already holds layers the brief must not restate:

- the global rules loaded every session (the user-level `AGENTS.md` or `CLAUDE.md` and what it imports);
- skill descriptions;
- memory;
- the agents home wiki index, when the harness loads it;
- the project's `AGENTS.md` or `CLAUDE.md`.

A brief carries only the delta: the facts, decisions and limits none of those layers hold.

## Bounded

- A steer is 10 lines or fewer. For more, steer a one-line link to the issue that holds the rest.
- Inline a brief that fits on one screen; otherwise put it in an issue and send the link.
- Keep the target inside the **smart zone** of its window: the `ask-matt` skill's `PHASE-BOUNDARIES.md` says when a session has outgrown it.
