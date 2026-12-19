# 27: My account

**What to build:** A Student changes language, name and password, downloads their data and deletes their account. Unused accounts are cleaned up

**Blocked by:** 01: The app's shell and check mode; 06: Join the Class and sign in as a Student; 17: Flag an AI-marked short answer; 22: My questions and deleting a Conversation

**Status:** ready-for-agent

- [ ] My account opens from the side menu on every Student page. Switching between English and Dansk changes the labels at once, the Student can correct their name and change their password, and the school email cannot be changed.
- [ ] Download gives the Student's account details, Attempts, Flags and Conversations.
- [ ] Deleting the account requires confirmation. The account's Attempts and Conversations are removed within 30 days, which the test proves by running the scheduled job.
- [ ] An account unused for 12 months gets a warning email one month before it is deleted, and is then deleted.
- [ ] MyAccount follows the design (Lab Morning colours, Outfit, laid out as sketched), checked at desktop and phone width.

## Pages and their look

This ticket builds or changes the pages `MyAccount`, sketched in `spec/app.ui`.

The pages must follow the design: the colours and fonts in design/tokens.css (use its custom properties, never other colours or fonts) and the brief in design/brief.md. There is no designed page: lay the pages out plainly and consistently, as sketched in spec/app.ui.

## End-to-end tests

Written in `e2e/`, test-first, going through the pages as a person would (signed in through the check sign-in), and passing:

- The flow "Manage my account", as Student: 1. Open My account from the side menu (page MyAccount) 2. Change the app language (page MyAccount) 3. Download my data (page MyAccount) 4. Delete my account after confirming (page MyAccount)
