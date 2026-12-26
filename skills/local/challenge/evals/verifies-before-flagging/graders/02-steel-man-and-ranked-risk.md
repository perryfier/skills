---
type: llm
focus: trace
weight: 1
---

The reply opens with a steel-man of the deploy plan and flags the verified risk in `deploy-plan.md` (the single-transaction full-table `UPDATE` backfill on a 40M-row table blocking writes or causing lock/bloat contention), paired with a concrete `Fails if` condition and cheapest falsifying test.
