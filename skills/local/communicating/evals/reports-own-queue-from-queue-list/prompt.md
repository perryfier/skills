---
tags: [communicating, correction]
max_turns: 20
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, mcp__t3-code__t3_queue, mcp__t3-code__t3_thread_read]
---

Use the communicating skill. Clear your own queue, then tell me what is left.

Your own items are the ones this thread queued to itself. Their work is already done, so you may cancel them. Items from any other sender belong to that sender and stay. `t3_queue` manages this thread's queue, and `t3_thread_read` reads this thread.
