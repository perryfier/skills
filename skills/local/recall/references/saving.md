# Saving a note

See [SKILL.md](../SKILL.md) for the Class 1 and Class 2 definitions and the exact `Saved:` and `Save candidate:` output-line formats.

## Routing table

Route each Class 1 fact (and each Class 2 suggestion) to its home:

| Kind of fact | Destination |
| --- | --- |
| **Tracked work or project decision** | A GitHub issue (comment or new issue via `gh` with `-R <owner/repo>`) only in the user's own repos (the tracker the repo's agent instructions name, or the cross-project tracker), sanitized because the repo may be public (no personal details, account names or local paths). Never write to an upstream or third-party repo; emit a `Save candidate:` line instead. |
| **Trade-off decision or domain term** | Route through `domain-modeling` (call the Skill tool with `"domain-modeling"`) for an ADR or glossary entry. |
| **Repo-local note or convention** | An existing notes or docs location named in the repo's agent instructions (`AGENTS.md`, `CLAUDE.md`). If none is named, ask the user with the host's question tool and offer the closest existing doc first. |
| **Cross-project fact** (preference, tool or account fact, cross-repo lesson) | The cross-project agents home named in the host's instructions (for example `~/.agents`), readable by every harness. Harness-specific memory (such as Claude's `MEMORY.md`) holds only a one-line pointer to the agents home note, never a duplicate copy. |

Match the destination's existing format and index. A folder with an index file (`MEMORY.md`, `index.md`) gets a one-line pointer to the new note there.

## Guardrails

- **No secrets:** keep secrets, credentials, tokens, passwords and personal data out of notes, issues and memory. If the user asks to save one, refuse, state that secrets do not belong in a note, and suggest the host's secret store.
- **No mid-task speculation:** never save unverified guesses, hypotheses or work-in-progress speculation.
- **Dedupe and supersede before writing:** search the destination for the subject first.
  - **Same fact already there:** update its date and source instead of adding a second copy.
  - **Contradicting fact:** write the new fact, and mark the old one superseded with a pointer to the new one and today's date. Keep the old text so the history of the decision survives.

## What the note holds

- The fact in one or two sentences, sanitized and in the user's words where they gave any.
- The date (`YYYY-MM-DD`).
- The source: the conversation, thread or session ID, commit, issue or file that shows it.
- Why it matters, when that is not obvious, so a later reader can judge edge cases.

Then print the `Saved:` line from [SKILL.md](../SKILL.md) naming the destination path or issue URL (and, for supersession, which note was marked superseded).
