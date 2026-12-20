# 29. Generation studio (Milestone 1)

Status: resolved

Builds the page `GenerationStudio` and its three flows in spec/plan.md: "Generate a visualization with the
assistant", "Generate an interactive exercise with the assistant" and "Give feedback on the prototype".
No earlier ticket built it (see #13's note on the student preview's Verify line).

## What it does

- `/studio`, no sign-in, served only to requests from the computer the app runs on (scripts/local-server.ts
  refuses others with 403), and not found on Vercel (src/studio-access.ts).
- The assistant (through the Guard, use `studio`) drafts the chosen kind as code for the locked Simulation frame;
  the student preview runs it and saves nothing. Approve draft is refused unless the accuracy box is ticked;
  a change makes the draft unapproved again. Approved drafts are listed in the studio and reopen there; nothing
  goes to the catalog. Rating and feedback are stored per draft (migration 20261220_29_generation_studio.sql).

## Tests

- tests/studio.test.ts, tests/local-server.test.ts, tests/no-gateway-key.test.ts
- e2e/generation-studio.spec.ts: the three flows and the Verify lines "A request to the studio from another
  machine on the network is refused", "In GenerationStudio's student preview, generated code that calls fetch to
  an outside address is blocked", "A draft that has not been approved cannot be placed in the catalog or
  published", "Approve draft is refused while the accuracy checkbox is unticked", and the page half of "The
  repository contains no AI Gateway key, and the studio page's data and scripts contain no key".
- "The deployed app returns 404 for GenerationStudio" is tested in tests/studio.test.ts (studioOpen on Vercel):
  the end-to-end tests run the local server, not a deployment.
