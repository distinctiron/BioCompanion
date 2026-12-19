# 18: Review Flagged short answers

**What to build:** The Teacher sees a count of waiting Flags, reads each one without knowing who wrote it, and keeps or changes the mark once. The Student sees the outcome

**Blocked by:** 01: The app's shell and check mode; 16: Class progress; 17: Flag an AI-marked short answer

**Status:** ready-for-agent

- [ ] The teacher menu shows a count of the Flags still waiting.
- [ ] FlaggedAnswers shows the question, the Model answer, the Student's answer, the AI's mark and the note. No response on it contains a Student's name, email or id.
- [ ] The Teacher keeps or changes the mark with a comment. The decision is recorded once and is final.
- [ ] Changing a flagged mark from 0 of 2 to 2 of 2 updates the Student's Score and the class average. The Student sees the decision and the comment on the Exercise page and on Progress.
- [ ] FlaggedAnswers and Exercise follow the design (Lab Morning colours, Outfit, laid out as sketched), checked at desktop and phone width.

## Pages and their look

This ticket builds or changes the pages `FlaggedAnswers`, `Exercise`, sketched in `spec/app.ui`.

The pages must follow the design: the colours and fonts in design/tokens.css (use its custom properties, never other colours or fonts) and the brief in design/brief.md. There is no designed page: lay the pages out plainly and consistently, as sketched in spec/app.ui.

## End-to-end tests

Written in `e2e/`, test-first, going through the pages as a person would (signed in through the check sign-in), and passing:

- The flow "Review flagged short answers", as Teacher: 1. Open the flagged answers (page FlaggedAnswers) 2. Read a flagged answer without the student's name (page FlaggedAnswers) 3. Keep or change the mark (page FlaggedAnswers)
- The flow "Flag an AI-marked short answer", as Student: 1. See the short answer marked by AI (page Exercise) 2. Flag the mark as wrong (page Exercise) 3. See that it is waiting for the teacher's review (page Exercise) 4. See the teacher's decision on the flagged mark (page Exercise)
- The threat "One person reaching what is not theirs: a student reading another student's conversations or attempts, a student using the teacher's editing actions, the teacher pulling one student's scores or who asked a question, a student opening drafts": verify that a student's request for another student's conversation returns 404; verify that a student's request to publish, edit or delete catalog content returns 403; verify that no response to the teacher on ClassProgress, QuestionQueue or FlaggedAnswers contains a student's name, email or id; verify that a student's request for an unpublished lesson, exercise or media file returns 404; verify that a student's request to remove a student from the class returns 403; verify that a student's request for a draft lesson or exercise in preview mode returns 404, the same as without it
