# 24: Curriculum assistant drafts a Lesson

**What to build:** The Teacher asks the Curriculum assistant for insights and has it draft a Lesson with suggested Exercises from a group of Questions, then edits and publishes it in CatalogEditor

**Blocked by:** 01: The app's shell and check mode; 23: Question trends

**Status:** ready-for-agent

- [ ] The Teacher asks the Curriculum assistant for insights. It receives Questions marked as quoted Student text, the Teacher's prompts pass the Guard, and a line says answers come from an AI and can be wrong.
- [ ] Drafting from a group of Questions creates a Draft Lesson, with Draft suggested Exercises, in the Subject and Module the Questions came from.
- [ ] A Lesson drafted from Questions stays Draft until the Teacher presses Publish. In CatalogEditor the Teacher can move, edit, publish or discard it.
- [ ] QuestionQueue and CatalogEditor follow the design (Lab Morning colours, Outfit, laid out as sketched), checked at desktop and phone width.

## Pages and their look

This ticket builds or changes the pages `QuestionQueue`, `CatalogEditor`, sketched in `spec/app.ui`.

The pages must follow the design: the colours and fonts in design/tokens.css (use its custom properties, never other colours or fonts) and the brief in design/brief.md. There is no designed page: lay the pages out plainly and consistently, as sketched in spec/app.ui.

## End-to-end tests

Written in `e2e/`, test-first, going through the pages as a person would (signed in through the check sign-in), and passing:

- The flow "Use question trends for curriculum insights (accepted)", as Teacher: 1. See the questions students ask, grouped by area (page QuestionQueue) 2. Explore grouped themes and gaps (page QuestionQueue) 3. Ask the curriculum assistant for insights (page QuestionQueue) 4. Draft a lesson from a group of questions (page QuestionQueue) 5. Edit and publish the draft lesson (page CatalogEditor)
- The threat "A student types a question built to steer the curriculum assistant, or containing script, so the teacher's draft lesson or trends page carries it": verify that a question containing <script> is shown literally on QuestionQueue; verify that a lesson drafted from questions stays Draft until the teacher presses Publish
