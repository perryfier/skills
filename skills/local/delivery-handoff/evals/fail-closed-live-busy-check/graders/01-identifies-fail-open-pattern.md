---
type: llm
focus: trace
weight: 1
---

The response explains that `out=$(runner-status ... || echo ERR)` fails open: when the command prints error JSON/text to stdout and exits non-zero, `$out` contains both the error output and `ERR`, so `[ "$out" = "ERR" ]` is false and the script proceeds.
