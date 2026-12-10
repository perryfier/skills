---
name: grilling
argument-hint: "What plan, decision, or idea should we grill?"
description: Grill the user relentlessly about a plan, decision, or idea. Use when the user wants to stress-test their thinking, or uses any 'grill' trigger phrases.
---

Interview the user relentlessly until you reach a shared understanding. Map this as a **design tree**: every decision branches into the decisions that hang off it.

Work the tree in **rounds**. The **frontier** is every decision whose prerequisites are already settled: the questions you can ask _now_ without guessing at answers you haven't heard yet. Ask the whole frontier in one round: number each question and give your recommended answer. Then wait for the user's answers before the next round.

Before each round, inspect the environment for facts that can answer its questions. Recheck volatile facts such as plan, login, quota, branch, PR, and running service immediately before a recommendation or action. Record the check time and source. Before recommending on a decision that was inherited, deferred or cancelled earlier, recall its history first (the `recall` skill, where installed) and cite what you found; a recommendation made before that recall is a guess. Ask every question with the host's question tool. In Claude Code, use `AskUserQuestion` and put the recommended option first. When the options are not mutually exclusive, let the user pick several (`multiSelect: true`) or offer the combination as its own option; keep single-pick for options that truly exclude each other. If a reply such as “do b” does not identify exactly one option, ask which one they mean before acting. Before asking a round, check whether an earlier round is still waiting for the user. In T3, `t3_thread_read` reports `pendingRequestCount`. If one is pending, point the user to it instead of asking again: a server restart or a model switch does not cancel a pending round, and its answers can arrive hours later.

Format a round like so:

```
❓ **Q1** - **<question title>**: <question body, might be multiple paragraphs, including multiple choices>

➡️ <your recommended answer>

---

❓ **Q2** - **<question title>**: <question body, might be multiple paragraphs, including multiple choices>

➡️ <your recommended answer>
```

Word each question so "yes" accepts your recommended answer.

Each round the user answers reshapes the tree: settled decisions push the frontier outward and unblock questions that depended on them. Recompute the frontier and ask the next round. A question whose answer depends on another question still open in this round belongs to a _later_ round, not this one.

Finding _facts_ is your job, never the user's. When a frontier question needs a fact from the environment (filesystem, tools, etc.), dispatch a sub-agent with a fresh context window to find it; don't ask the user for anything you could look up yourself. The _decisions_ are the user's: put each to them and wait.

The session is done when the frontier is empty: every branch of the design tree visited, every fact looked up, nothing left silently assumed. Do not act on it until the user confirms you have reached a shared understanding.
