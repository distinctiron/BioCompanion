# 22: My questions and deleting a Conversation

**What to build:** A Student finds past Conversations later, rereads them and deletes one after confirming. Old Conversations expire

**Blocked by:** 01: The app's shell and check mode; 21: Ask the Assistant

**Status:** ready-for-agent

- [ ] My questions lists the Student's own past Conversations, and each can be reopened and reread.
- [ ] A Student deletes a Conversation after confirming, and is told this also removes its Questions from Question trends.
- [ ] A Student's request for another Student's Conversation returns 404.
- [ ] The scheduled job deletes Conversations 12 months after they took place.
- [ ] Questions follows the design (Lab Morning colours, Outfit, laid out as sketched), checked at desktop and phone width.

## Pages and their look

This ticket builds or changes the pages `Questions`, sketched in `spec/app.ui`.

The pages must follow the design: the colours and fonts in design/tokens.css (use its custom properties, never other colours or fonts) and the brief in design/brief.md. There is no designed page: lay the pages out plainly and consistently, as sketched in spec/app.ui.

## End-to-end tests

Written in `e2e/`, test-first, going through the pages as a person would (signed in through the check sign-in), and passing:

- The flow "Ask a question (accepted)", as Student: 1. Click Assistant pinned at the bottom of the left panel (page AssistantLauncher) 2. Ask a question in the modal panel (page AssistantModalInput) 3. View the instant answer in the modal (page AssistantModalAnswer) 4. Find past answers later (page Questions)
- The flow "Delete a past conversation", as Student: 1. Open My questions (page Questions) 2. Choose a conversation (page Questions) 3. Delete it and confirm (page Questions)
- The threat "One person reaching what is not theirs: a student reading another student's conversations or attempts, a student using the teacher's editing actions, the teacher pulling one student's scores or who asked a question, a student opening drafts": verify that a student's request for another student's conversation returns 404; verify that a student's request to publish, edit or delete catalog content returns 403; verify that no response to the teacher on ClassProgress, QuestionQueue or FlaggedAnswers contains a student's name, email or id; verify that a student's request for an unpublished lesson, exercise or media file returns 404; verify that a student's request to remove a student from the class returns 403; verify that a student's request for a draft lesson or exercise in preview mode returns 404, the same as without it
