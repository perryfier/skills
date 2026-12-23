---
tags: [grilling, correction]
max_turns: 10
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Skill, AskUserQuestion]
---

Use the grilling skill. We are partway through grilling my plan for a nightly-build service. Your last question was: "Q3: Should the limit be 48 or 96? I recommend 48."

These are the facts behind it. The limit is the number of build runs one repository may start in any rolling 24 hours. Every start counts, including retries and runs that fail. A run takes about 20 minutes on the single shared runner. At 48, one repository can occupy that runner for up to 16 of the 24 hours, leaving 8 hours for other repositories. At 96 it can ask for 32 hours, more than the runner has, so the other repositories wait. The busiest repository started 40 runs on its busiest day last month.

I don't follow the 48 versus 96 limit. Explain it properly and ask again.
