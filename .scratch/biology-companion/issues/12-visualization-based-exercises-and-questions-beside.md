# 12: Visualization-based Exercises and questions beside

**What to build:** The Teacher marks the right area on an image or 3D model, or uses a video, and adds true-or-false or pick-one questions beside it. A Student points and answers

**Blocked by:** 01: The app's shell and check mode; 08: Visualization library, embedding and viewing; 10: First Exercise end to end: multiple choice

**Status:** ready-for-agent

- [ ] The Teacher marks the right area on an image or 3D model and adds questions beside it. A video gets questions beside it only.
- [ ] In a real browser, a Student clicks a spot. A click inside the marked area counts as one part, and each question beside it adds a part.
- [ ] The Exercise page's data contains no right area and no correct answers to the questions beside.
- [ ] ExerciseEditor and Exercise follow the design (Lab Morning colours, Outfit, laid out as sketched), checked at desktop and phone width.

## Pages and their look

This ticket builds or changes the pages `ExerciseEditor`, `Exercise`, sketched in `spec/app.ui`.

The pages must follow the design: the colours and fonts in design/tokens.css (use its custom properties, never other colours or fonts) and the brief in design/brief.md. There is no designed page: lay the pages out plainly and consistently, as sketched in spec/app.ui.

## End-to-end tests

Written in `e2e/`, test-first, going through the pages as a person would (signed in through the check sign-in), and passing:

- The flow "Complete an interactive exercise (accepted)", as Student: 1. Open a subject (page SubjectDetail) 2. Open a lesson or exercise (page Exercise) 3. Run the exercise (page Exercise) 4. See progress (page Progress)

## Comments

- **The shared Shell is not changed by this ticket.** The phone-width menu rules in `app/globals.css`
  and the app bar are as they were before it. Earlier rounds put a wrapping menu and a search field into
  the Shell, because the design review of ExerciseEditor and Exercise at phone width saw the menu run off
  the side; the spec review took them out as outside the ticket, and the next round put them back. They
  are out here: the wrapping menu rule is already on `factory/build` (commit 63466b1), so the built app
  has it once this branch is merged, and on this branch alone the menu scrolls sideways at phone width
  as it did before the ticket. What the app bar's search does is left open by the spec, so it is for the
  person to settle, not for this ticket.
- **Check mode: a catalog page opens on its route's placeholders.** `/catalog/[id]`,
  `/catalog/[id]/lessons/[lessonId]`, `/catalog/[id]/visualizations/[vizId]`,
  `/catalog/[id]/exercises/[exerciseId]`, `/teacher/catalog/[id]`, `/teacher/catalog/[id]/exercises/new`
  and `/teacher/catalog/[id]/exercises/[exerciseId]`, with the placeholders left in the address, show the
  seeded example: Cell Biology, its Lesson Diffusion, the picture "Particles crossing a membrane" and the
  published visualization-based Exercise "Find the channel" with its question beside. The rule is
  `exampleAddress` in `src/check/example.ts`, applied by the proxy; outside check mode a placeholder is
  "not found". Tests: `tests/check-example.test.ts`, `e2e/check-example.spec.ts`.
