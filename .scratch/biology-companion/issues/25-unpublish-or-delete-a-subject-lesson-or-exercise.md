# 25: Unpublish or delete a Subject, Lesson or Exercise

**What to build:** The Teacher finds an item in CatalogEditor and unpublishes or deletes it. Students' progress is kept or removed by the agreed rules

**Blocked by:** 01: The app's shell and check mode; 10: First Exercise end to end: multiple choice; 23: Question trends

**Status:** ready-for-agent

- [ ] Unpublishing a Subject removes it from Students' Catalog at once and adds an audit entry with the item and time.
- [ ] A Student's progress in an unpublished Subject is still there after it is republished.
- [ ] Deleting a Subject removes its Lessons, Exercises and Students' progress on it. Students' Conversations about it stay in My questions, and its Questions drop out of Question trends.
- [ ] Unpublishing and deleting a single Lesson or Exercise behave the same way, and each is audited.
- [ ] CatalogEditor follows the design (Lab Morning colours, Outfit, laid out as sketched), checked at desktop and phone width.

## Pages and their look

This ticket builds or changes the pages `CatalogEditor`, sketched in `spec/app.ui`.

The pages must follow the design: the colours and fonts in design/tokens.css (use its custom properties, never other colours or fonts) and the brief in design/brief.md. There is no designed page: lay the pages out plainly and consistently, as sketched in spec/app.ui.

## End-to-end tests

Written in `e2e/`, test-first, going through the pages as a person would (signed in through the check sign-in), and passing:

- The flow "Remove or unpublish a subject", as Teacher: 1. Find the subject (page CatalogEditor) 2. Unpublish or delete it (page CatalogEditor)
