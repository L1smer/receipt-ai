# ADR-NNN: {Short title that names the problem and the chosen solution}

<!--
HOW TO USE THIS TEMPLATE

1. Copy this file to docs/ADRs/en/ADR_NNN.md. NNN is the next free number.
   Numbers go up by one and are never reused.
2. Replace every {placeholder} and delete all comments like this one.
3. One ADR records one decision.
4. Sections marked "optional" can be deleted when they add nothing.
5. Write the Polish version in docs/ADRs/pl/ADR_NNN.md with the same number.
6. After the status is "Accepted", do not rewrite the decision. If the decision
   changes, write a new ADR and set this one to "Superseded by ADR-NNN".

Based on MADR 4.0.0 (https://adr.github.io/madr/) and Michael Nygard's
"Documenting Architecture Decisions" (2011).
-->

| Field | Value |
| --- | --- |
| **Status** | {Proposed / Accepted / Rejected / Deprecated / Superseded by ADR-NNN} |
| **Date** | {YYYY-MM-DD, the day the decision was last updated} |
| **Decision-makers** | {everyone who took part in the decision} |
| **Consulted** | {optional: people asked for their opinion, for example the course instructor} |
| **Related** | {optional: requirement, milestone, GitHub issue or other ADRs} |

## Context and Problem Statement

<!--
Two to five sentences. Describe the situation and the forces at play:
technical limits, course requirements, team skills, time. End with the question
this ADR answers. Stay neutral here: facts only, no solution yet.
-->

{Describe the situation and the problem. What question do we need to answer?}

## Decision Drivers

<!-- Optional. The criteria the options are judged by, most important first. -->

- {Driver 1, for example a course requirement}
- {Driver 2, for example a quality we need, such as offline use}
- {Driver 3, for example a constraint, such as team experience}

## Considered Options

<!-- At least two real options, all at the same level of detail. Put the chosen one first. -->

1. {Option 1}
2. {Option 2}
3. {Option 3}

## Decision Outcome

<!-- Full sentences in the active voice: "We will ...". Tie the reason to the decision drivers. -->

Chosen option: **{Option 1}**, because {the main reason, linked to the decision drivers}.

We will {what the team does as a result of this decision}.

### Consequences

<!-- What changes after this decision. List every consequence, not only the positive ones. -->

- Good, because {positive consequence}
- Good, because {positive consequence}
- Bad, because {negative consequence, and how we limit it}

### Confirmation

<!--
Optional. How we check that the decision was carried out and that it works:
a spike, a test, a code review rule, a measurement.
-->

{How we will confirm this decision.}

## Pros and Cons of the Options

<!-- Optional. Use it when the comparison is too long for the sections above. -->

### {Option 1}

{One line that describes the option, or a link to more information.}

- Good, because {argument}
- Neutral, because {argument}
- Bad, because {argument}

### {Option 2}

{One line that describes the option, or a link to more information.}

- Good, because {argument}
- Bad, because {argument}

### {Option 3}

{One line that describes the option, or a link to more information.}

- Good, because {argument}
- Bad, because {argument}

## More Information

<!--
Optional. Evidence and links: documentation, benchmarks, spike results,
related ADRs. Also say when the decision should be looked at again.
-->

- {Link or note}
- Revisit this decision when {condition}.
