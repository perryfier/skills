# 01: Merge the grill aliases into grilling

**What to build:** The two alias wrapper skills are gone as separate shipped skills, and their behaviour is reachable through the surviving skills: the plain relentless interview through grilling, and the with-docs variant (interview plus glossary and ADR capture) as a named mode of grilling that also calls domain-modeling. Nothing a user could do with the aliases is lost; two names, two docs entries, and two plugin entries are.

**Blocked by:** None (can start immediately).

**Status:** implemented in the stacked alias-merge pull request (unmerged, shadow mode)

- [x] grilling documents the with-docs variant and invokes domain-modeling in that mode
- [x] Both alias skills are removed from their buckets, the top-level and bucket indexes, and the plugin manifest
- [x] Their docs pages remain as archived pages naming the replacement, per the docs rules for a skill removed outright
- [x] The router and any other shipped skill no longer route to the aliases
- [x] Skill checks, frontmatter checks, lint, and the test suite pass; no shipped file references the removed names as live skills
