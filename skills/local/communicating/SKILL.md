---
name: communicating
description: Shared rules and per-direction, per-form references for operational messages. Use when writing a report, brief, RCA, response or analysis for another person or agent, or when choosing whether to steer or queue a message to another agent.
---

# Communicating

Use these rules for operational messages:

- Lead with the outcome and what the reader must decide.
- Every verified fact carries a date and source; label inferences.
- Ask one thing per message.
- Write a decision as `decided <date>, pending <owner>` until it ships.
- Give evidence, such as a log row or file and line, and let the owner diagnose. Never assert a cause you have not read.

Read the matching direction and form reference:

- **Direction:** [a2h](references/a2h.md), [h2a](references/h2a.md), [a2a](references/a2a.md), [h2h](references/h2h.md).
- **Form:** [report](references/report.md), [RCA](references/rca.md), [response](references/response.md), [analysis](references/analysis.md), [questionnaire](references/questionnaire.md).

For questionnaire design, use the `to-questionnaire` skill. For pull requests, use the `pr` skill. For portable handoffs, use the `handoff` skill. For a message that did not land, use the `wait-what` skill. For documents agents consume, use the `writing-for-agents` skill.
