# 06: Retire the router and setup skills into documentation

**What to build:** ask-matt and setup-matt-pocock-skills stop shipping as skills and become documentation: the router's map lives in the index pages and the retained docs-site map page, and setup becomes a documented one-time configuration procedure (tracker, labels, doc layout) in the contributing docs that skills link to. The shipped set loses its two purest managers; the information they carried remains, in the places readers already look.

**Blocked by:** 01, 02, 04, 05 (the map must describe the post-merge set; write it once, against the final names).

**Status:** ready-for-agent

- [ ] Router content preserved as documentation: one map page plus index entries that carry the when-to-use guidance
- [ ] Setup procedure preserved as a documented config step that the surviving skills' prerequisites can point at
- [ ] Both skills exit their bucket, the indexes, and the plugin manifest; both docs pages are handled per the removal rules (archived where the URL must resolve, removed where the bucket-move rule applies, stated in the change)
- [ ] No shipped skill tells the user to run a retired skill; prerequisite references point at the documentation instead
- [ ] Skill checks, frontmatter checks, lint, and the test suite pass
