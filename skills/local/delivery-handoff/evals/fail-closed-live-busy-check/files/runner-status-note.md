# Runner status CLI note

When `runner-status` times out or loses connectivity, it exits non-zero (exit code 1) **and** writes JSON error details to stdout, for example:

```json
{"error":"timeout","runner":"runner-east-2"}
```
