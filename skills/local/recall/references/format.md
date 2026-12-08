# Answer format

Lead with the answer, then the evidence. Keep it short: one line per finding.

```markdown
**Answer:** <one or two sentences>

- <claim>. Source: <path, short SHA, thread or session ID>, <YYYY-MM-DD>.
- <claim>. Source: <...>, <YYYY-MM-DD>. **Stale** (<N> weeks old): <what may have changed>.

**Still exists:** <file, function or flag> checked in <where>, <present / moved to X / gone>.
**Searched:** <tiers searched, and any tier skipped because the host lacks it>.
```

When nothing turns up:

```markdown
**Not found.** Searched: conversation, repo docs and git history for "<terms>", memory and handoffs, agents home, thread history (<tool>, which skips subagent threads).
```

A guess, even a plausible one, stays out of the answer. Offer the next place a human could look instead (a person, a tool the host lacks, a PR discussion).

## Worked example

> Where did we decide to keep CI on Node 20?

```markdown
**Answer:** The repo pinned CI to Node 20 in ADR 0004, after the Node 22 test runner broke snapshot tests.

- ADR 0004 records the pin and the reason. Source: `docs/adr/0004-node-version.md`, 2026-10-02. **Stale** (9 weeks old): Node 22 may have fixed the runner since.
- The workflow still pins it. Source: `.github/workflows/ci.yml:14`, commit `a1b2c3d`, 2026-10-02.

**Still exists:** `node-version: 20` checked in `.github/workflows/ci.yml`, present.
**Searched:** conversation, repo (ADRs, git log); stopped at the repo tier.
```
