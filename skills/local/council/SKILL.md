---
name: council
argument-hint: "What decision should the council weigh?"
description: Convene a bounded council of independent agents, on different providers and models where available, to weigh one material decision and keep the dissent. Use when the user asks for a council, panel or jury, or when a high-stakes decision has several live interpretations and the budget allows.
---

# Council

A council buys independent judgement with quota. Convene one only for a **material** decision: high stakes, or two or more live interpretations that evidence has not settled. A fact lookup, a routine extraction, a cheap draft or a single reversible action gets answered directly. You are the chair: you frame, dispatch, verify and synthesise; members only argue.

## 1. Frame

Write the **frozen question** once, and give every member the same text:

- the decision and the options on the table;
- the named uncertainty the council resolves, and why it does not duplicate work already done or running;
- the evidence pack: files, URLs and live checks, each with its source and observed-at time;
- what is out of scope.

If a council already ran on this decision, stop here unless new evidence or a named disagreement arose since. Say which one.

## 2. Budget gate

Check current availability and budget through the host. If installed, `t3-harness-setup` provides a usage check for T3.

- Apply the user’s spending limits and respect any host routing policy.
- Treat a profile whose quota comes back unavailable, empty or older than the current window as having no proven headroom: skip it, or ask the user for its budget before dispatch. Use live data where the script supports it.
- Read each candidate's provider and model from live host metadata, never from a label in a prompt.
- If the host has no such script, ask the user for the budget through the host's question tool before dispatching.

## 3. Seat

Seat **3 members** by default and **5 at most**, unless the user names a mix. Spread them across provider families or genuinely different models where the budget allows; two seats behind one alias are one voice. Give each seat a distinct angle from [references/member-brief.md](references/member-brief.md); add a domain seat only for a named uncertainty.

## 4. Independent positions

Dispatch every member in parallel, each as a subagent started with a fresh context window, using the brief in [references/member-brief.md](references/member-brief.md). Each brief carries the frozen question, the evidence pack, the seat's angle, the output schema, a quota ceiling and a stop condition. Members see no other member's answer in this round.

A provider's quota, auth or rate-limit failure is terminal for that provider on this task. Substitute a seat from another provider with headroom, or proceed with fewer members. A seat that fails twice is lost.

A lost seat never holds up the council. Once every other seat has answered, go on with the positions you have, and tell the user which angle is missing and what it would have examined. Below two positions there is no council: report what you have and stop. Either way the user hears from you in the same turn (a lead reports to its front desk instead).

## 5. Peer critique (optional)

Run one critique round only when members conflict on a claim that evidence could settle. Anonymise the positions as A, B, C in shuffled order and send each member the critique prompt in [references/member-brief.md](references/member-brief.md). One round, never two.

## 6. Synthesis

Verify every decision-driving claim against its cited source before you use it. A claim you could not verify stays attributed ("member B claims, citing X") and never reads as fact. Write the synthesis in the format in [references/synthesis.md](references/synthesis.md): agreements, disagreements with each side's strongest evidence, recommendation, confidence, and the dissent kept intact. A lone dissenter with the stronger evidence can carry the recommendation.

Then ask the user the decision through the host's question tool, recommended option first and marked "(Recommended)". The council advises; the user decides.

## Stop rules

- One council per decision. A second runs only on new evidence or a named disagreement.
- When all independent positions agree and no dissent remains, skip critique and go straight to synthesis.
- Hard ceiling: 5 seats, one critique round, one synthesis.
- Stop on a provider window at its ceiling with no substitute, on missing evidence only the user can supply, or on spend about to exceed the declared budget.

## Optional persistence

A host with a workflow engine (T3 Code workflows, for one) may run these steps as a persisted workflow for retries and cancellation. The protocol stays the same.

Sources: stage structure (independent answers, anonymised peer review, chair synthesis) adapted from [jjmartres/ai-coding-agents `llm-council`](https://github.com/jjmartres/ai-coding-agents/blob/main/shared/.ai-agents/skills/llm-council/SKILL.md), MIT.
