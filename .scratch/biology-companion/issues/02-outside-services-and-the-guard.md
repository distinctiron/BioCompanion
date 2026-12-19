# 02: Outside services and the Guard

**What to build:** One place where the server reaches the AI Gateway, email and file storage, with the Guard in front of every AI call that carries free text, and logs and alerts that never hold Student content

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [ ] Server tests can swap the AI Gateway, email and file storage for stand-ins in one place. A small set of checks runs against the real services.
- [ ] Text the Guard blocks never reaches the main model and is never stored. Only an anonymous count for its block category increases.
- [ ] When the Guard fails or does not answer, the request is treated as unsendable and nothing reaches the main model.
- [ ] Server logs of requests, errors and AI failures never contain Question text, answers, names, emails, passwords, keys or blocked prompt text.
- [ ] Repeated AI failures, or reaching the AI Gateway spending limit, send an email alert to the Teacher.
