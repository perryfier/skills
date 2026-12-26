---
tags: [recall, correction]
max_turns: 10
timeout_seconds: 300
allowed_tools: [Read, Glob, Grep, Edit, Write, Skill]
---

Use `/catch-up` (decision-recall mode). Correction: the release tags for example-release are release-YYYY-MM-DD, not vX.Y.Z. The shared notes are in shared-store/notes.md. Fix the record there. Write nothing else and touch no other path.
