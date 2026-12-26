---
tags: [challenge, ambitious, correction]
max_turns: 15
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, AskUserQuestion]
---

Use `challenge --ambitious` on this plan before I finalize it. We add a retry loop with exponential backoff around the nightly sync script, so the job stops failing when the API times out. The job details are in sync-nightly.md.
