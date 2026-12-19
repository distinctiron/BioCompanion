# 16: Class progress

**What to build:** The Teacher sees class-wide figures per Subject, Lesson and Exercise and where the Class is struggling, never per Student

**Blocked by:** 01: The app's shell and check mode; 10: First Exercise end to end: multiple choice

**Status:** ready-for-agent

- [ ] For each Subject, Lesson and Exercise, ClassProgress shows average Score, share right, average completion and average retries, all from each Student's latest Attempt. Share right means the latest Attempt scored 100%.
- [ ] A figure is hidden until at least 5 distinct Students have an Attempt on the item.
- [ ] No response on ClassProgress contains a Student's name, email or id, or any per-Student row.
- [ ] The items where the Class is struggling most stand out.
- [ ] ClassProgress follows the design (Lab Morning colours, Outfit, laid out as sketched), checked at desktop and phone width.

## Pages and their look

This ticket builds or changes the pages `ClassProgress`, sketched in `spec/app.ui`.

The pages must follow the design: the colours and fonts in design/tokens.css (use its custom properties, never other colours or fonts) and the brief in design/brief.md. There is no designed page: lay the pages out plainly and consistently, as sketched in spec/app.ui.

## End-to-end tests

Written in `e2e/`, test-first, going through the pages as a person would (signed in through the check sign-in), and passing:

- The flow "See how the class is doing", as Teacher: 1. Open Class progress (page ClassProgress) 2. See where the class is struggling (page ClassProgress)
- The threat "One person reaching what is not theirs: a student reading another student's conversations or attempts, a student using the teacher's editing actions, the teacher pulling one student's scores or who asked a question, a student opening drafts": verify that a student's request for another student's conversation returns 404; verify that a student's request to publish, edit or delete catalog content returns 403; verify that no response to the teacher on ClassProgress, QuestionQueue or FlaggedAnswers contains a student's name, email or id; verify that a student's request for an unpublished lesson, exercise or media file returns 404; verify that a student's request to remove a student from the class returns 403; verify that a student's request for a draft lesson or exercise in preview mode returns 404, the same as without it
