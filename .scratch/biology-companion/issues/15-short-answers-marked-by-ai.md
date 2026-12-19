# 15: Short answers marked by AI

**What to build:** The Teacher writes one Model answer. A Student's short answer is checked by the Guard and AI-marked right, partly right or wrong, or waits as Awaiting marking when the AI is unavailable

**Blocked by:** 01: The app's shell and check mode; 02: Outside services and the Guard; 10: First Exercise end to end: multiple choice

**Status:** ready-for-agent

- [ ] The Teacher writes one Model answer for a short answer Exercise, or for a short answer question placed beside a Simulation or video.
- [ ] An answer equal to the Model answer, ignoring capitals and extra spaces, is marked right without the AI. Any other answer passes the Guard and is then marked right (1), partly right (0.5) or wrong (0), and is shown as AI-marked.
- [ ] A short answer the Guard blocks is not submitted and nothing is stored. The Student is asked to rephrase without personal details.
- [ ] When the AI or the Guard is unavailable, or the budget is used up, the Attempt is saved as Awaiting marking and counts as Done. The scheduled job marks it later, Guard first.
- [ ] The Model answer never appears in the Exercise page's data and is given to no AI except the marking model.
- [ ] ExerciseEditor, Exercise and Progress follow the design (Lab Morning colours, Outfit, laid out as sketched), checked at desktop and phone width.

## Pages and their look

This ticket builds or changes the pages `ExerciseEditor`, `Exercise`, `Progress`, sketched in `spec/app.ui`.

The pages must follow the design: the colours and fonts in design/tokens.css (use its custom properties, never other colours or fonts) and the brief in design/brief.md. There is no designed page: lay the pages out plainly and consistently, as sketched in spec/app.ui.

## End-to-end tests

Written in `e2e/`, test-first, going through the pages as a person would (signed in through the check sign-in), and passing:

- The flow "Complete an interactive exercise (accepted)", as Student: 1. Open a subject (page SubjectDetail) 2. Open a lesson or exercise (page Exercise) 3. Run the exercise (page Exercise) 4. See progress (page Progress)
