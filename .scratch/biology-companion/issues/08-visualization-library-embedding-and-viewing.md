# 08: Visualization library, embedding and viewing

**What to build:** The Teacher uploads 3D models, images and videos to one shared library and places them in Lessons. A Student opens them from SubjectDetail and explores them on the Visualization page

**Blocked by:** 01: The app's shell and check mode; 02: Outside services and the Guard; 07: Write and read a Lesson

**Status:** ready-for-agent

- [ ] The Teacher uploads a GLB, PNG, JPG or MP4 file of up to 200 MB with a title into one searchable Visualization library.
- [ ] A file named .png whose contents are HTML or SVG is refused at upload.
- [ ] The Teacher places a Visualization in any number of Lessons, in the order chosen. SubjectDetail lists the Visualizations placed in the Subject's Published Lessons.
- [ ] On the Visualization page, a Student can turn and zoom a 3D model, view an image and play a video.
- [ ] A media link copied out of the app stops working after 15 minutes. A Student's request for a Visualization used only in Draft or unpublished content returns 404.
- [ ] MediaUpload, CatalogEditor, Lesson, SubjectDetail and Visualization follow the design (Lab Morning colours, Outfit, laid out as sketched), checked at desktop and phone width.

## Pages and their look

This ticket builds or changes the pages `MediaUpload`, `CatalogEditor`, `Lesson`, `SubjectDetail`, `Visualization`, sketched in `spec/app.ui`.

The pages must follow the design: the colours and fonts in design/tokens.css (use its custom properties, never other colours or fonts) and the brief in design/brief.md. There is no designed page: lay the pages out plainly and consistently, as sketched in spec/app.ui.

## End-to-end tests

Written in `e2e/`, test-first, going through the pages as a person would (signed in through the check sign-in), and passing:

- The flow "Build a subject in the catalog (accepted)", as Teacher: 1. Sign in (page Login) 2. Organize modules (page CatalogEditor) 3. Write the lesson text and embed content (page CatalogEditor) 4. Upload a visualization (page MediaUpload)
- The flow "Explore a visualization (accepted)", as Student: 1. Open a subject (page SubjectDetail) 2. View the visualization (page Visualization)
- The threat "One person reaching what is not theirs: a student reading another student's conversations or attempts, a student using the teacher's editing actions, the teacher pulling one student's scores or who asked a question, a student opening drafts": verify that a student's request for another student's conversation returns 404; verify that a student's request to publish, edit or delete catalog content returns 403; verify that no response to the teacher on ClassProgress, QuestionQueue or FlaggedAnswers contains a student's name, email or id; verify that a student's request for an unpublished lesson, exercise or media file returns 404; verify that a student's request to remove a student from the class returns 403; verify that a student's request for a draft lesson or exercise in preview mode returns 404, the same as without it
