# 01: The app's shell and check mode

**What to build:** The first thing anyone sees: the Login page standing in the design, with the Student and Teacher shells behind it, seeded people to sign in as, and labels in English or Dansk

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] In check mode, a seeded Teacher and seeded Students sign in through the check sign-in and land on their own start page. Outside check mode the check sign-in does not exist.
- [ ] Every Student page has the left panel with its menu items, and a place for the Assistant pinned to the bottom of the viewport, apart from the items. Teacher pages have the teacher menu.
- [ ] Each person can switch the app's labels between English and Dansk, and the labels change at once.
- [ ] A page that fails to load or save shows a friendly message in the chosen language with a Try again button, and what was typed is kept.
- [ ] The end-to-end setup can sign in as either role and drive the pages in a real browser.
- [ ] Login follows the design (the stylised plant logo, the Lab Morning colours and the Outfit font, laid out as sketched), checked at desktop and phone width.

## Foundation

Every page and test of the app stands on this ticket. Besides what it asks, it sets up:

- the look for the whole app: a shared layout and stylesheet every page uses, loading `design/tokens.css` and the fonts it names;
- the check mode (`npm run check:serve`), the check sign-in (`/__check/sign-in`, 404 outside check mode) and seeded data with one user per role;
- the end-to-end tests (`npm run e2e`, `@playwright/test` 1.66.0), with one test that signs in as each role and sees its first page;
- the factory's script in check mode: `/__factory/overlay.js` serving `factory/overlay.js`, loaded by every page, and the app framable in check mode (AGENTS.md, "Checking the running app"), with a test that the path answers 404 outside check mode;
- every setting the app reads (`DATABASE_URL`, `BLOB_READ_WRITE_TOKEN`, `RESEND_API_KEY`, `AI_GATEWAY_API_KEY`, `SESSION_SECRET`, `TEACHER_EMAIL`) in `.env.example`, read from the environment only, with a refusal to start outside check mode when one is missing;
- each outside service (Neon Postgres, Vercel Blob, Resend, Vercel AI Gateway) behind an interface, with the real adapter and the stand-in check mode uses;
- migrations for the database, run by `npm run migrate` and as the app starts outside check mode;
- the factory pass (AGENTS.md, "Settings and outside services"), with its tests;
- what it needs to be deployed to Vercel (fra1) (AGENTS.md, "Where it runs"): `vercel.json`.

As AGENTS.md says under "Checking the running app".

## Pages and their look

This ticket builds or changes the pages `Login`, sketched in `spec/app.ui`.

The pages must follow the design: the colours and fonts in design/tokens.css (use its custom properties, never other colours or fonts) and the brief in design/brief.md. There is no designed page: lay the pages out plainly and consistently, as sketched in spec/app.ui.
