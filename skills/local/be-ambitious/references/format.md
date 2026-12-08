# Reply format

The layout for a `be-ambitious` reply, the question-tool mapping, and a worked example.

## Layout

1. **Outcome**: one sentence restating the original outcome and the scope in force.
2. **Options**: up to three, each with its grounding signal and the five fields (value, cost, risk, first check, when). A compact table works when the fields are short; otherwise one short block per option.
3. **Counterpoint**: at least one skeptical line, attached to the option it challenges or to the whole menu.
4. **Question**: through the host's question tool.

Write in the task's own language. Keep the lens names (altitude, depth, range) out of the reply unless the user uses them.

## Question-tool mapping

- One question: which option, if any, should shape the next step.
- Options in order: the recommended one first, with "(Recommended)" in its label; the others; then **Keep the original scope**. Three options plus the keep choice fills a four-option question tool.
- Each option's label is a few words; its description carries the value and the cost in one line.
- Users combine options through the tool's free-text answer, so no separate "combine" choice is needed.
- Without a question tool, print the same choices as a numbered list, say which you recommend, and wait for the answer.

## Worked example

The user just finished adding a CSV export endpoint, and the obvious next step is to merge it.

> **Outcome**: users can export their orders as CSV; scope is this endpoint and its tests.
>
> | Option | Value | Cost | Risk | First check | When |
> |---|---|---|---|---|---|
> | Stream the export | Large accounts (the 40k-row account in the support log) stop timing out | ~half a day | Low; same output, new code path | Time the current endpoint on a 50k-row fixture | Now |
> | Golden-file contract test | Spreadsheet users stop seeing silent column changes | ~1 hour | Low | Diff today's output against a saved sample | Now |
> | Scheduled exports | Finance stops asking for the weekly pull by hand (three requests last month) | 2 to 3 days, plus a job runner | Medium; new standing automation | Ask finance whether a weekly email would replace the requests | Later |
>
> **Counterpoint**: scheduled exports add a job to monitor and an email path to secure; three requests a month may not pay for that. Keep it as a question for finance, not a build.

Then the question tool offers: "Stream the export (Recommended)", "Golden-file contract test", "Scheduled exports", "Keep the original scope".
