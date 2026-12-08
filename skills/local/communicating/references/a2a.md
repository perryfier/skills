# Agent to agent

Use the mode that matches the target's current state and urgency:

| Mode        | When                                                                                                                                                                                                                                                                 |
| ----------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **steer**   | The target is acting wrongly _right now_, or is blocked on the question you're answering. Keep a steer to ≤10 lines. For a long brief, write it to disk or queue it, and steer a one-line pointer. When a message supersedes earlier queued ones, steer the pointer. |
| **queue**   | New work, scope additions, FYI facts.                                                                                                                                                                                                                                |
| **auto**    | The target is idle, failed or finished.                                                                                                                                                                                                                              |
| **restart** | Only when its plan is obsolete.                                                                                                                                                                                                                                      |

## Examples

1. A long, high-priority brief was queued while an agent was active. The agent later asked who owned the work, because the queued brief did not interrupt its current task. The useful correction is to steer a short pointer to the brief when ownership or immediate action is blocked.
2. A brief was queued behind other runs and could not be found when needed. Put the full brief in a durable file, then send a short steer with its location when the recipient needs it now.

Keep briefs, acknowledgements and corrections direct. Cite evidence and state ownership. For portable handoffs, use the `handoff` skill.
