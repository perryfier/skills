# Agent to agent

Pick the send mode and build the brief from [context-window](context-window.md). This file keeps only tone and examples.

Keep briefs, acknowledgements and corrections direct. Cite evidence and state ownership.

## Sending to a busy agent

Read the target's status, queue and pending questions first (`t3_thread_read`, `t3_queue list`, `t3_pending_request list`). If it is busy on current work, steer a pointer of 10 lines or fewer that says "apply at your next checkpoint" and queue the substance, for example a link to the issue holding the brief. New work and FYIs queue. The sender grooms its own queued items: cancel or edit the superseded ones, and expire stale items visibly with a `superseded by <link>` note. This regime is for agent-to-agent sends; a user-to-agent steer always steers.

## Questions

Ask in the `grilling` skill's format: numbered questions, each with a recommended answer, all in one round. The receiving agent answers facts and anything inside its delegated scope. A decision that belongs to the user goes to the host's question tool, never settled between agents. For a human who will answer later, send the questions as a questionnaire (`/to-questionnaire`).

## Examples

1. A long, high-priority brief was queued while an agent was active. The agent later asked who owned the work, because the queued brief did not interrupt its current task. The useful correction is a steer of 10 lines or fewer that names the owner and links the issue holding the brief.
2. A brief was queued behind other runs and could not be found when needed. Put the brief in the work's issue in the issue tracker, then steer the link when the recipient needs it now, or use auto when you do not know whether it is running.
