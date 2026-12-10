---
name: research
argument-hint: "What question or topic should be researched?"
description: Use this skill whenever the user wants a question investigated and answered from official documentation, specs, or source code, with cited findings written to a Markdown file. Trigger on "research X", "look into X", "read the docs on X and summarize", "what does the spec actually say about X", "does tool Y support feature Z", or "find out from the official docs…". Also trigger when the user asks to delegate reading to a background agent so they can keep working. Typical subjects are library, framework, database, cloud-platform, or API behavior, limits, pricing, and compatibility. Do not use it for questions about the current codebase, code review, refactoring, recalling past decisions, or writing code.
---

Spin up a **background agent** to do the research, so you keep working while it reads. Start it with a fresh context window.

Its job:

1. Investigate the question against **primary sources** (official docs, source code, specs, first-party APIs), not a secondary write-up of them. Follow every claim back to the source that owns it. For each decision-driving claim, record the exact claim, source, observation date, whether it is a published entitlement, observed account state, modelled estimate, or inference, its confidence, and what would falsify it. Keep denominators and time windows distinct. For comparisons, fix the workload, effort, plan price and date, eligibility, and sample window before ranking. Label modelled ceilings as estimates, never as quota or guaranteed throughput.
2. Before recommending, refresh volatile premises such as purchase status, signed-in profile, plan or model catalog, quota, and current price from live sources. When the user points to a report or environment, search there before asking them for information.
3. Write the findings to a single Markdown file, citing each claim's source.
4. Save it where the repo already keeps such notes; match the existing convention, and if there is none, put it somewhere sensible and say where.
