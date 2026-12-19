# 17: Flag an AI-marked short answer

**What to build:** A Student flags an AI mark they think is wrong, sees it waiting for review, and follows it on Progress

**Blocked by:** 01: The app's shell and check mode; 15: Short answers marked by AI

**Status:** ready-for-agent

- [ ] A Student flags an AI-marked short answer on the Exercise page, with an optional note, and sees that it is waiting for the Teacher's review.
- [ ] Flagging the same short answer a second time in one Attempt is refused. A right answer that matched the Model answer exactly cannot be flagged.
- [ ] Retrying the Exercise withdraws the open Flag on the earlier Attempt.
- [ ] Progress lists the Student's Flags as waiting, kept or changed.
- [ ] Exercise and Progress follow the design (Lab Morning colours, Outfit, laid out as sketched), checked at desktop and phone width.

## Pages and their look

This ticket builds or changes the pages `Exercise`, `Progress`, sketched in `spec/app.ui`.

The pages must follow the design: the colours and fonts in design/tokens.css (use its custom properties, never other colours or fonts) and the brief in design/brief.md. There is no designed page: lay the pages out plainly and consistently, as sketched in spec/app.ui.

## End-to-end tests

Written in `e2e/`, test-first, going through the pages as a person would (signed in through the check sign-in), and passing:

- The flow "Flag an AI-marked short answer", as Student: 1. See the short answer marked by AI (page Exercise) 2. Flag the mark as wrong (page Exercise) 3. See that it is waiting for the teacher's review (page Exercise) 4. See the teacher's decision on the flagged mark (page Exercise)
