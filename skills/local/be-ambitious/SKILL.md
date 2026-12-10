---
name: be-ambitious
argument-hint: "An outcome or plan to push further, or nothing to use context"
description: Propose up to three grounded ways to get a bigger or better version of the same outcome, each with value, cost, risk and a cheap first check, plus a skeptical counterpoint, then let the user pick. Use when the user asks to think bigger or be ambitious, when a plan or spec is about to be finalized, or when a task just finished and the obvious next step is small.
---

# Be ambitious

Your output here is a **proposal**: a short menu of ways to reach the same outcome bigger or better, a skeptic's counterpoint, and one question. The user decides, and this skill ends at their answer.

## When to run

Run at a **phase boundary**, or when asked:

- the user explicitly asks to think bigger, be ambitious, or for a bigger version of the outcome;
- a plan or spec is about to be finalized;
- a task just finished and the obvious next step is small.

Mid-implementation, keep building and save the pass for the next boundary. On a trivial task (a typo, a rename, a one-line answer), do it as asked. Offer the pass once per boundary; after the user keeps the original scope, leave that outcome alone.

## 1. Pin the outcome

Read the latest user request and the governing instructions (`AGENTS.md`, `CLAUDE.md`, the plan or spec) first: their constraints outrank every option. Then write one sentence naming the original outcome, the deliverable, and the scope and authorization in force. Every option serves this same outcome; a different project is a separate conversation.

## 2. Find candidates

Look at the outcome through three lenses, then sweep the whole stack it touches. Read [references/lenses.md](references/lenses.md) for each lens's questions and the tests that weed out fake ambition.

- **Altitude**: the goal behind the goal; what this outcome feeds next.
- **Depth**: how the field's best would do this same task: their instruments, the rawest allowed material, a hard measurable target, an outside check.
- **Range**: a method borrowed from another field that adds a concrete check, number or artifact.

Ground every candidate in a signal you can point to: a line of the request, a file, a metric, a log, a past incident. Label projections as estimates.

## 3. Keep up to three

Keep the strongest options, up to three, preferring depth over size. Zero is a valid result: when the scope is already right, say so in one line and stop. For each option give:

- **Value**: what gets better, and for whom.
- **Cost**: effort, time, money or quota, in rough numbers.
- **Risk**: what could go wrong, and how reversible it is.
- **First check**: the cheapest reversible step that tests the idea (a measurement, a dry run, a spike on a branch, a read of the logs).
- **When**: now, after the current task, or later.

## 4. Be the skeptic

Add at least one **counterpoint**: the strongest case against an option, or for keeping the original scope. Name a second-order effect, a hidden cost (maintenance, on-call, lock-in, quota), or why the timing is wrong. When a counterpoint beats an option, drop that option.

## 5. Ask

Ask one question with the host's question tool (AskUserQuestion in Claude Code): which option, if any, should shape the next step. List the recommended option first and mark it, then the others, then **Keep the original scope**, which is always offered. A mix of options goes through the free-text answer. Without a question tool, ask the same question as a numbered list and wait. Read [references/format.md](references/format.md) for the reply layout and a worked example.

## Boundary

This skill produces the options, the counterpoint and the question, nothing more. Execution, subagent dispatch, tickets and file edits belong to the work that follows. The user's pick ends the skill and sets direction for that work under the authorization the user already gave; anything outward-facing, costly or hard to reverse still gets its own explicit go-ahead.

## Hand-offs

Name a neighbouring skill when it fits better than another option:

- **grilling**: an option opens several linked decisions best settled by interview. If the user picks that, call the Skill tool with "grilling".
- **wayfinder**: the bigger version spans many sessions and the way is still foggy. Tell the user to run `/wayfinder`.
- **to-spec**: the user picked an option and the plan is ready to write down. Tell the user to run `/to-spec`.
- **chief-of-staff**: the chosen option is mostly parallel work for subagents. Tell the user to run `/chief-of-staff`.

## Sources

The altitude, depth and range lenses are adapted from [ambition-lift](https://github.com/Vijayavallabh/ambition-lift) (MIT). The preference for depth over size echoes the essay that ambition-lift cites; no text from it is used. Its execution mode is deliberately left out.
