# Search tiers

How to search each tier, and what each one can and cannot prove.

## 1. Conversation

Scan the current conversation first, including a compaction or resume summary. A summary records what a past turn said, not proof that it was right.

## 2. Repo

- Read the agent instructions (`AGENTS.md`, `CLAUDE.md`) for where this repo keeps decisions, notes and docs.
- Search docs and ADR folders (often `docs/`, `docs/adr/`, `.agents/adr/`) and `CHANGELOG.md` for the search terms.
- `git log --all --oneline -S '<term>'` finds commits that added or removed a string; `git log --all --grep '<term>'` searches commit messages; `git log -- <path>` gives a file's history.
- `git blame -L <start>,<end> <file>` dates a specific line and names the commit that wrote it; `git show <sha>` gives that commit's message and diff.
- A PR or issue number in a commit message leads to the discussion behind a change. Read it with the read command in the repo's tracker doc, or with the host's forge tool.

Cite a commit by short SHA and commit date, and a file by path (and line when it matters).

## 3. Issue tracker

Search tracked work and decisions in the issue tracker. The repo's tracker doc, named by its agent instructions, gives the search and read commands and any flags that pick the right project. Use those commands, and include closed issues: a settled decision often lives in a closed one. Search the repo's own tracker first, then the cross-project tracker your instructions name. If the repo has no tracker doc, use the tracker tool the host provides, or ask the user which tracker holds the record.

- Search open and closed items (titles, bodies, comments) for the terms. Closed items hold past decisions and reversals, so include them.
- Read the full body and comment thread of each candidate before you cite it. Decisions and reversals often land in comments, not in the title or search snippet.
- Widen to the cross-project tracker only when the terms miss the repo's tracker, or the question names another project.

Cite an item by `<project>#<n>` and the issue or comment date.

## 4. Memory and handoffs

- The host's memory files: read them as Asserted sources only, since decision recall never writes to them. Claude Code keeps a per-project memory folder with an index file; other hosts may keep their own. Read the index first, then the entry it points at.
- The handoff index: `handoffs/index.md` in the cross-project agents home. Each handoff starts with the time it was written; treat its machine state as historical.

A memory or handoff line is an asserted pointer written at a point in time; cite it with its date.

## 5. Agents home

Search reports and notes in the cross-project agents home that the host's instructions name: `grep -rIl '<term>' <agents dir>` across Markdown, then read the matches. Questions about current quota or usage need a live check, not recall: on T3 Code, answer them with the host's usage check (the `t3-harness-setup` skill's `check-usage` script where installed). Dated filenames and frontmatter give the date; otherwise use the file's last commit date or modification time and say which.

## 6. Thread and session history

Use this tier when the host gives a way to search past threads or sessions. Search with a short query (subject, branch, PR or project) to find candidates, then read the candidates that look newer or conflicting. Search has no date filter and may skip subagent threads, so "no hits" is weak evidence. Cite the thread or session ID and the message date.

Examples of host search:

- **T3 Code**: `t3_thread_search` finds candidates by title, branch, PR, project and message text; then `t3_thread_read` on each candidate.
- **Claude Code**: past transcripts are JSONL files under the per-project folder in the Claude config directory (`projects/<project>/*.jsonl`). `grep -l '<term>'` finds the session, then read the surrounding lines. Cite the session ID (the file name) and the timestamp.
- **Other hosts**: some keep session logs on disk (Codex, Pi, Kiro and others write JSONL session files). Search them the same way when they exist, and cite file and timestamp.

Read the thread or transcript before you cite it. A search snippet is a lead until you have read the passage it points at.
