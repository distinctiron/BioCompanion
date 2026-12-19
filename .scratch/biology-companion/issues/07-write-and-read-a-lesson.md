# 07: Write and read a Lesson

**What to build:** The Teacher writes a Lesson's text blocks inside a Module and publishes it. A Student opens it straight from SubjectDetail and reads it as an article

**Blocked by:** 01: The app's shell and check mode; 05: Subjects and Modules from editor to Catalog

**Status:** ready-for-agent

- [ ] The Teacher writes a Lesson's text blocks in the lesson editor, and Lesson text allows no raw HTML.
- [ ] A Published Lesson appears under its Module on SubjectDetail. Edits to a Published Lesson reach Students only after the Teacher presses Publish again.
- [ ] A Student opens a Lesson in one click from SubjectDetail. A Lesson with no Exercises shows as Done once it has been opened.
- [ ] A Student's request for a Draft Lesson returns 404.
- [ ] After switching to Dansk, Lesson content shows as the Teacher wrote it while the app's labels change.
- [ ] CatalogEditor, SubjectDetail and Lesson follow the design (Lab Morning colours, Outfit, laid out as sketched), checked at desktop and phone width.

## Pages and their look

This ticket builds or changes the pages `CatalogEditor`, `SubjectDetail`, `Lesson`, sketched in `spec/app.ui`.

The pages must follow the design: the colours and fonts in design/tokens.css (use its custom properties, never other colours or fonts) and the brief in design/brief.md. There is no designed page: lay the pages out plainly and consistently, as sketched in spec/app.ui.

## End-to-end tests

Written in `e2e/`, test-first, going through the pages as a person would (signed in through the check sign-in), and passing:

- The flow "Browse the catalog, open a subject, and open a lesson (accepted)", as Student: 1. Sign in (page Login) 2. Browse subjects (page Catalog) 3. Open a subject (page SubjectDetail) 4. Open a lesson (page Lesson)
- The flow "Build a subject in the catalog (accepted)", as Teacher: 1. Sign in (page Login) 2. Organize modules (page CatalogEditor) 3. Write the lesson text and embed content (page CatalogEditor) 4. Upload a visualization (page MediaUpload)
- The threat "One person reaching what is not theirs: a student reading another student's conversations or attempts, a student using the teacher's editing actions, the teacher pulling one student's scores or who asked a question, a student opening drafts": verify that a student's request for another student's conversation returns 404; verify that a student's request to publish, edit or delete catalog content returns 403; verify that no response to the teacher on ClassProgress, QuestionQueue or FlaggedAnswers contains a student's name, email or id; verify that a student's request for an unpublished lesson, exercise or media file returns 404; verify that a student's request to remove a student from the class returns 403; verify that a student's request for a draft lesson or exercise in preview mode returns 404, the same as without it
