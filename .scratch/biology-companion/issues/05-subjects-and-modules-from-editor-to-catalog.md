# 05: Subjects and Modules from editor to Catalog

**What to build:** The Teacher creates a Subject with Modules and publishes it. A Student then finds it on the Catalog and opens it on SubjectDetail, with Modules shown as collapsible sections

**Blocked by:** 01: The app's shell and check mode

**Status:** ready-for-agent

- [ ] The Teacher creates Subjects with a free-text Level, creates, names and orders Modules, and Publishes the Subject. Each publish writes an audit entry with the item and time.
- [ ] A Student sees every Published Subject with its Level on the Catalog. The level filter lists the Levels the Teacher typed and only narrows the list; it never stops a Subject from being opened.
- [ ] SubjectDetail shows the Subject's Modules as collapsible sections. There is no separate Module page.
- [ ] A Student's request to publish, edit or delete Catalog content returns 403. A Student's request for a Draft Subject returns 404.
- [ ] Publishing refreshes the cached Catalog pages at once.
- [ ] CatalogEditor, Catalog and SubjectDetail follow the design (Lab Morning colours, Outfit, laid out as sketched), checked at desktop and phone width.

## Pages and their look

This ticket builds or changes the pages `CatalogEditor`, `Catalog`, `SubjectDetail`, sketched in `spec/app.ui`.

The pages must follow the design: the colours and fonts in design/tokens.css (use its custom properties, never other colours or fonts) and the brief in design/brief.md. There is no designed page: lay the pages out plainly and consistently, as sketched in spec/app.ui.

## End-to-end tests

Written in `e2e/`, test-first, going through the pages as a person would (signed in through the check sign-in), and passing:

- The flow "Browse the catalog and open a subject (accepted)", as Student: 1. Sign in (page Login) 2. Browse subjects (page Catalog) 3. Open a subject (page SubjectDetail)
- The threat "One person reaching what is not theirs: a student reading another student's conversations or attempts, a student using the teacher's editing actions, the teacher pulling one student's scores or who asked a question, a student opening drafts": verify that a student's request for another student's conversation returns 404; verify that a student's request to publish, edit or delete catalog content returns 403; verify that no response to the teacher on ClassProgress, QuestionQueue or FlaggedAnswers contains a student's name, email or id; verify that a student's request for an unpublished lesson, exercise or media file returns 404; verify that a student's request to remove a student from the class returns 403; verify that a student's request for a draft lesson or exercise in preview mode returns 404, the same as without it
