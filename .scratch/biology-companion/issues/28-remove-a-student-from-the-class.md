# 28: Remove a Student from the Class

**What to build:** The Teacher chooses a Student on the Roster and removes them after a clear warning, deleting their account and everything they stored

**Blocked by:** 01: The app's shell and check mode; 26: See who has joined; 27: My account

**Status:** ready-for-agent

- [ ] Choosing Remove shows a confirmation warning that it deletes the Student's account and everything they stored.
- [ ] Confirming deletes the account with its Attempts, Flags and Conversations, and the class figures recompute.
- [ ] Each removal writes an audit entry with when it happened.
- [ ] A Student's request to remove a Student from the Class returns 403.
- [ ] ClassRoster follows the design (Lab Morning colours, Outfit, laid out as sket

## Pages and their look

This ticket builds or changes the pages `ClassRoster`, sketched in `spec/app.ui`.

The pages must follow the design: the colours and fonts in design/tokens.css (use its custom properties, never other colours or fonts) and the brief in design/brief.md. There is no designed page: lay the pages out plainly and consistently, as sketched in spec/app.ui.

## End-to-end tests

Written in `e2e/`, test-first, going through the pages as a person would (signed in through the check sign-in), and passing:

- The flow "Remove a student from the class", as Teacher: 1. Open the class roster (page ClassRoster) 2. Choose the student and remove them (page ClassRoster) 3. Confirm that this deletes their account and everything they stored (page ClassRoster)
- The threat "One person reaching what is not theirs: a student reading another student's conversations or attempts, a student using the teacher's editing actions, the teacher pulling one student's scores or who asked a question, a student opening drafts": verify that a student's request for another student's conversation returns 404; verify that a student's request to publish, edit or delete catalog content returns 403; verify that no response to the teacher on ClassProgress, QuestionQueue or FlaggedAnswers contains a student's name, email or id; verify that a student's request for an unpublished lesson, exercise or media file returns 404; verify that a student's request to remove a student from the class returns 403; verify that a student's request for a draft lesson or exercise in preview mode returns 404, the same as without it
