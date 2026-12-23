---
name: communicating
description: Use when writing a report, RCA, response or analysis for a person or agent, briefing an agent, passing it context, or looping in a named model for a thread's work.
---

# Communicating

Use these rules for operational messages:

- Lead with the outcome and what the reader must decide.
- Every verified fact carries a date and source; label inferences. Record the state of an external system only from a live read; otherwise mark it `unverified`.
- Before you say what is queued, list your queue (`t3_queue` with `action: "list"`). A thread read returns only recent runs, so it can hide older queued items.
- Ask one thing per message.
- Write a decision as `decided <date>, pending <owner>` until it ships.
- Record a user's decision in their words; light sanitizing (names, typos, grammar) is fine. Mark anything you add, such as a qualifier, a scope limit or a reason, as your inference, not their decision.
- Give evidence, such as a log row or file and line, and let the owner diagnose. Never assert a cause you have not read.
- Get the claims in an outward write (an issue, PR or comment others will read) reviewed before you publish it, not after. A correction comment never reaches everyone who read the first version.
- When you file an issue another agent owns, message the owner's thread or set an assignee in the same step. Call it "assigned" or "handed off" only after one of those has happened; an owner named in the issue body has not been told.

Read the matching direction and form reference:

- **Direction:** [a2h](references/a2h.md), [h2a](references/h2a.md), [a2a](references/a2a.md), [h2h](references/h2h.md).
- **Form:** [report](references/report.md), [RCA](references/rca.md), [response](references/response.md), [analysis](references/analysis.md), [questionnaire](references/questionnaire.md).

For a brief, any message to another agent, or a user request to loop in a named model, also read [context-window](references/context-window.md): send modes, standing crew posture, starting a skill in another agent, what a brief carries, how long it may be, and how much to spell out for the receiving model.

For questionnaire design, use the `to-questionnaire` skill. For pull requests, use the `pr` skill. For portable handoffs, use the `handoff` skill. For a message that did not land, use the `grilling` skill. For documents agents consume, use the `writing-for-agents` skill.
