# Member brief

Every member gets the same frozen question and evidence pack. Only the angle, the provider and model, and the ceiling differ between briefs.

## Angles

Pick one per seat. The first three are the default council.

- **Proposer**: builds the strongest case for the option the evidence best supports.
- **Critic**: hunts the failure modes, hidden costs and weakest assumptions in the leading option.
- **Evidence**: checks what the pack actually proves, flags stale or missing facts, and separates published facts, observed state, estimates and inference.
- **Executor** (4th seat): asks what doing it costs in practice, what happens first, and what is hard to reverse.
- **Outsider** (5th seat): reads the question cold and flags framing, jargon and assumptions the others share.
- **Domain seat**: replaces the executor or outsider only when the frame names an uncertainty that needs that expertise.

## Brief template

Fill the brackets and send it as the member's whole prompt. The member starts with a fresh context window, so the brief carries everything it needs.

```
You are one member of a council. Other members answer the same question
independently; you will not see them.

Angle: <angle and its duty, from the list above>

Question (frozen, do not reframe it):
<the frozen question, including the options>

Evidence pack:
<each item with its source and observed-at time>

Out of scope: <list>

Rules:
- Argue from your angle. Cite a source for every claim (file, URL, or
  command plus its output). Mark anything unsourced as inference.
- You may read the evidence pack and run up to <N> read-only lookups.
  Start no subagents and make no changes.
- Quota ceiling: <effort level and turn or tool-call cap>.
- Stop when every field below is filled, or when the ceiling is reached;
  then return what you have and say which fields are incomplete.

Return exactly this:
Position: <the option you back, in one or two sentences>
Evidence: <bullets, each claim with its source>
Confidence: high | medium | low, and why
What would change my mind: <the specific fact or result that would flip
your position>
```

## Critique prompt

Use only in the optional critique round, sent to each member as a fresh subagent with its original brief plus:

```
Here are the council's positions, anonymised and shuffled as A, B, C...:
<positions>

In under 200 words: name the strongest position and why, the weakest
claim (quote it and say what evidence it lacks), and anything every
position missed. Cite sources for any new claim. Keep or change your
own position, and say which.
```
