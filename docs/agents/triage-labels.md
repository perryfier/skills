# Issue Labels

The skills use exactly these 12 labels in this repo's issue tracker. `spec`, `tickets`, and `questionnaire` are not labels.

| Label role            | Label in our tracker  | Meaning                                                |
| --------------------- | --------------------- | ------------------------------------------------------ |
| Bug category          | `bug`                 | Something is broken                                    |
| Enhancement category  | `enhancement`         | A new feature or improvement                           |
| Map                   | `wayfinder:map`       | The canonical issue indexing a wayfinding effort       |
| Research ticket type  | `wayfinder:research`  | Investigate facts needed to resolve a decision         |
| Prototype ticket type | `wayfinder:prototype` | Make a prototype to answer a look or behavior question |
| Grilling ticket type  | `wayfinder:grilling`  | Resolve a decision through conversation                |
| Task ticket type      | `wayfinder:task`      | Complete prerequisite work blocking a decision         |
| Triage state          | `needs-triage`        | Maintainer needs to evaluate this issue                |
| Triage state          | `needs-info`          | Waiting on reporter for more information               |
| Triage state          | `ready-for-agent`     | Fully specified, ready for an AFK agent                |
| Triage state          | `ready-for-human`     | Requires human implementation                          |
| Triage state          | `wontfix`             | Will not be actioned                                   |

When a skill mentions a label role, use the corresponding label string from this table.

Judge every issue against [`SCOPE.md`](../../SCOPE.md) before picking a state. Rejections close as "not planned".
