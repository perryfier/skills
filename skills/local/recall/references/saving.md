# Saving a note

Only on an explicit request to remember or save something ("remember that...", "save this", "note this down"). Without that request the skill reads and never writes.

## Where it goes

- **Project fact** (a decision, convention or location true of this repo): the repo's existing notes, docs or ADR location that its agent instructions name. A design decision with a real trade-off belongs in an ADR, and a term belongs in `GLOSSARY.md`: for either, call the Skill tool with "domain-modeling". With no location named, ask the user with the host's question tool (AskUserQuestion in Claude Code) and offer the closest existing doc first.
- **Cross-project fact** (a preference, a tool or account fact, a lesson that applies across repos): the cross-project agents home that the host's instructions name (for example `~/.agents`). Use the notes or ledger folder the instructions name there; with none named, ask before creating one.

Match the destination's existing format and index. A folder with an index file (`MEMORY.md`, `index.md`) gets a one-line pointer to the new note there.

## What the note holds

- The fact in one or two sentences, in the user's words where they gave any.
- The date (YYYY-MM-DD).
- The source: the conversation, thread or session ID, commit or file that shows it.
- Why it matters, when that is not obvious, so a later reader can judge edge cases.

Keep secrets, credentials, tokens and personal data out of the note. If the user asks to save one, say it does not belong in a note and suggest the host's secret store.

## Dedupe and supersession

Search the destination for the subject before writing.

- **Same fact already there**: update its date and source instead of adding a second copy.
- **Contradicting fact**: write the new fact, and mark the old one superseded with a pointer to the new one and today's date. Keep the old text, so the history of the decision survives.

Then tell the user the path you wrote and, for supersession, which note you marked.
