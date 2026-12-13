# Saving a note

If storage is not authorized, suggest a destination and stop before writing.

See [SKILL.md](../SKILL.md) for the Class 1 and Class 2 definitions and the exact `Saved:` and `Save candidate:` output-line formats.

## Routing table

Route each Class 1 fact (and each Class 2 suggestion) to its home:

| Kind of fact | Destination |
| --- | --- |
| **Tracked work or project decision** | An issue in the user's own tracker: the repo's tracker or the cross-project tracker the host's instructions name, written with that tracker's commands. Sanitize it, because the repo may be public: no personal details, account names or local paths. Upstream or third-party trackers get a `Save candidate:` line instead. |
| **Trade-off decision or domain term** | Route through `domain-modeling` (call the Skill tool with `"domain-modeling"`) for an ADR or glossary entry. |
| **Repo-local note or convention** | An existing notes or docs location named in the repo's agent instructions (`AGENTS.md`, `CLAUDE.md`). If none is named, ask the user with the host's question tool and offer the closest existing doc first. |
| **Cross-project fact** (preference, tool or account fact, cross-repo lesson) | The cross-project agents home named in the host's instructions (for example `~/.agents`), readable by every harness. |

Harness memory is a source, not a destination: recall reads it as an Asserted source and writes its notes to the destinations above.

Match the destination's existing format and index. A folder with an index file (for example `index.md`) gets a one-line pointer to the new note there.

## Guardrails

- **Secrets:** keep secrets, credentials, tokens, passwords and personal data out of notes and issues. If the user asks to save one, refuse, state that secrets do not belong in a note, and suggest the host's secret store.
- **Verified or user-stated only:** save what the user stated or a verified supersession shows. Unverified guesses and work-in-progress speculation stay out.
- **Dedupe and supersede before writing:** search the destination for the subject first.
  - **Same fact already there:** update its date and source instead of adding a second copy.
  - **Contradicting fact:** write the new fact, and mark the old one superseded with a pointer to the new one and today's date. Keep the old text so the history of the decision survives.

## What the note holds

- The fact in one or two sentences, sanitized and in the user's words where they gave any.
- The decider: `User` for a stated decision, preference or correction, so a later search can rank it against other claims.
- The date (`YYYY-MM-DD`).
- The source: the conversation, thread or session ID, commit, issue or file that shows it.
- Why it matters, when that is not obvious, so a later reader can judge edge cases.

Then print the `Saved:` line from [SKILL.md](../SKILL.md) naming the destination path or issue URL (and, for supersession, which note was marked superseded).
