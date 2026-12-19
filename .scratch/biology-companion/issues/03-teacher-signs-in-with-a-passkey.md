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

## Comments

**Open question for the person: where does the Teacher register and manage passkeys?** (2026-12-19, review of ticket 03)

The ticket and the threat "Taking over the one teacher account…" need the Teacher to register a passkey from the setup or recovery link, to add a second passkey on another device, and to remove a lost device's passkey ("the teacher can remove a lost device's passkey"). `spec/app.ui` sketches no page for any of this: Login is the only page this ticket names, and the teacher sidebar has no entry for it. Without a page, those criteria and the threat's Verify lines cannot be met, so two pages were built, laid out plainly like Login and the other teacher pages, and are **not settled**:

- **New passkey** (`/passkeys/new?link=…`, no sign-in): where a setup or recovery link leads. It only lets a new passkey be registered on this device, then points to Login.
- **Passkeys** (`/teacher/passkeys`, Teacher): lists the Teacher's passkeys (name, added, last used), removes one, adds another, and urges a second passkey while there is only one. It is reached from a **Passkeys** entry at the end of the teacher sidebar, which the sketch does not have.

To decide: should these pages be added to `spec/app.ui` as built, should passkeys be managed somewhere else (an account page for the Teacher, say, or a menu under the avatar), and should the teacher sidebar keep the Passkeys entry? Until then, the sidebar entry stays as the only way to reach the Passkeys page, marked provisional in `src/ui/Shell.tsx`.
