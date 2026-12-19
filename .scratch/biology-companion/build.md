# Building Biology Companion

28 tickets in 8 waves. Every ticket in a wave can be built at the same time once the waves before it are done.

- Wave 1: 01, 02
- Wave 2: 03, 04, 05
- Wave 3: 06, 07
- Wave 4: 08, 10, 26
- Wave 5: 09, 11, 12, 15, 16, 20, 21
- Wave 6: 13, 17, 22
- Wave 7: 14, 18, 23, 27
- Wave 8: 19, 24, 25, 28

Critical path: 01 → 05 → 07 → 10 → 15 → 17 → 18 → 19

## Models

Chosen per ticket for the estimate by the decision model typesafe-ai/jev, from typed questions answered with probabilities; when it is unsure between two models the stronger one builds. A floor holds beneath it: where it judges a mistake could cost money, expose secrets or lose data for good, Opus; access, personal data or concurrency, never Haiku. During the build the decision model chooses again for every worker (builder, reviewers, fixer, merger) as it starts, from what that worker faces.

| Ticket | Model | Effort | Size | Estimate | Why |
|---|---|---|---|---|---|
| 01 | Sonnet 5.5 | high | l | $13 | Sonnet 93%, Opus 6%, Haiku 1% |
| 02 | Opus 5.5 | high | l | $26 | A mistake here could cost money, expose secrets or lose data for good, which is always built with Opus. |
| 03 | Opus 5.5 | high | m | $8.16 | A mistake here could cost money, expose secrets or lose data for good, which is always built with Opus. |
| 04 | Sonnet 5.5 | medium | m | $3.31 | Sonnet 98%, Opus 1%, Haiku 1% |
| 05 | Sonnet 5.5 | medium | m | $3.31 | Sonnet 98%, Opus 2%, Haiku 0% |
| 06 | Sonnet 5.5 | high | m | $4.08 | Sonnet 94%, Opus 6%, Haiku 0% |
| 07 | Sonnet 5.5 | medium | m | $3.31 | Sonnet 98%, Opus 2%, Haiku 0% |
| 08 | Sonnet 5.5 | high | m | $4.08 | Sonnet 91%, Opus 9%, Haiku 0% |
| 09 | Opus 5.5 | medium | m | $6.62 | A mistake here could cost money, expose secrets or lose data for good, which is always built with Opus. |
| 10 | Sonnet 5.5 | high | m | $4.08 | Sonnet 92%, Opus 8%, Haiku 0% |
| 11 | Sonnet 5.5 | medium | m | $3.31 | Sonnet 95%, Opus 5%, Haiku 0% |
| 12 | Sonnet 5.5 | medium | m | $3.31 | Sonnet 95%, Opus 4%, Haiku 1% |
| 13 | Sonnet 5.5 | high | m | $4.08 | Sonnet 87%, Opus 12%, Haiku 1% |
| 14 | Sonnet 5.5 | medium | m | $3.31 | Sonnet 93%, Opus 6%, Haiku 1% |
| 15 | Sonnet 5.5 | high | m | $4.08 | Sonnet 91%, Opus 8%, Haiku 1% |
| 16 | Sonnet 5.5 | medium | m | $3.31 | Sonnet 95%, Opus 4%, Haiku 1% |
| 17 | Sonnet 5.5 | high | m | $4.08 | Sonnet 98%, Opus 1%, Haiku 1% |
| 18 | Sonnet 5.5 | medium | m | $3.31 | Sonnet 96%, Opus 3%, Haiku 1% |
| 19 | Sonnet 5.5 | high | m | $4.08 | Sonnet 89%, Opus 10%, Haiku 1% |
| 20 | Sonnet 5.5 | high | m | $4.08 | Sonnet 97%, Opus 2%, Haiku 1% |
| 21 | Sonnet 5.5 | high | m | $4.08 | Sonnet 89%, Opus 11%, Haiku 0% |
| 22 | Opus 5.5 | medium | m | $6.62 | A mistake here could cost money, expose secrets or lose data for good, which is always built with Opus. |
| 23 | Sonnet 5.5 | high | m | $4.08 | Sonnet 95%, Opus 4%, Haiku 1% |
| 24 | Sonnet 5.5 | medium | m | $3.31 | Sonnet 95%, Opus 4%, Haiku 1% |
| 25 | Opus 5.5 | high | m | $8.16 | A mistake here could cost money, expose secrets or lose data for good, which is always built with Opus. |
| 26 | Sonnet 5.5 | medium | m | $3.31 | Sonnet 85%, Haiku 15%, Opus 0% |
| 27 | Opus 5.5 | medium | m | $6.62 | A mistake here could cost money, expose secrets or lose data for good, which is always built with Opus. |
| 28 | Opus 5.5 | medium | m | $6.62 | A mistake here could cost money, expose secrets or lose data for good, which is always built with Opus. |

## Estimate

$155 (likely $101 to $248), about 119.9M tokens. The figures are calibrated by 7 tickets from 4 real builds, which cost $4.53 against $5.95 estimated before they started (76%).
