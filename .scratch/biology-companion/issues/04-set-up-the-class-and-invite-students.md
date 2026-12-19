# 04: Set up the Class and invite Students

**What to build:** The Teacher creates the one Class, gets a Join code and Invite link to share, can reset the code and can close joining

**Blocked by:** 01: The app's shell and check mode; 02: Outside services and the Guard

**Status:** ready-for-agent

- [ ] The Teacher creates the Class with a name and a free-text Level such as '2.g'.
- [ ] InviteStudents shows an 8-character random Join code and an Invite link to copy. Invite links can be sent by email through the outside-services seam.
- [ ] Resetting the Join code gives a new code and a new Invite link.
- [ ] The Teacher can set an optional closing date for joining and use a 'Close joining now' switch.
- [ ] ClassSetup and InviteStudents follow the design (Lab Morning colours, Outfit, laid out as sketched), checked at desktop and phone width.

## Pages and their look

This ticket builds or changes the pages `ClassSetup`, `InviteStudents`, sketched in `spec/app.ui`.

The pages must follow the design: the colours and fonts in design/tokens.css (use its custom properties, never other colours or fonts) and the brief in design/brief.md. There is no designed page: lay the pages out plainly and consistently, as sketched in spec/app.ui.

## End-to-end tests

Written in `e2e/`, test-first, going through the pages as a person would (signed in through the check sign-in), and passing:

- The flow "Set up the class and invite students", as Teacher: 1. Create the class (page ClassSetup) 2. Share the join code or invite links (page InviteStudents) 3. See who has joined (page ClassRoster)
