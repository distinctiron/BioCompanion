# 11: Knowledge check, ordering and label the diagram

**What to build:** The Teacher writes three more Exercise types, and a Student answers them with partial credit per part

**Blocked by:** 01: The app's shell and check mode; 08: Visualization library, embedding and viewing; 10: First Exercise end to end: multiple choice

**Status:** ready-for-agent

- [ ] A Knowledge check is several quick true-or-false or pick-one questions, each one scored part.
- [ ] In an ordering Exercise, each step in its right place counts as one part.
- [ ] In label the diagram, the Teacher marks a spot on the chosen Visualization for each label. In a real browser a Student drags labels onto the spots, and each correct label counts as one part.
- [ ] For all three types, the Exercise page's data contains no correct answers, label positions or order.
- [ ] ExerciseEditor and Exercise follow the design (Lab Morning colours, Outfit, laid out as sketched), checked at desktop and phone width.

## Pages and their look

This ticket builds or changes the pages `ExerciseEditor`, `Exercise`, sketched in `spec/app.ui`.

The pages must follow the design: the colours and fonts in design/tokens.css (use its custom properties, never other colours or fonts) and the brief in design/brief.md. There is no designed page: lay the pages out plainly and consistently, as sketched in spec/app.ui.

## End-to-end tests

Written in `e2e/`, test-first, going through the pages as a person would (signed in through the check sign-in), and passing:

- The flow "Complete an interactive exercise (accepted)", as Student: 1. Open a subject (page SubjectDetail) 2. Open a lesson or exercise (page Exercise) 3. Run the exercise (page Exercise) 4. See progress (page Progress)
