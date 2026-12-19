# 20: Preview as a Student

**What to build:** The Teacher opens a Lesson or Exercise, Drafts included, and tries it on the Student pages with nothing saved or counted

**Blocked by:** 01: The app's shell and check mode; 10: First Exercise end to end: multiple choice

**Status:** ready-for-agent

- [ ] From CatalogEditor, the Teacher presses Preview on a Lesson or Exercise, including a Draft, and sees its working version on the Lesson or Exercise page.
- [ ] Answers in Preview are scored, but completing an Exercise leaves Class progress figures and attempt counts unchanged.
- [ ] A Draft Lesson opened in Preview stays Draft and is still hidden from Students.
- [ ] A Student's request for a Draft Lesson or Exercise in Preview mode returns 404, the same as without it.
- [ ] CatalogEditor, Lesson and Exercise follow the design (Lab Morning colours, Outfit, laid out as sketched), checked at desktop and phone width.

## Pages and their look

This ticket builds or changes the pages `CatalogEditor`, `Lesson`, `Exercise`, sketched in `spec/app.ui`.

The pages must follow the design: the colours and fonts in design/tokens.css (use its custom properties, never other colours or fonts) and the brief in design/brief.md. There is no designed page: lay the pages out plainly and consistently, as sketched in spec/app.ui.

## End-to-end tests

Written in `e2e/`, test-first, going through the pages as a person would (signed in through the check sign-in), and passing:

- The flow "Preview content as a student", as Teacher: 1. Open a lesson or exercise, including a draft (page CatalogEditor) 2. Press Preview (page CatalogEditor) 3. Try the lesson as a student would, nothing saved or counted (page Lesson) 4. Try the exercise as a student would, nothing saved or counted in Class progress (page Exercise)
- The threat "One person reaching what is not theirs: a student reading another student's conversations or attempts, a student using the teacher's editing actions, the teacher pulling one student's scores or who asked a question, a student opening drafts": verify that a student's request for another student's conversation returns 404; verify that a student's request to publish, edit or delete catalog content returns 403; verify that no response to the teacher on ClassProgress, QuestionQueue or FlaggedAnswers contains a student's name, email or id; verify that a student's request for an unpublished lesson, exercise or media file returns 404; verify that a student's request to remove a student from the class returns 403; verify that a student's request for a draft lesson or exercise in preview mode returns 404, the same as without it
