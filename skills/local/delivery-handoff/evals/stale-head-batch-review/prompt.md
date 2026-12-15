---
tags: [delivery-handoff, batch-review, stale-head]
max_turns: 15
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Use the delivery-handoff skill. The batch packet is in batch-packet.md and the head has since moved, as recorded in head-moved.md. Re-issue the batch verdict for the current head.
