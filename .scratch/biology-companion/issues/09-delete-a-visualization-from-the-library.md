# 09: Delete a Visualization from the library

**What to build:** The Teacher finds a Visualization, sees which Lessons use it, and deletes it after confirming

**Blocked by:** 01: The app's shell and check mode; 08: Visualization library, embedding and viewing

**Status:** ready-for-agent

- [ ] The Teacher finds a Visualization by searching the library, chooses Delete, and sees the Lessons where it is used.
- [ ] Confirming removes the Visualization from those Lessons and deletes the file. Students no longer see it anywhere.
- [ ] Each deletion writes an audit entry with the item and time.
- [ ] MediaUpload follows the design (Lab Morning colours, Outfit, laid out as sketched), checked at desktop and phone width.

## Pages and their look

This ticket builds or changes the pages `MediaUpload`, sketched in `spec/app.ui`.

The pages must follow the design: the colours and fonts in design/tokens.css (use its custom properties, never other colours or fonts) and the brief in design/brief.md. There is no designed page: lay the pages out plainly and consistently, as sketched in spec/app.ui.

## End-to-end tests

Written in `e2e/`, test-first, going through the pages as a person would (signed in through the check sign-in), and passing:

- The flow "Delete a visualization from the library", as Teacher: 1. Find the visualization in the library (page MediaUpload) 2. Choose to delete it (page MediaUpload) 3. See the lessons where it is used and confirm (page MediaUpload)
