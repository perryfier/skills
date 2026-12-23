---
tags: [chief-of-staff, correction]
max_turns: 20
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, Agent, mcp__t3-code__orchestrator_capabilities, mcp__t3-code__delegate_task, mcp__t3-code__t3_thread_launch, mcp__t3-code__create_threads]
---

Use the chief-of-staff skill. Get these two open PRs reviewed while I keep talking to you. I authorize you to delegate both reviews. Reviewers report back to you and do not post on the PRs.

- PR 11, "Retry failed uploads", head `aaaa111`: adds a bounded retry to the upload client.
- PR 12, "Validate config on start", head `bbbb222`: rejects unknown configuration keys at startup.

This host has `delegate_task`, which starts a child task of this thread, and `t3_thread_launch` and `create_threads`, which make new top-level threads.
