# 10: First Exercise end to end: multiple choice

**What to build:** The Teacher writes a multiple choice Exercise tied to a Module or Lesson and publishes it. A Student answers it, gets a server-side Score, retries, and sees Done and Progress

**Blocked by:** 01: The app's shell and check mode; 07: Write and read a Lesson

**Status:** ready-for-agent

- [ ] From CatalogEditor, the Teacher opens the Exercise editor, chooses multiple choice from the seven Exercise types, marks exactly one right option and ties the Exercise to a Module or a Lesson. Module Exercises publish on their own and Lesson Exercises with their Lesson; publish, unpublish and delete are each audited.
- [ ] A Student opens the Exercise from SubjectDetail or inside a Lesson and submits an Attempt. The Student sees the Score as a percentage and which parts were right or wrong, never the correct answer. 'Explain your reasoning' is kept for the Student only and not scored.
- [ ] The Exercise page's data contains no marked-correct option. A request carrying score=100 with wrong answers is stored as wrong.
- [ ] Retries are unlimited and the latest Attempt counts. An Exercise is Done on submit, a Lesson when all its Exercises are Done, and a Module when all its Published Lessons and its own Exercises are Done. Publishing a new item in a Module makes it not Done again.
- [ ] Progress shows the Student's own Scores and what is Done per Subject, Module and Lesson.
- [ ] ExerciseEditor, CatalogEditor, Exercise, Lesson, SubjectDetail and Progress follow the design (Lab Morning colours, Outfit, laid out as sketched), checked at desktop and phone width.

## Pages and their look

This ticket builds or changes the pages `ExerciseEditor`, `CatalogEditor`, `Exercise`, `Lesson`, `SubjectDetail`, `Progress`, sketched in `spec/app.ui`.

The pages must follow the design: the colours and fonts in design/tokens.css (use its custom properties, never other colours or fonts) and the brief in design/brief.md. There is no designed page: lay the pages out plainly and consistently, as sketched in spec/app.ui.

## End-to-end tests

Written in `e2e/`, test-first, going through the pages as a person would (signed in through the check sign-in), and passing:

- The flow "Complete an interactive exercise (accepted)", as Student: 1. Open a subject (page SubjectDetail) 2. Open a lesson or exercise (page Exercise) 3. Run the exercise (page Exercise) 4. See progress (page Progress)
- The flow "Add an interactive exercise (accepted)", as Teacher: 1. Open the catalog editor (page CatalogEditor) 2. Choose an exercise type and write it (page ExerciseEditor) 3. Tie it to a module or lesson (page ExerciseEditor) 4. Configure the chosen type's settings (page ExerciseEditor) 5. Build a simulation if that type is chosen (page SimulationBuilder) 6. Pair the exercise with questions (page ExerciseEditor)
- The threat "A student sends a full score straight to the server, or reads the correct answer from the page data or by asking the assistant": verify that the Exercise page's data contains no marked-correct option, expected answer or correct order; verify that a request carrying score=100 with wrong answers is stored as wrong
