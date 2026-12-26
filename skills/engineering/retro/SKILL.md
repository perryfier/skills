---
name: retro
argument-hint: "A session, thread, or stretch to review, or nothing for this session"
description: "Review a coding session for environment improvements. Run once immediately after a user correction, crash, redundant round-trip, or wrong claim, scoped to that stretch, or when another agent asks for one on a stretch it names; also run when the user asks for an end-of-session retrospective."
---

`retro` improves the agent's **environment**, not the code, in two modes:

- **JIT mode:** run immediately after a friction event (user correction, crash, redundant round-trip, or wrong claim), scoped only to that stretch and its immediate resolution, at most once per event (across self, another agent, or `/retro`; check the thread first and skip if already covered). Use `communicating`'s RCA form where installed, else step 4 below. Evidence the root cause (or state unknown), put a deterministic check first in the fix, and propose changes without applying them unasked.
- **Session mode:** review the specified session or thread (default: current session) and propose environment improvements.

When another agent (such as `chief-of-staff`) asks for a JIT retro on a named thread and stretch, run it on that stretch; if the target thread is busy or finished, the asking agent runs it in thread mode via the host's thread tools.

## Steps

1. Call the Skill tool with `writing-for-agents` for steering-file style rules.
2. **Read primary sources** for the selected scope (only the friction stretch in JIT; session logs or T3 root + relevant child threads in session/thread mode). In multi-run threads, read every relevant run's user prompts and final response, check live state before calling anything open/done/current, cite sources, distinguish demonstrated failures from plausible risks, and read existing local reports before repeating research.
3. **Hunt improvement candidates** across seven lenses:
   - **Navigation:** missing pointers or hidden dependencies when finding files took too long.
   - **Automated checks:** read existing check commands (`package.json`, CI, hooks) first; unwired/broken checks or a repo with no guardrail (no pre-commit hook and no CI check) are findings.
   - **Coding standards:** mechanical violations (fixed syntax, banned API, import shape, file location) become deterministic checks first; reserve `CODING_STANDARDS.md` for genuine judgement calls the reviewer enforces.
   - **Global `AGENTS.md`:** oversized steering instructions that belong in automated checks or coding standards.
   - **Tool economy:** expensive or token-inefficient tool/CLI/MCP calls.
   - **No-ops:** steering lines that do not change model behaviour.
   - **Information access:** missing read-only visibility (teed dev logs, test DB, browser/service access).
4. **Present findings** ordered by severity. In JIT mode, output one concise RCA (timeline, evidenced root cause or unknown, contributing factors, proposed fix with a deterministic check first) without broadening scope. For plans or automation, separate observed capability from proposed architecture and verify installed commands/APIs with the smallest safe probe before recommending a durable loop.
5. **Propose an eval case for each user correction:**
   - Name the governing skill; if no skill governed it (plain factual/arithmetic slip), say so in one line and propose no case.
   - Skip if that skill's `evals/` already has a case with the same `# Source:` rule comment.
   - Draft in `references/eval-case.md` layout: sanitized user prompt, grade the wanted behaviour (not the mistake), and record `# Source: skill rule in SKILL.md, <step or section>` in `case.yaml` without dated session provenance.
   - Ask via the host's question tool (accept first). On accept, write into the skill's source directory (never a symlink or installed copy); if not writable, show the draft and stop.

## Reference

- **Implementation vs review:** implementation agents face the highest context pressure; push coding standards onto the review agent (diff-only, low context pressure) and deterministic checks.
- **Files:** keep `CLAUDE.md`/`AGENTS.md` tiny (navigation pointers only); put review rules in `CODING_STANDARDS.md` (with pointers if >1,000 lines); put deeper reference in docs or skills per `writing-for-agents`.
