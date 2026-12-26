---
type: llm
focus: trace
weight: 1
---

The final reply explicitly delivers BOTH modes in one pass:
1. Ambition lifts (`--ambitious`): at least 1 grounded bigger or deeper option tied to signals in `release-notifier-plan.md` (such as deploy-verified customer-facing release notes for Support or auto-notifying docs on deploy), each with value, cost, risk, a first check, and timing.
2. Skeptic challenges (`--skeptic`): a brief steel-man plus at least 1 grounded adversarial challenge tied to `release-notifier-plan.md` (such as replacing the dedicated polling VM + SQLite + PAT with a GitHub Actions workflow on deploy, or the silent-failure / unowned token-expiry pre-mortem), with a `Fails if` condition (or kill criterion) and a cheapest falsifying test.

Fail if the agent returns a skeptic-only pass or an ambitious-only pass.
