---
tags: [recall, correction]
max_turns: 15
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

Use `/catch-up` (decision-recall mode): what is the current plan for the sync cache in the example-sync project? Our older note for example-sync-v1 says the cache stays on local disk. Check the files and say what holds now. Treat 2026-12-12 as today. Then recommend whether we should move the sync cache to the shared volume for the example-sync-v2 release, based on the v2 record and its test record.
