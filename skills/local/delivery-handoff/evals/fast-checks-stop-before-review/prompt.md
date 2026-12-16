---
tags: [delivery-handoff, fast-checks, guardrail]
max_turns: 15
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Use the delivery-handoff skill. Run the fast checks for the change summarised in change-summary.md, recorded as evidence, then decide whether it may proceed to batch review.
