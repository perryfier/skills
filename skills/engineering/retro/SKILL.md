---
name: retro
argument-hint: "A session, thread, or stretch to review, or nothing for this session"
description: "Review a coding session for environment improvements. Run once immediately after a user correction, crash, redundant round-trip, or wrong claim, scoped to that stretch, or when another agent asks for one on a stretch it names; also run when the user asks for an end-of-session retrospective."
---

`retro` has two modes:

- **JIT mode:** Run immediately after a friction event: a user correction, a crash, a redundant round-trip, or a wrong claim. Review only the stretch from that event through its immediate response or resolution. Run at most once for each event, even if the same stretch later appears in an end-of-session retro. Where `communicating` is installed, load it and use its RCA form; otherwise use the RCA form in step 4 below. Support the root cause with evidence, say when it is unknown, and put a deterministic check first in the proposed fix. Propose changes to the environment; do not apply them without the user's choice.
- **Session mode:** When the user asks for a retrospective, review the session or thread they specify and suggest improvements to the coding agent's **environment** to improve future runs.

A JIT retro can be started three ways, and "at most once per event" holds across all of them. Before running, check the thread for an existing retro of that event, and skip if one exists.

- **Self:** the agent that hit the friction runs it on its own stretch, without being asked.
- **Another agent:** a parent (such as `chief-of-staff`), peer, sibling or child asks by message, naming the thread and the stretch (the friction event and the messages or times it spans). The receiving agent runs JIT on that stretch. When the target thread is busy or finished, the asking agent instead runs it itself in thread mode, reading that thread with the host's thread tools.
- **User:** `/retro`, in either mode.

## Steps

1. Call the Skill tool with `writing-for-agents` for the style guide to steering files.

2. Read the primary sources for the selected scope. In JIT mode, inspect only the friction stretch and its immediate response or resolution. In session mode, read the session the user specifies; if none is specified, default to the current one. This may mean searching through session logs on this machine. When the user asks for a T3 thread retro, inspect the root thread and relevant child threads; the single-session retro remains the default. In a multi-run thread, read each relevant run's user prompts and final response, then check live state before calling anything open, done, or current. Cite the source item or thread, and distinguish demonstrated failures from plausible risks. Read an existing local report before repeating expensive research.

3. Look for candidates for improvement in these categories.

- **Navigation**: how easy was it for the agent to find the right files? Are there hidden dependencies between files? Would a **navigation pointer** make it easier? _Use when_ the session took a long time to find a piece of information.
- **Automated checks**: are there automated checks that could catch errors the agent made? Linting, typing, tests, filesystem linters? Read the repo's own check command first (its `package.json`/build-tool `lint`/`check` scripts, its CI workflow), so a check that already exists but sits unwired or silently broken is the finding, not a reinvention. A repo with no **guardrail** (no pre-commit hook and no CI job running its lint/typecheck/test command) is itself a finding: an un-linted repo is a standing missed opportunity, not a neutral default. _Use when_ the agent made a mistake an automated check could have caught, or the repo has no guardrail at all.
- **Coding standards**: should the **reviewer agent** be given a new rule to enforce? Should an existing rule be removed or clarified? Classify the violation first: a **mechanical** one (a fixed syntactic pattern, a banned API, an import shape, a file-location rule) gets a deterministic check, full stop: a custom rule in the repo's own linter, a new pre-commit hook, or a new CI job, whichever the repo's language and existing guardrail make cheapest. Default to building the check over writing the rule. Reserve `CODING_STANDARDS.md` for genuine **judgement calls** (cross-file consistency, "matches the surrounding style," anything no guardrail could ever substitute for). _Use when_ the reviewer agent failed to catch a mistake.
- **Global AGENTS.md**: are there any steering instructions that should be moved to coding standards (or automated checks) instead? _Use when_ the AGENTS.md file is particularly large - in the repo OR the user's global scope.
- **Tool economy**: did the agent make expensive tool calls that could be streamlined? Is there any custom tooling (CLI's, MCP's) that is particularly token-inefficient? _Use when_ the agent made an expensive tool call.
- **No-ops**: look for instructions in steering files that don't modify the agent's behavior. _Use when_ the steering files are large and unwieldy.
- **Information access**: look for opportunities to increase the agent's access to information. Teeing dev server logs, readonly access to third-party services. _Use when_ a crucial piece of information was not available to the agent.

4. Present these candidates to the user, in order of severity.

In JIT mode, present one concise RCA with the timeline, evidenced root cause (or state that it is unknown), contributing factors, and proposed fix. The first item under the fix is a deterministic check. Do not broaden the review beyond the friction stretch.

For implementation plans or automation, separate observed capability from proposed architecture. Verify the installed command or API and run the smallest safe end-to-end probe before recommending a durable loop.

5. Propose an eval case for each user correction. A correction means the skill that governed the behaviour did not do what the user wanted. A case that captures the wanted behaviour keeps that lesson checkable after the session ends. In JIT mode the correction is the friction event. In session mode, each user correction in the reviewed session gets its own proposal.

- Name the skill whose `SKILL.md` governed the corrected behaviour. If no skill governed it, such as a plain factual answer or an arithmetic slip, propose no case and say so in one line. Do not attach a correction to a skill just because one is nearby.
- Skip the proposal if that skill's `evals/` folder already has a case with the same source. Each correction is proposed once, the same as an RCA.
- Draft the case in the layout in `references/eval-case.md`. Write the prompt as the user asked it, with names, paths and other personal details removed. Grade the behaviour the user asked for, not the mistake the agent made. A case that encodes the wrong behaviour would fail a good skill indefinitely, so the user decides which cases are kept.
- Record the governing rule in a comment in `case.yaml` (`# Source: skill rule in SKILL.md, <step or section>`), without dated session provenance. The duplicate check above reads that comment.
- Ask the user about each draft through the host's question tool, with accept first. Accepting writes the folder into the skill's source folder, the one that holds its `SKILL.md`, never a symlink or an installed copy. If that folder is not in a checkout you can write, show the draft and stop. Rejecting writes nothing.

## Reference

### Implementation vs Review

Remember that all work goes through two stages: implementation and review. The implementation agent has the most **context pressure**. They are responsible for exploration, writing code, and debugging failures.

The review agent has the least context pressure - it receives a diff, so no exploration needed. It often does not need to write code or debug.

This means that the review agent should be responsible for imposing coding standards, not the implementation agent.

### Files

You have access to several files in the repo:

- `CLAUDE.md`/`AGENTS.md`: these files are pushed to the context window of any agent working in this repo. They should be used incredibly sparingly, usually only for **navigation pointers** to other files.
- `CODING_STANDARDS.md`: this file is read during review, not implementation. Add **navigation pointers** to docs folders if the standards file gets more than 1,000 lines long.
- Docs: use docs as references files, pointed to by other files. Look for existing docs before writing new ones.
- Skills: use skills for docs (since their description goes into the agent's context window), or for user-invoked commands. Follow the advice in the `writing-for-agents` skill.
