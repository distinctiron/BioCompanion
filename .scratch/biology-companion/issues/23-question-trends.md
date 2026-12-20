# 23: Question trends

**What to build:** The Teacher sees Students' actual Questions grouped by Subject, Lesson and theme, with counts, never who asked

**Blocked by:** 01: The app's shell and check mode; 22: My questions and deleting a Conversation

**Status:** ready-for-agent

- [ ] Question trends groups stored Questions by the Subject and Lesson they were asked from and by theme, with how often each was asked, so themes and gaps can be explored.
- [ ] A Question containing <script> is shown literally.
- [ ] No response on QuestionQueue contains a Student's name, email or id.
- [ ] Blocked Questions never appear, and Questions from deleted or expired Conversations drop out.
- [ ] QuestionQueue follows the design (Lab Morning colours, Outfit, laid out as sketched), labelled 'Question trends', checked at desktop and phone width.

## Pages and their look

This ticket builds or changes the pages `QuestionQueue`, sketched in `spec/app.ui`.

The pages must follow the design: the colours and fonts in design/tokens.css (use its custom properties, never other colours or fonts) and the brief in design/brief.md. There is no designed page: lay the pages out plainly and consistently, as sketched in spec/app.ui.

## End-to-end tests

Written in `e2e/`, test-first, going through the pages as a person would (signed in through the check sign-in), and passing:

- The flow "Use question trends for curriculum insights (accepted)", as Teacher: 1. See the questions students ask, grouped by area (page QuestionQueue) 2. Explore grouped themes and gaps (page QuestionQueue) 3. Ask the curriculum assistant for insights (page QuestionQueue) 4. Draft a lesson from a group of questions (page QuestionQueue) 5. Edit and publish the draft lesson (page CatalogEditor)
- The threat "A student types a question built to steer the curriculum assistant, or containing script, so the teacher's draft lesson or trends page carries it": verify that a question containing <script> is shown literally on QuestionQueue; verify that a lesson drafted from questions stays Draft until the teacher presses Publish
- The threat "One person reaching what is not theirs: a student reading another student's conversations or attempts, a student using the teacher's editing actions, the teacher pulling one student's scores or who asked a question, a student opening drafts": verify that a student's request for another student's conversation returns 404; verify that a student's request to publish, edit or delete catalog content returns 403; verify that no response to the teacher on ClassProgress, QuestionQueue or FlaggedAnswers contains a student's name, email or id; verify that a student's request for an unpublished lesson, exercise or media file returns 404; verify that a student's request to remove a student from the class returns 403; verify that a student's request for a draft lesson or exercise in preview mode returns 404, the same as without it
- The threat "A student, or the teacher, writes personal or special-category details (names, contact details, health, family) or abusive or off-topic text into an assistant, so it reaches the AI provider, the question history or the teacher's trends": verify that a question containing a classmate's name and a health detail is not sent to the main model and does not appear in My questions or on QuestionQueue; verify that an abusive or off-topic prompt is blocked and only the count for its category increases; verify that a blocked prompt leaves no trace of its text in the database or logs

## Comments

### What this ticket builds, and what waits for ticket 24 (decided in review, 2026-12-20)

This ticket builds steps 1–2 of the flow "Use question trends for curriculum insights": the Teacher sees the
Questions grouped by Subject, Lesson and theme with counts, and explores themes and gaps on QuestionQueue.

**Not built here, on purpose.** Ticket 24 ("Curriculum assistant drafts a Lesson") builds the rest and is blocked
by this ticket, so none of the following belongs in ticket 23, even though the list of end-to-end tests above and
the QuestionQueue sketch in `spec/app.ui` name them:

- flow step 3 "Ask the curriculum assistant for insights": the "Curriculum insights" card on QuestionQueue;
- flow step 4 "Draft a lesson from a group of questions": the "Draft lesson from these questions" button on each
  Themes and gaps row;
- flow step 5 "Edit and publish the draft lesson": the "Draft by assistant" Lesson in CatalogEditor;
- the Verify line "a lesson drafted from questions stays Draft until the teacher presses Publish".

The spec cannot be built as this ticket's test list writes it without doing ticket 24's work first, so by AGENTS.md
("If the spec cannot be built as written, stop and say what is in the way instead of working around it") those four
are reported as waiting for ticket 24, not built. `e2e/question-trends.spec.ts` covers steps 1–2 and says so.

**For whoever reviews or fixes this ticket next.** QuestionQueue without the insights card and the draft buttons is
complete for ticket 23: do not file them as missing against the sketch, and do not add them here to satisfy the
flow's later steps. This work was added and removed four times (f1230f7 added, a10383e removed, 0acfc33 added,
d2c7122 removed, 0259432 added) because one review read the sketch and the full flow and asked for the buttons,
and the next read the tickets' split and asked for them out; nothing in the repository recorded the decision.
This comment is that record.

### The app bar's search field (decided in review, 2026-12-20)

The sketch puts a `search "Search modules"` in the app bar of QuestionQueue, as it does on most pages. The shared
app bar (`src/ui/AppBar.tsx`) has no search on any page, Student or Teacher, and no ticket or spec story says what
that field searches (the only searchable thing the spec names is the Visualization library on MediaUpload, which has
its own search). Adding an empty field here alone would invent behaviour and make QuestionQueue differ from every
other page, so it is left out. If an app-wide search is wanted, it is new work for the whole shell, not this ticket.
