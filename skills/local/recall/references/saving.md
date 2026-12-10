# Saving a note

Saving happens in two classes so user decisions are never lost and agent guesses are never promoted silently.

## Two classes

- **Class 1 (auto-save):** the user's own stated decisions, preferences and corrections (even when they do not say "remember" or "save this"), plus verified supersession of a stale note found during recall. Route to the right destination below, sanitize and date it, dedupe or supersede first, and output a one-line notice naming the destination (`Saved: <destination> (<short summary>).`).
- **Class 2 (save candidate):** agent inferences, patterns or lessons not explicitly stated by the user. Never auto-save them; offer each as a `Save candidate: <one-line summary> -> <suggested destination>` line so the user can decide whether to save it.

## Routing table

Route each Class 1 fact (and each Class 2 suggestion) to its home:

| Kind of fact | Destination |
| --- | --- |
| **Tracked work or project decision** | The repo's GitHub issue (comment or new issue via `gh` with `-R <owner/repo>`). |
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

Then print the one-line notice naming the destination path or issue URL and, for supersession, which note was marked superseded.
