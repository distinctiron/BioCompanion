# 06: Join the Class and sign in as a Student

**What to build:** A Student opens an Invite link or types the Join code, creates an account, lands on the Catalog, and can later sign in or reset a forgotten password

**Blocked by:** 01: The app's shell and check mode; 02: Outside services and the Guard; 04: Set up the Class and invite Students; 05: Subjects and Modules from editor to Catalog

**Status:** ready-for-agent

- [ ] An Invite link opens JoinClass with the Join code already filled in, and typing the code works too. A wrong, reset or closed code gives a clear message.
- [ ] SignUp creates a Student account from name, school email and password, with no email confirmation. It states that the Teacher sees Questions without names and results only inside class-wide figures, never offers teacher access, and lands on the Catalog.
- [ ] Login signs a Student in with email and password and can email a password reset link. Login has no 'Create an account' link and no 'Continue as teacher' button.
- [ ] The 21st wrong Join code from one address within an hour is refused.
- [ ] After the Join code is reset, the old Invite link shows that the code is no longer valid. Joining after the closing date, or once joining is closed, is refused.
- [ ] JoinClass, SignUp and Login follow the design (Lab Morning colours, Outfit, laid out as sketched), checked at desktop and phone width.

## Pages and their look

This ticket builds or changes the pages `JoinClass`, `SignUp`, `Login`, sketched in `spec/app.ui`.

The pages must follow the design: the colours and fonts in design/tokens.css (use its custom properties, never other colours or fonts) and the brief in design/brief.md. There is no designed page: lay the pages out plainly and consistently, as sketched in spec/app.ui.

## End-to-end tests

Written in `e2e/`, test-first, going through the pages as a person would (signed in through the check sign-in), and passing:

- The flow "Join the class", as Student: 1. Open the invite or enter the join code (page JoinClass) 2. Create an account (page SignUp) 3. Arrive at the course catalog (page Catalog)
- The threat "A class code or invite link posted online lets strangers make accounts and use the assistant on the teacher's bill": verify that the 21st wrong class code from one address in an hour is refused; verify that after the code is reset, the old invite link shows that the code is no longer valid
