# 02: Merge implement and implement-spec into one implementation skill

**What to build:** One shipped skill implements work from a spec or tickets: fetch and state the ticket, build test-first at agreed seams, run checks regularly, commit, review, and fix. The subagent-orchestrated multi-ticket variant survives as a section of the same skill (when the spec has a ticket graph), not as a second name. Two skills that both say "implement this" become one.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] The surviving skill covers both the single-ticket loop and the ticket-graph orchestration, with the choice stated as an explicit branch
- [ ] The merged-away skill is removed from its bucket, the indexes, and the plugin manifest; its docs page becomes an archived page naming the replacement
- [ ] Router and chain descriptions name one implementation step, not two
- [ ] Skill checks, frontmatter checks, lint, and the test suite pass; no shipped file references the removed name as a live skill
