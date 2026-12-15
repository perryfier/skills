# Spec: skeptical audit and pruning of the skill set

## Problem Statement

The shipped skill set has grown by accretion. Nearly half of it does not deliver software or directly prevent a costly mistake; it routes, configures, sequences, or describes other skills. Every such skill still costs context on every session that loads skill descriptions, costs maintenance on every upstream sync, and adds a name users and agents must choose among. The set needs a skeptical audit under one standard: what does this skill do for delivered software or for preventing an expensive mistake, and what is merely machinery for managing the other skills?

## Solution

Classify every shipped skill (promoted buckets plus Fork-local skills; `misc/` and `in-progress/` already ship nothing and are out of scope) into exactly one primary category:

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

- Auditing `misc/`, `in-progress/`, and `deprecated/` skills, which already ship nothing.
- Merging any pull request (shadow mode ends only on explicit owner approval).
- Changing the invocation model, the plugin layout, or upstream-sync mechanics.
- Rewriting surviving skills beyond folding in the removed skill's unique content.

## Further Notes

### Classification of the 34 shipped skills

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

Totals: **a 5, b 13, c 16** of 34. The (c) group is the pruning pool; (a) and (b) skills are kept unless a ticket says otherwise.
