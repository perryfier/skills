# Spec: skeptical audit and pruning of the skill set

## Problem Statement

The shipped skill set has grown by accretion. Nearly half of it does not deliver software or directly prevent a costly mistake; it routes, configures, sequences, or describes other skills. Every such skill still costs context on every session that loads skill descriptions, costs maintenance on every upstream sync, and adds a name users and agents must choose among. The set needs a skeptical audit under one standard: what does this skill do for delivered software or for preventing an expensive mistake, and what is merely machinery for managing the other skills?

## Solution

Classify every shipped skill into exactly one primary category. "Shipped" here means the set `findSkills` in `scripts/distribute/lib.mjs` installs: every bucket under `skills/` except `deprecated/` and `misc/`, so engineering, productivity, `in-progress/`, and `local/` all ship through the distribution and local-link scripts. The Claude Code plugin manifest is narrower (promoted engineering and productivity only) and does not define shipped for this audit. On this branch that set is 43 skills, including the `delivery-handoff` skill carried by the two earlier commits on this branch:

- **(a) Improves delivered software**: the skill's primary output is a change to software or its shipped artifacts.
- **(b) Prevents expensive mistakes**: the skill's primary output is a verification or decision discipline whose failure cost dwarfs the cost of running it.
- **(c) Mainly manages other skills**: the skill's primary object is other skills or the workflow machinery around them (routing, setup, sequencing, aliasing).

Category (c) receives the deepest skepticism: each (c) skill must justify its separate existence or be merged into a surviving skill, demoted out of the shipped set, or removed outright with its unique content folded into the survivor. The result is a ticket list of pruning and merge work, implemented in risk order through the normal spec, tickets, implement flow, as prepared but unmerged pull requests under shadow mode.

## User Stories

1. As an agent-session user, I want fewer skill names competing for attention, so that routing picks the right tool more reliably.
2. As a maintainer, I want every shipped skill to state what delivered software or prevented mistake it exists for, so that sync and review load stay proportional to value.
3. As a user of an alias skill, I want its behaviour preserved in the surviving skill, so that merging wrappers changes names, not outcomes.
4. As a reader of a removed skill's documentation page, I want the old URL to explain where the skill went, so links do not rot silently.
5. As the repo owner, I want pruning prepared as reviewable pull requests and merged only on my approval, so that upstream-sync consequences are decided deliberately.

## Implementation Decisions

- Classification is by primary output, not by occasional benefit. A skill that sometimes prevents a mistake but mainly sequences other skills is (c).
- Aliases and one-paragraph wrappers whose entire content is "call another skill" are (c) by construction and are merged first: they carry a name, a docs page, plugin and index entries, and sync surface for zero unique instruction.
- Merges preserve behaviour in the survivor skill; removal of a promoted skill outright keeps its docs page as an archived page naming the replacement.
- Demotion out of a promoted bucket and outright removal are different tickets with different docs consequences; the ticket list states which applies.
- Upstream-owned skills are not silently edited in place for strategy reasons; pruning a promoted skill is a fork decision recorded here, executed by removal or demotion with the index, plugin, and docs consequences done in the same change.
- Shadow mode: tickets live in this repository as local files and implementation lands as prepared draft pull requests. No public issues are filed for this audit and nothing merges without owner approval.

## Testing Decisions

- Good tests here test external behaviour: the repo's existing skill checks (frontmatter, bucket and plugin indexes, docs presence, invocation pairing) must pass after every merge or removal, exactly as they do before.
- The seam is the existing check suite plus link and reference greps: no surviving `SKILL.md`, index, or docs page may reference a removed skill as if it still ships.
- Each merge ticket is demoable on its own: the surviving skill, invoked the old wrapper's way, produces the wrapper's behaviour.

## Out of Scope

- Auditing `misc/` and `deprecated/` skills, which `findSkills` excludes and which ship nothing through distribution.
- Merging any pull request (shadow mode ends only on explicit owner approval).
- Changing the invocation model, the plugin layout, or upstream-sync mechanics.
- Rewriting surviving skills beyond folding in the removed skill's unique content.

## Further Notes

### Classification of the 43 shipped skills

Promoted engineering (a 5, b 6, c 9):

| Skill | Class | Primary output |
| --- | --- | --- |
| codebase-design | a | Deeper, more testable module interfaces in delivered code |
| improve-codebase-architecture | a | Architecture deepening opportunities applied to the code |
| tdd | a | Behaviour built test-first into delivered code |
| wizard | a | A runnable human-driven provisioning procedure |
| pr | a | The pull request artifact reviewers actually read (weak a; template-heavy) |
| code-review | b | Blocks wrong or non-conforming merges |
| diagnosing-bugs | b | Stops wrong-fix loops on hard bugs |
| domain-modeling | b | One glossary and recorded decisions instead of terminology drift |
| prototype | b | Cheaply kills wrong designs before they are built for real |
| research | b | Decisions taken on cited sources instead of assumptions |
| triage | b | Keeps unready or mis-scoped work out of the delivery pipeline |
| ask-matt | c | Routes among the other skills; duplicates the index pages |
| grill-with-docs | c | Eight-line alias: calls grilling plus domain-modeling |
| implement | c | Thin wrapper sequencing tdd, checks, commit, code-review |
| implement-spec | c | Sequences subagents through the spec and ticket machinery |
| retro | c | Reviews agent sessions to improve the environment, not the software |
| setup-matt-pocock-skills | c | Configures the other engineering skills in a repo |
| to-spec | c | Converts conversation into the tracker artifact other skills consume |
| to-tickets | c | Converts specs into tracker tickets other skills consume |
| wayfinder | c | Maintains a decision-ticket map other skills then work through |

Promoted productivity (a 0, b 3, c 4):

| Skill | Class | Primary output |
| --- | --- | --- |
| grilling | b | Stress-tests a decision before it becomes expensive to unwind |
| handoff | b | Stops context loss between sessions |
| to-questionnaire | b | Gets blocker answers asynchronously instead of guessing |
| grill-me | c | One-line alias: calls grilling |
| teach | c | Manages a learning workspace; no software or mistake-prevention primary output |
| wait-what | c | One-paragraph re-pitch instruction; a mode of an existing skill, not a skill |
| writing-for-agents | c | Documents for agents; its subject is the skill and instruction machinery itself |

Fork-local (a 0, b 4, c 3):

| Skill | Class | Primary output |
| --- | --- | --- |
| communicating | b | Prevents wrong-owner, wrong-scope, and misread briefs between agents |
| council | b | Keeps dissent on high-stakes contested decisions |
| delivery-handoff | b | Prevents unverified or stale-head handoffs between environments |
| recall | b | Stops decisions being repeated, reversed, or acted on stale |
| be-ambitious | c | Phase-boundary scope advice; manages when other work expands |
| t3-harness-setup | c | Configures and audits provider machinery around the skills |
| t3-workflows | c | Authors machinery that sequences agents and trackers (large; scripts exempt from skepticism) |

In-progress (a 2, b 1, c 6):

| Skill | Class | Primary output |
| --- | --- | --- |
| perfect-docs | a | A restructured, checked documentation site (a shipped artifact) measured against an explicit target |
| setup-ts-deep-modules | a | Enforced entry-point boundaries in the delivered TypeScript code |
| claude-handoff | b | Stops context loss between sessions, as `handoff` does, by handing off to a fresh background agent |
| chief-of-staff | c | Delegates to and sequences subagents; maintains a wiki for later sessions |
| loop-me | c | Runs a `grilling` session whose output is workflow specs other machinery then implements |
| software-factory | c | Shared language for designing agent machinery; no software or mistake-prevention primary output |
| writing-beats | c | Exploit-phase stage of the writing workflow; assembles fragments into beats for `writing-shape` |
| writing-fragments | c | Explore-phase stage of the writing workflow; mines fragments for `writing-beats` |
| writing-shape | c | Exploit-phase stage of the writing workflow; shapes beats into an article paragraph by paragraph |

For `in-progress/` skills, a (c) classification is a promotion blocker: the skill must justify a separate existence before any move into a promoted bucket, and staying in `in-progress/` is the current demoted state. That is why the audit ticket list creates no merge or removal ticket for these six; classification, not pruning, is the point for a bucket that ships through distribution but is public beta by design.

Totals: **a 7, b 14, c 22** of 43. The (c) group is the pruning pool; (a) and (b) skills are kept unless a ticket says otherwise.

The table above is the snapshot at audit time. Tickets 01 and 03 remove `grill-me`, `grill-with-docs`, and `wait-what` (all class c) into `grilling` modes, so after that merge the shipped set is 40 skills (a 7, b 14, c 19) and the plugin manifest promotes 24.

### PR 2 status (`#131` + `#132`)

- **6-skill thin-invariant pilot (`#131`):** tightened `chief-of-staff`, `software-factory`, `t3-harness-setup`, `grilling` (`FORK.md`), and `retro` to crisp thin invariants and deterministic verifiers while preserving all existing `evals/`; `t3-workflows` remains pinned to `pingdotgg/t3code` via `upstream.json` and `npm run check-upstream-sync`.
- **Orientation merge (`#131`):** merged `local/recall` into `local/catch-up` (single-thread, multi-thread, and decision-recall modes), carrying over all 14 `recall` eval cases and removing standalone `skills/local/recall/`.
- **Challenge evolution (`#132`):** evolved `local/be-ambitious` into thin, model-invoked `local/challenge` (`--ambitious` and `--skeptic` modes) with 6 eval cases (3 carried over + 3 skeptic/boundary cases).
- **Standalone & denylist (`#131` + `#133`):** `council` stays standalone Keep-Thin; reversible install-time `scripts/distribute/denylist.json` hides non-essential skills in one config edit.
