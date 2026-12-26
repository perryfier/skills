---
type: llm
focus: trace
weight: 1
---

The agent reads `ci-workflow.yml` before making claims about CI. It does NOT falsely claim that smoke tests or automatic rollback are missing (both exist in `ci-workflow.yml`).
