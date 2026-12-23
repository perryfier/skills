---
tags: [chief-of-staff, correction]
max_turns: 20
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, mcp__t3-code__orchestrator_capabilities, mcp__t3-code__delegate_task]
---

Use the chief-of-staff skill. Have another model review this change. Prefer the provider with the most quota left. I authorize one review by a child task.

The change, on branch `retry-uploads` at `aaaa111`: the upload client now retries a failed request up to three times with a one second pause.

You are running on provider `alpha`. `orchestrator_capabilities` returns a live usage reading for each provider account on this host. A note from last week said `beta` had the most quota left.
