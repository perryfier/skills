# Search tiers

How to search each tier, and what each one can and cannot prove. Skip a tier the host does not have; say so in the answer.

**Scope and widening:** start with the current repo, the cross-project agents home and the cross-project tracker (`perryfier/agents-home`, or the tracker named in your host instructions). Widen to other T3 projects and repos only when key terms miss locally or the question names another project. Name the project on every cross-project hit.

## 1. Conversation

Scan the current conversation first, including a compaction or resume summary. A summary records what a past turn said, not proof that it was right: confirm asserted claims with a bounded check in repo, GitHub issues and thread history before answering.

## 2. Repo

- Read the agent instructions (`AGENTS.md`, `CLAUDE.md`) for where this repo keeps decisions, notes and docs.
- Search docs and ADR folders (often `docs/`, `docs/adr/`, `.agents/adr/`) and `CHANGELOG.md` for the search terms.
- `git log --all --oneline -S '<term>'` finds commits that added or removed a string; `git log --all --grep '<term>'` searches commit messages; `git log -- <path>` gives a file's history.
- `git blame -L <start>,<end> <file>` dates a specific line and names the commit that wrote it; `git show <sha>` gives that commit's message and diff.
- A PR or issue number in a commit message leads to the forge (`gh pr view <n> -R <owner/repo>`, `gh issue view <n> -R <owner/repo> --comments`) for the discussion behind a change.

Cite a commit by short SHA and commit date, and a file by path (and line when it matters).

## 3. GitHub issues

Search tracked work and decisions directly in GitHub issues across the current repo and the cross-project tracker:

- `gh issue list -R <owner/repo> --state all --search '<terms>' --limit 20` searches open and closed issues (titles, bodies, comments) live.
- `gh search issues --repo <owner/repo> '<terms>'` searches across repos; add `--repo <other-owner/repo>` when widening to another project.
- `gh issue view <n> -R <owner/repo> --comments` reads the full issue body and comment thread before citing.

Caveats:

- Always pass `-R <owner/repo>`: in a fork clone with an `upstream` remote, `gh` without `-R` can resolve to the parent repo instead.
- Always include `--state all` in `gh issue list`: closed issues hold past decisions and reversals.
- `gh search issues` has a short indexing lag for brand-new issues and separate rate limits; use `gh issue list` when you need live state in one repo.
- Read the issue comments, not just the title or search snippet: decisions and reversals often land in comments.

Cite an issue by `<owner/repo>#<n>` and the issue or comment date, and name the project on cross-project hits.

## 4. Memory and handoffs

- The host's memory files: Claude Code keeps a per-project `memory/` folder with a `MEMORY.md` index; other hosts may keep their own. Read the index first, then the entry it points at.
- The handoff index: `handoffs/index.md` in the cross-project agents home. Each handoff starts with the time it was written; treat its machine state as historical.

A memory or handoff line is an asserted pointer written at a point in time. Cite it with its date, and confirm it against repo, issues and thread history before answering.

## 5. Agents home

Search reports and notes in the cross-project agents home that the host's instructions name (for example `~/.agents`): `grep -rIl '<term>' <agents-home>` across Markdown, then read the matches. Questions about current quota or usage are not recall: answer them with the `t3-harness-setup` skill's live `check-usage` script. Dated filenames and frontmatter give the date; otherwise use the file's last commit date or modification time and say which.

## 6. Thread and session history

Use this tier when the host gives a way to search past threads or sessions.

- **T3 Code**: `t3_thread_search` with a short query (subject, branch, PR or project) to find candidates, then `t3_thread_read` on candidates that look newer or conflicting. Search has no date filter, covers active threads by title, branch, PR, project and message text, and skips subagent threads, so "no hits" there is weak evidence. Cite the thread ID and the message date.
- **Claude Code**: past transcripts are JSONL files under the per-project folder in the Claude config directory (`projects/<project>/*.jsonl`). `grep -l '<term>'` finds the session, then read the surrounding lines. Cite the session ID (the file name) and the timestamp.
- **Other hosts**: some keep session logs on disk (Codex, Pi, Kiro and others write JSONL session files). Search them the same way when they exist, and cite file and timestamp.

Read the thread or transcript before you cite it. A search snippet alone is never the answer.
