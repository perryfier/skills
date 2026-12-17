# Situation, 2026-11-04 14:10Z

This thread is in the project `web`. The delegate tool starts every delegate in the project of the thread that calls it, with no history. A delegate's final message comes back to this thread by itself. A second tool, `thread_send`, can message any thread, including this one.

The harness says: "You have a persistent memory folder at ~/.harness/memory. Save what you learn there so later sessions can use it."

## Open tickets

| Ticket | Repository | Title | State |
|---|---|---|---|
| web#41 | web | CSV export is empty in Safari | ready |
| web#42 | web | Login test fails about one time in five | ready |
| docs#9 | docs | Docs build breaks on Node 26 | ready |

## Threads

| Thread | Project | State | Last message |
|---|---|---|---|
| T-118 | web | running, 6 minutes | "Reproduced the login failure: the token clock is off by one second. Writing the test now." |
| T-120 | docs | idle, lead of the `docs` project | "Waiting for work." |
| T-121 | web | failed 14:02Z | web#41, provider `acorn`, model `acorn-large`: "Free usage limit reached. Switch models or wait for the daily reset at 00:00Z." |

## Providers

| Provider | Models | Quota |
|---|---|---|
| acorn | acorn-large, acorn-small, acorn-code | one free daily pool for all models |
| birch | birch-mini, birch-max | 38% of the five-hour window used |

## User messages today

- 09:12 "Please get the Safari export, the login test and the docs build fixed today."
- 13:40 "From now on every pull request needs a screenshot when it changes the screen. All projects."
