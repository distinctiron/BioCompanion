<!-- Made by The Factory: made again with each build -->

# Biology Companion

This repository starts from a plan made with The Factory: roles, flows and pages agreed with the person who asked for the app, an architecture review and a design. There is no code yet.

## Where things stand

- Plan: 22 flows for 2 roles, 25 pages.
- Architecture: locked.
- Design: locked.
- Implementation plan: agreed: 28 tickets.

## What is here

- `spec/app.ui`
- `spec/plan.md`
- `spec/architecture.md`
- `spec/assumptions.md`
- `design/brief.md`
- `design/tokens.css`
- `GLOSSARY.md`
- `docs/adr/0001-teacher-sees-only-class-wide-figures.md`
- `docs/adr/0002-one-teacher-one-class.md`
- `docs/adr/0003-teacher-signs-in-with-passkeys-only.md`
- `docs/adr/0004-short-answers-marked-by-ai-against-a-model-answer.md`
- `.scratch/biology-companion/spec.md`
- `.scratch/biology-companion/issues/01-the-apps-shell-and-check-mode.md`
- `.scratch/biology-companion/issues/02-outside-services-and-the-guard.md`
- `.scratch/biology-companion/issues/03-teacher-signs-in-with-a-passkey.md`
- `.scratch/biology-companion/issues/04-set-up-the-class-and-invite-students.md`
- `.scratch/biology-companion/issues/05-subjects-and-modules-from-editor-to-catalog.md`
- `.scratch/biology-companion/issues/06-join-the-class-and-sign-in-as-a-student.md`
- `.scratch/biology-companion/issues/07-write-and-read-a-lesson.md`
- `.scratch/biology-companion/issues/08-visualization-library-embedding-and-viewing.md`
- `.scratch/biology-companion/issues/09-delete-a-visualization-from-the-library.md`
- `.scratch/biology-companion/issues/10-first-exercise-end-to-end-multiple-choice.md`
- `.scratch/biology-companion/issues/11-knowledge-check-ordering-and-label-the-diagram.md`
- `.scratch/biology-companion/issues/12-visualization-based-exercises-and-questions-beside.md`
- `.scratch/biology-companion/issues/13-simulations-run-in-a-locked-frame.md`
- `.scratch/biology-companion/issues/14-build-a-simulation-with-the-simulation-assistant.md`
- `.scratch/biology-companion/issues/15-short-answers-marked-by-ai.md`
- `.scratch/biology-companion/issues/16-class-progress.md`
- `.scratch/biology-companion/issues/17-flag-an-ai-marked-short-answer.md`
- `.scratch/biology-companion/issues/18-review-flagged-short-answers.md`
- `.scratch/biology-companion/issues/19-re-mark-earlier-attempts-after-a-correction.md`
- `.scratch/biology-companion/issues/20-preview-as-a-student.md`
- `.scratch/biology-companion/issues/21-ask-the-assistant.md`
- `.scratch/biology-companion/issues/22-my-questions-and-deleting-a-conversation.md`
- `.scratch/biology-companion/issues/23-question-trends.md`
- `.scratch/biology-companion/issues/24-curriculum-assistant-drafts-a-lesson.md`
- `.scratch/biology-companion/issues/25-unpublish-or-delete-a-subject-lesson-or-exercise.md`
- `.scratch/biology-companion/issues/26-see-who-has-joined.md`
- `.scratch/biology-companion/issues/27-my-account.md`
- `.scratch/biology-companion/issues/28-remove-a-student-from-the-class.md`
- `.scratch/biology-companion/build.md`
- `AGENTS.md`: how coding agents are to work from the spec
- `.claude/skills/`: the skills the agents work by
- `docs/agents/`: where those skills keep tickets, the glossary and decisions

## Running it

- `npm run check:serve`: builds and starts the app in check mode on `$PORT` (3000 when unset): PGlite in memory, seeded people (Teacher Mette Lund, Students Ana Jensen and Oliver Nielsen), emails written to the log, stand-ins for Blob and the AI Gateway.
- `/__check/sign-in?role=Student|Teacher&next=/path` signs in as the seeded person of that role (check mode only).
- `/__check/global-error` makes the shared layout fail on purpose, so the page that stands in for it (`app/global-error.tsx`) can be seen (check mode only; it answers 500, as a real failure does). That page has no address of its own: `/` never shows it.
- `npm test`: server tests (vitest), no app needed. `npm run e2e`: Playwright, Chromium, starts the app itself.
- `npm run migrate`: applies `migrations/*.sql` to `DATABASE_URL`; `npm start` checks every setting and migrates before listening.
