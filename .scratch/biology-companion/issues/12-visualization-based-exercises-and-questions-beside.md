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

- **The app bar's search and the phone-width menu are changed here on purpose.** Both sit in the shared
  Shell, and both were asked for by the design review of this ticket's pages (ExerciseEditor and Exercise
  "laid out as sketched, checked at desktop and phone width"): the sketch puts `search "Search modules"`
  in ExerciseEditor's app bar and `search "Search subjects"` in Exercise's, and at phone width the menu
  was cut off at the edge on both. Earlier rounds took the menu fix out twice as "outside this ticket",
  and the design review then failed again each time. They stay: the menu rule is the one `factory/build`
  already has (from ticket 15), and the tests for both are in this ticket's own
  `e2e/visualization-exercises.spec.ts`, on ExerciseEditor and Exercise only.
- **Decided without the person, since the spec leaves it open:** what the app bar's search does. It asks
  the role's catalog page for what was typed: Catalog lists the Published Subjects whose title has it;
  CatalogEditor lists the Subjects whose title, or the name of one of whose Modules, has it. The rule is
  `matching` in `src/catalog.ts`. The label follows the sketch by page: "Search modules" on the Catalog,
  Media and Question queue pages of the Teacher, "Search subjects" everywhere else. ClassRoster's sketched
  "Search students" in the app bar is left to its own ticket (the page has "Search by name").
