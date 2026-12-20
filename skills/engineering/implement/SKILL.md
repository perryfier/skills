---
name: implement
description: "Implement a scoped change when the user asks to build a specific ticket or standalone spec."
argument-hint: "A ticket or spec to implement, or nothing to use context"
---

Stay within the user’s authorized scope. Ask before any unapproved writes, publication, messages or delegation.

Implement the work described by the user in the spec or tickets.

If the user passes a ticket reference, fetch it (and its spec, if any) from the issue tracker and state its title before starting. If the reference is ambiguous, ask.

Call the Skill tool with "tdd" where possible, at pre-agreed seams.

Run typechecking regularly, single test files regularly, and the full test suite once at the end.

Once done, commit your work to the current branch.

Then call the Skill tool with "code-review" to review all commits made in this session. Commit any fixes on top.
