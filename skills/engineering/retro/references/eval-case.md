# Eval cases for user corrections

A case is one folder under a skill's `evals/`, in the layout `claude plugin eval` reads. Write it by hand. Nothing needs installing, and the same folder runs from a terminal later.

```
<skill>/evals/<case-name>/
├── prompt.md
├── case.yaml
├── graders/
│   └── 01-<few-words>.md
└── files/            # only when the run needs input files
```

## Case name

The folder name: lowercase letters, digits and hyphens, starting with a letter, a few words on what the case checks (`asks-first-round-with-question-tool`). Do not use `files`, `results`, `mocks`, `node_modules`, `true`, `false` or `null`.

## prompt.md

A settings block, then the prompt exactly as the user would type it.

```markdown
---
tags: [<skill-name>, correction]
max_turns: 20
timeout_seconds: 600
allowed_tools: [Read, Glob, Grep, Bash, Skill]
---

<the user's request, with names, paths and other personal details removed>
```

- Use only these keys. An unknown key stops the case from loading.
- The block ends at the first `---` it meets, so keep free text out of it. Descriptions go in `case.yaml`.
- `allowed_tools` is what the run may use. Give it only what the behaviour needs. A case about asking questions needs the question tool. A case that must not change anything leaves out `Write` and `Edit`.

## case.yaml

```yaml
schema_version: "1.1"
name: <case-name, the same as the folder>
# Source: <thread or session>, message <position>, <YYYY-MM-DD>
expected_outcome: |
  <what a good result looks like, in one or more sentences>
```

- Quote `schema_version`. Unquoted, it reads as a number and the case fails to load.
- The `# Source:` comment is the record of where the case came from. Use `# Source: skill rule in SKILL.md, <step>; no correction on record` when the case comes from a rule rather than a correction.

## graders/

One file per statement, numbered so the order holds: `01-…`, `02-…`. Each statement is about the result and can be checked against it.

```markdown
---
type: llm
focus: trace
weight: 1
---

<one statement about the result, worded so a reader can check it>
```

- Word each statement about the result ("The reply asks the question through AskUserQuestion"), not about where the work was saved.
- `focus: trace` lets the judge see what the run did, not only its final message.
- A case with no grader does not load. Write at least one.
