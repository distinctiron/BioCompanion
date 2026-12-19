# 03: Teacher signs in with a passkey

**What to build:** The Teacher registers a passkey from a first-start email, signs in only with it, recovers by a one-time link after losing a device, and manages passkeys

**Blocked by:** 01: The app's shell and check mode; 02: Outside services and the Guard

**Status:** ready-for-agent

- [ ] On first start, the app emails the Teacher's address a link to register the first passkey. The Teacher is then urged to add a second passkey on another device.
- [ ] The Teacher account cannot be reached with any password. A sign-in attempt without a registered passkey does not reach CatalogEditor.
- [ ] A recovery link works once, fails the second time and fails after 30 minutes. Recovery requests are rate limited, and the link only lets a new passkey be registered.
- [ ] Registering or removing a passkey sends an email to the Teacher's address. After a passkey is removed, it can no longer sign in.
- [ ] Login follows the design (Lab Morning colours, Outfit, laid out as sketched), checked at desktop and phone width.

## Pages and their look

This ticket builds or changes the pages `Login`, sketched in `spec/app.ui`.

The pages must follow the design: the colours and fonts in design/tokens.css (use its custom properties, never other colours or fonts) and the brief in design/brief.md. There is no designed page: lay the pages out plainly and consistently, as sketched in spec/app.ui.

## End-to-end tests

Written in `e2e/`, test-first, going through the pages as a person would (signed in through the check sign-in), and passing:

- The threat "Taking over the one teacher account, which controls everything students see, through a phished sign-in, a stolen recovery link or a lost device": verify that the teacher account cannot be reached with any password, and a sign-in attempt without a registered passkey does not reach CatalogEditor; verify that a recovery link works once, fails the second time and fails after 30 minutes; verify that registering a new passkey sends an email to the teacher's address; verify that after a passkey is removed, it can no longer sign in
