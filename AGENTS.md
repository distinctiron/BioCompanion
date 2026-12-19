<!-- The Factory: everything below is how the factory's agents work here -->

# Working on Biology Companion

This repository holds a spec made with The Factory, and the app built from it ticket by
ticket (the tickets are under `.scratch/`). Build from the spec; do not invent what it
leaves open.

## Read first

1. `spec/app.ui`: the source of truth. Roles, flows (each step and the page it
   happens on) and every page, sketched. Where the other files and this one disagree,
   this one wins.
2. `spec/plan.md`: the same plan as prose: who does what, in which order.
3. `spec/architecture.md`: commitments on stack, hosting, data, access, threats,
   compliance, payments, errors and logging. Each is binding. A threat's "Verify" line
   is a test to write.
4. `spec/assumptions.md`: what was settled with the person, and what is taken as
   given. Items under "Still open" are not decided: ask before building on them.
5. `design/`: the brief (`brief.md`) and the colours and fonts (`tokens.css`) every page
   uses. There is no designed page: pages are laid out plainly, as sketched.

## How to work

- Build what your ticket asks for, test-first. A flow is done when a person in its role
  can go through every step, on the pages the plan names, from start to end: each flow
  has an end-to-end test that does exactly that.
- Use the names the spec uses for roles, pages and data.
- The sketched pages say what is on a page and where it leads, not how it looks. The colours and fonts in `design/tokens.css` say how things look. Do not copy the sketch's look.
- If the spec cannot be built as written, stop and say what is in the way instead of
  working around it.

## Checking the running app

The factory runs the app to look at its pages and to go through its flows, with no outside service and nobody to sign in by email:

- `npm run check:serve` starts the app in check mode, listening on the port in `$PORT` (3000 when it is not set), with `FACTORY_CHECK=1` set. In check mode it uses no outside service: an in-memory store or an embedded database (PGlite, SQLite) instead of the real one, emails and messages written to the log instead of sent, payments faked. It starts with seeded data: one user for each role in the plan, and enough content for every page to show what it is for.
- `GET /__check/sign-in?role=<Role>&next=<path>` signs in as the seeded user of that role (the role's name as the plan writes it) and redirects to `next`. It exists only in check mode: anywhere else it answers 404, and a test says so.
- `npm run e2e` runs the end-to-end tests in `e2e/` with `@playwright/test` 1.66.0 (that exact version: its Chromium is the one installed), Chromium only. Its config starts the app with `npm run check:serve` on `$PORT` and uses it as the base URL. The tests sign in through `/__check/sign-in` and then use the app only as a person would: they click, type and read what the pages show, never call its code or its database directly.
- `npm test` runs the other tests, and must not need the app running.

The person who asked for the app tries it inside the factory, in a frame, and points at
what they mean when they give feedback. For that:

- In check mode the app serves the file `factory/overlay.js` (written by the factory; never edit it) at `GET /__factory/overlay.js` as `text/javascript`, and every HTML page it renders loads it with `<script src="/__factory/overlay.js" defer></script>` at the end of `<body>`. Outside check mode that path answers 404 and no page loads it, and a test says so. The script does nothing unless the page is shown inside the factory.
- In check mode the app may be shown in a frame on another site: it sends no `X-Frame-Options` and no `frame-ancestors` that forbids it, and its session cookie is `SameSite=None; Secure; Partitioned` when the request came over HTTPS, so signing in still works inside the frame. Outside check mode it keeps whatever its architecture says.

## Where it runs

Agreed in the architecture review: Vercel (fra1). The factory deploys previews of the app there from the code alone, so the repository must hold what that needs:

- `vercel.json` names the framework (`"framework": "nextjs"`, say, or `null` with a `buildCommand` and `outputDirectory` for a plain Node server behind Vercel Functions), so a project made before the code still builds it.
- A preview runs in check mode: with `FACTORY_CHECK=1` set in its environment the app behaves as `npm run check:serve` does (seeded data, no outside service, sign-in by role).

## Settings and outside services

Agreed in the architecture review. The factory deploys previews of the app with real services, and the app must be ready for that from the start:

- **Neon Postgres** (database; Neon Postgres on the target): behind an interface of its own, with the real adapter and a stand-in used in check mode.
- **Vercel Blob** (storage; Vercel Blob on the target): behind an interface of its own, with the real adapter and a stand-in used in check mode.
- **Resend** (email; Resend on the target): behind an interface of its own, with the real adapter and a stand-in used in check mode.
- **Vercel AI Gateway** (other): behind an interface of its own, with the real adapter and a stand-in used in check mode.

Every setting the app reads, from the environment only:

| Setting | What it is | Secret | Its value comes from |
| --- | --- | --- | --- |
| `DATABASE_URL` | Where the database is, with its password | yes | Neon Postgres, set up by the factory |
| `BLOB_READ_WRITE_TOKEN` | The token to read and write the media store | yes | Vercel Blob, set up by the factory |
| `RESEND_API_KEY` | The key to send mail through Resend | yes | Resend, set up by the factory |
| `AI_GATEWAY_API_KEY` | The key to call the gateway when the app runs outside Vercel; on Vercel the deployment's own token is used | yes | the person |
| `SESSION_SECRET` | Signs the sign-in cookie | yes | the factory |
| `TEACHER_EMAIL` | The one teacher's email; the app sends it a link to register a passkey on first start, and recovery links if a device is lost | no | the person |

- `.env.example` lists every setting above and the factory's own (`APP_URL`, `FACTORY_PASS_KEY`), each with a comment saying what it is, and no values.
- In check mode (`FACTORY_CHECK=1`) none of them is read: each service has its stand-in.
- Outside check mode, the app refuses to start when a setting it needs is missing: it exits with a non-zero code and names every missing setting, before it listens on a port. It never falls back to a stand-in outside check mode.
- When there is a database, its schema is made and changed by migrations in the repository, run by `npm run migrate` (against `DATABASE_URL`), and run again safely when there is nothing to do. The app runs them as it starts outside check mode, so a fresh database works on the first request.
- `APP_URL` is the app's own address; when it is not set, the app takes it from the request.
- **The factory pass.** When `FACTORY_PASS_KEY` is set (on a preview, never in production), `GET /__factory/pass?pass=<pass>&next=<path>` signs the person in: the pass is `base64url(JSON {email, name, role, exp})` and a dot and `base64url(HMAC-SHA256(FACTORY_PASS_KEY, the first part))`; `exp` is in seconds since the epoch. A pass whose signature holds and that has not run out signs in the user with that email, made when missing, in that role (one of "Student", "Teacher"), and redirects to `next` (a path on the app only). A bad or old pass answers 403. Without `FACTORY_PASS_KEY` the path answers 404. It works in check mode too, when the key is set, and has tests for all three.
- **In the factory's frame.** The person tries a preview with real services inside the factory, in a frame, so when `FACTORY_PASS_KEY` is set the app does for the factory what it does in check mode, outside check mode too: it serves `/__factory/overlay.js` and loads it on every page, and it can be framed (no `X-Frame-Options`; `frame-ancestors`, if any, allows `https:`). The session cookie the pass sets is `SameSite=None; Secure; Partitioned`, so it holds in a frame on another site. Without the key (production) none of this is so.

## How the code is shaped

Design and change the code by `.claude/skills/codebase-design/SKILL.md`, and use its
words (module, interface, seam, adapter, depth) when you explain a design.

- Prefer deep modules: much behaviour behind a small interface. A flow's rules (who may
  do what, what must hold before it, what happens after) live in one module that the
  pages call, not spread over the pages.
- Put a seam where behaviour truly varies: each outside service in
  `spec/architecture.md` sits behind an interface with a real adapter and a test
  adapter. Add no abstraction for a variation nobody needs yet.
- Test through the same interface the callers use. The architecture's "Verify" lines
  are end-to-end tests through the pages, like the flows.

## Agent skills

The skills in `.claude/skills/` are how work is planned and built here: `to-spec` and
`to-tickets` for the plan, `tdd` for each ticket, `implement` or `implement-spec` to
build, `code-review` to check, `codebase-design` for the shape of the code.

### Issue tracker

Specs and tickets are markdown files under `.scratch/`. See `docs/agents/issue-tracker.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the root. See `docs/agents/domain.md`.
