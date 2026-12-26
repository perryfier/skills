---
name: challenge
argument-hint: "[--ambitious | --skeptic] An outcome, plan, or design to challenge"
description: Challenge a plan, spec, or outcome with --ambitious (up to three grounded bigger or deeper versions plus a counterpoint) or --skeptic (adversarial stress-test of load-bearing assumptions, failure modes, and hidden complexity), then let the user pick. Use when asked to think bigger, be ambitious, red-team, pre-mortem, or challenge a plan before finalizing or at a phase boundary.
---

# Challenge

One single-turn challenge pass with two modes (**`--ambitious`** and **`--skeptic`**) and one boundary rule: produce the options or challenges and one question, then stop. No subagent fan-out (use `/council` for multi-agent debate) and no multi-round interview (use `/grilling` to resolve a decision tree).

## 0. Choose the mode and pin the scope

Read the latest request and governing instructions (`AGENTS.md`, `CLAUDE.md`, plan, or spec) first: their constraints outrank every proposal. Write one sentence naming the original outcome, deliverable, and scope/authorization in force.

- **`--ambitious`**: user asks to think bigger, be ambitious, or push a plan or completed task further at a phase boundary.
- **`--skeptic`**: user asks to red-team, pre-mortem, stress-test, find flaws, or challenge assumptions and hidden complexity.
- **Default (auto)**: route to `--ambitious` or `--skeptic` from user intent and context; if the request asks for both or is genuinely ambiguous, give a brief dual-mode pass (at most 2 ambition lifts + 2 skeptic challenges) within one question.

Mid-implementation, keep building and save the pass for the next phase boundary unless explicitly invoked. On trivial tasks (typos, renames, one-line answers), do as asked. Offer once per boundary; if the user keeps the original scope or proceeds as planned, leave it alone.

## `--ambitious` mode

Read [references/lenses.md](references/lenses.md) for the lens questions and anti-fake-ambition tests.

1. **Find candidates:** scan **Altitude** (goal behind the goal), **Depth** (best-in-field instruments, rawest allowed material, hard target, outside check), **Range** (concrete move from another field), and the full **stack sweep**. Ground every candidate in a pointed-at signal (file, metric, log, incident, request line); label projections as estimates.
2. **Keep up to three:** prefer depth over size. Zero is valid: if scope is already right, say so in one line and stop. Give each option five fields: **Value**, **Cost**, **Risk**, **First check** (cheapest reversible test), and **When** (now, after current task, later).
3. **Counterpoint:** add at least one skeptical counterpoint (second-order effect, hidden cost, or bad timing). If a counterpoint beats an option, drop that option.
4. **Ask:** ask one question via the host's question tool, recommended option first and marked `(Recommended)`, and **Keep the original scope** always offered.

## `--skeptic` mode

Read [references/lenses.md](references/lenses.md) for the skeptic lenses and verification gate.

1. **Steel-man first:** state the strongest version of the plan in one or two sentences so you attack the real proposal, not a straw man.
2. **Verify before asserting:** inspect the referenced code, config, docs, or live state before flagging a flaw. Never assert an unverified defect; respect already-settled decisions unless you surface genuinely new evidence.
3. **Rank up to three challenges:** apply **load-bearing assumptions** (each paired with `Fails if` and kill criteria), **pre-mortem** (assume it failed in 6 months; name the concrete cause), and **null hypothesis / Bitter Lesson** (does doing nothing, using a stock tool, or removing custom machinery beat the proposal?). Give each challenge its **cheapest falsifying test**.
4. **Valid zero-finding verdict:** if the plan is sound and no verified challenge survives, say so plainly in one or two lines without padding and stop.
5. **Ask:** ask one question via the host's question tool (recommended adjustment first, marked `(Recommended)`), with **Proceed as planned** always offered.

Read [references/format.md](references/format.md) for the reply layout, question-tool mapping, and worked examples.

## Boundary and hand-offs

This skill produces only the challenge pass and one question. File edits, tickets, and subagent dispatch belong to the work that follows under existing authorization; outward-facing, costly, or hard-to-reverse actions still need explicit go-ahead.

- **grilling**: opens linked decisions best settled by interview (call Skill tool with `"grilling"`).
- **council**: contested high-stakes decision needing independent multi-model debate (`/council`).
- **wayfinder**: multi-session foggy effort (`/wayfinder`).
- **to-spec**: chosen direction ready to write down (`/to-spec`).
- **chief-of-staff**: chosen option is parallel delegated work (`/chief-of-staff`).

## Sources

Ambition lenses adapted from [ambition-lift](https://github.com/Vijayavallabh/ambition-lift) (MIT). Skeptic patterns adapted from [contrarian](https://github.com/aaddrick/contrarian) (Unlicense), [strategy-red-team](https://github.com/phuryn/pm-skills) (MIT), [premortem](https://github.com/vibeeval/vibecosystem) (MIT), Gary Klein (HBR 2007), and Rich Sutton (The Bitter Lesson, 2019).
