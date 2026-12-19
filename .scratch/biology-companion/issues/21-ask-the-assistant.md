# 21: Ask the Assistant

**What to build:** A Student opens the pinned Assistant on any page, asks a Question and follow-ups, and gets streamed answers, within limits and behind the Guard

**Blocked by:** 01: The app's shell and check mode; 02: Outside services and the Guard; 10: First Exercise end to end: multiple choice

**Status:** ready-for-agent

- [ ] The Assistant is pinned at the bottom of the left panel on every Student page and opens as a modal over the page, with no context picker. A line says answers come from an AI and can be wrong.
- [ ] Answers stream in, follow-ups stay in the same Conversation, and answers come in the language the Student writes in. A logged request to the model contains no Student name or email and no Answer key.
- [ ] Messages are cut at 1,000 characters and only one at a time is allowed. The 51st message from one Student in a day is refused with a clear message, and a clear paused message shows when the budget runs out.
- [ ] When the AI service is down, after two server retries, the Question stays in the chat with 'The assistant could not answer just now' and a Retry button.
- [ ] After a Guard block, a friendly reason shows, the text stays in the message field and nothing is added to the Conversation. A Question with a classmate's name and a health detail is not sent to the main model and does not appear in My questions. When the Guard is down, nothing is sent or stored.
- [ ] AssistantLauncher, AssistantModalInput and AssistantModalAnswer follow the design (Lab Morning colours, Outfit, laid out as sketched), checked at desktop and phone width.

## Pages and their look

This ticket builds or changes the pages `AssistantLauncher`, `AssistantModalInput`, `AssistantModalAnswer`, sketched in `spec/app.ui`.

The pages must follow the design: the colours and fonts in design/tokens.css (use its custom properties, never other colours or fonts) and the brief in design/brief.md. There is no designed page: lay the pages out plainly and consistently, as sketched in spec/app.ui.

## End-to-end tests

Written in `e2e/`, test-first, going through the pages as a person would (signed in through the check sign-in), and passing:

- The flow "Ask a question (accepted)", as Student: 1. Click Assistant pinned at the bottom of the left panel (page AssistantLauncher) 2. Ask a question in the modal panel (page AssistantModalInput) 3. View the instant answer in the modal (page AssistantModalAnswer) 4. Find past answers later (page Questions)
- The threat "A student, or the teacher, writes personal or special-category details (names, contact details, health, family) or abusive or off-topic text into an assistant, so it reaches the AI provider, the question history or the teacher's trends": verify that a question containing a classmate's name and a health detail is not sent to the main model and does not appear in My questions or on QuestionQueue; verify that an abusive or off-topic prompt is blocked and only the count for its category increases; verify that a blocked prompt leaves no trace of its text in the database or logs
- The threat "A signed-in student, or a script using their session, sends hundreds of assistant messages to run up the AI bill": verify that the 51st message from one student in a day is refused with a clear message
- The threat "Students' questions and progress are sent to an AI provider through the gateway, where they could be kept or reused outside the EU": verify that a logged request to the model contains no student name or email
