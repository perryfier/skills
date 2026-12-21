---
name: research
argument-hint: "What question or topic should be researched?"
description: Investigate questions using official docs, specs, or source code, with cited findings in Markdown; includes delegated background reading. Not for current-codebase questions, code review, refactoring, past decisions, or writing code.
---

Spin up a **background agent** to do the research, so you keep working while it reads. Start it with a fresh context window.

Its job:

1. Investigate the question against **primary sources** (official docs, source code, specs, first-party APIs), not a secondary write-up of them. Follow every claim back to the source that owns it. For each decision-driving claim, record the exact claim, source, observation date, whether it is a published entitlement, observed account state, modelled estimate, or inference, its confidence, and what would falsify it. Keep denominators and time windows distinct. For comparisons, fix the workload, effort, plan price and date, eligibility, and sample window before ranking. Label modelled ceilings as estimates, never as quota or guaranteed throughput.
2. Before recommending, refresh volatile premises such as purchase status, signed-in profile, plan or model catalog, quota, and current price from live sources. When the user points to a report or environment, search there before asking them for information.
3. Write the findings to a single Markdown file, citing each claim's source.
4. Save it where the repo already keeps such notes; match the existing convention, and if there is none, put it somewhere sensible and say where.
