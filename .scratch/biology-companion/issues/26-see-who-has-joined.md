# 26: See who has joined

**What to build:** The Teacher opens the Roster and sees who has joined the Class, without any results

**Blocked by:** 01: The app's shell and check mode; 06: Join the Class and sign in as a Student

**Status:** ready-for-agent

- [ ] ClassRoster lists joined Students with their name, join date and last active date only.
- [ ] No response on ClassRoster carries Scores, emails or Questions.
- [ ] ClassRoster follows the design (Lab Morning colours, Outfit, laid out as sketched), checked at desktop and phone width.

## Pages and their look

This ticket builds or changes the pages `ClassRoster`, sketched in `spec/app.ui`.

The pages must follow the design: the colours and fonts in design/tokens.css (use its custom properties, never other colours or fonts) and the brief in design/brief.md. There is no designed page: lay the pages out plainly and consistently, as sketched in spec/app.ui.

## End-to-end tests

Written in `e2e/`, test-first, going through the pages as a person would (signed in through the check sign-in), and passing:

- The flow "Set up the class and invite students", as Teacher: 1. Create the class (page ClassSetup) 2. Share the join code or invite links (page InviteStudents) 3. See who has joined (page ClassRoster)
