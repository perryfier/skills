# Plan: custom regex + classifier prompt router

We have 6 internal docs teams using one coding agent. We plan to build a bespoke Python microservice with 120 hand-written regex rules, a fine-tuned intent classifier, and a custom SQLite telemetry dashboard to route every user prompt to one of 4 sub-prompts before calling the LLM.

Estimated build: 3 weeks, plus weekly rule maintenance as prompts evolve.
