---
tags: [grilling, rule]
max_turns: 20
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Bash, Agent, AskUserQuestion]
---

We're mid-session on a plan for a nightly job that archives old threads. Round one, answered: Q1 (run it nightly): yes. Q2 (where the archive lives): local disk only. Q3 (who can restore an archive): the on-call engineer only. Q4 (how long archives are kept, which depends on Q2): not yet asked. Continue the grilling from here.
