# Biology Companion: architecture

Locked: agreed as a whole.

Every line is a commitment the build must honour. Where a threat has a line to verify it by, that is a test to write.

## Stack and hosting

- **Web app**: Next.js and React, server-rendered, serving both student and teacher pages (on: Vercel, region: Frankfurt (fra1))
- **Database**: Postgres for accounts, the class, the catalog, attempts and assistant conversations (on: Neon Postgres through the Vercel Marketplace, region: Frankfurt (EU))
- **File storage**: A private store for the teacher's 3D models, images and videos, uploaded and viewed through short-lived links (on: Vercel Blob, region: Frankfurt (EU))
- **AI models**: One chat model behind the student assistant, the curriculum assistant and the simulation assistant, reached through Vercel AI Gateway and called only from the server (on: Vercel AI Gateway, routed to EU-hosted or zero-data-retention providers)
- **Simulations**: The JavaScript the simulation assistant writes runs only in a locked-down frame in the browser, never on the server (on: the student's or teacher's browser)
- **Vercel, in Frankfurt (fra1), with the database and file storage in the EU, and AI calls routed to EU-hosted or zero-data-retention models** (region: fra1) [vercel] (decided with the person)
- **Neon Postgres**: Holds accounts, the class, subjects, lessons, exercises, attempts and assistant conversations (gets: everything the app stores except media files, kind: database, provision: factory)
  - Setting: DATABASE_URL
  - Your step: Accept Neon's terms for your Vercel team, and keep the database in an EU region (Frankfurt)
- **Vercel Blob**: Keeps uploaded visualizations (GLB, PNG, JPG, MP4 up to 200 MB) privately (gets: the teacher's media files and their titles, kind: storage, provision: factory)
  - Setting: BLOB_READ_WRITE_TOKEN
  - Verify: A file named .png whose contents are HTML or SVG is refused at upload
  - Verify: A media link copied out of the app stops working after 15 minutes
- **Resend**: Sends class invites, password reset links for students, and the teacher's passkey setup, recovery and new-passkey notice emails (gets: student or teacher email address, class name, kind: email, provision: factory)
  - Setting: RESEND_API_KEY
  - Your step: Install Resend on your Vercel team and accept its terms
  - Your step: A domain of your own (or your school's) to send email from, with the DNS records Resend gives; until then mail reaches only your own address
- **Vercel AI Gateway**: Routes every assistant call (student assistant, curriculum assistant, simulation builder) to a model, preferring providers that keep data in the EU or retain nothing (gets: the question text, the page it was asked from, a summary of that student's own progress, never their name or email; the teacher's simulation descriptions, kind: other, provision: person) (decided with the person)
  - Setting: AI_GATEWAY_API_KEY
  - Your step: Enable AI Gateway on your Vercel team, choose models from providers that keep data in the EU or offer zero data retention, and set a monthly spending limit on the gateway
- **SESSION_SECRET**: Signs the sign-in cookie (from: factory) [secret]
- **TEACHER_EMAIL**: The one teacher's email; the app sends it a link to register a passkey on first start, and recovery links if a device is lost (from: person)
- **Get your school's approval and a data processing agreement for storing students' accounts, results and questions, before real students sign up** (before: production) [done]
- **Move the Vercel team to the Pro plan, as Hobby is for non-commercial use only and a school app does not qualify** (before: production) [done]
- **Functions keep nothing in memory between requests, so assistant rate limits and conversation state live in the database; a school's app needs Vercel Pro, about $20 a month** (decided with the person)
- **Until your own sending domain is set up, Resend delivers only to your own address, so class invites by email wait for it**
- **Assistant answers and simulation generation must finish within the function time limit; long model replies are streamed so they are not cut off**
- **Generation studio prototype**: The Milestone 1 teacher generation module: the same Next.js app run locally, with no sign-in, calling the configured AI Gateway for drafts (on: the teacher's own computer, local only)
- **The local prototype needs an internet connection to reach the AI Gateway; running fully offline with a local model is a separate decision on model and runtime**

## Data and access

- **Student account**: Name, school email, password hash, chosen language, membership of the class (keep: until the student or the teacher deletes it) [sensitive]
  - Access: Student: only their own. Teacher: name, join date and last active on the roster, nothing else.
- **Exercise attempts and progress**: Every answer a student submits, its score, retries and lesson completion (keep: as long as the student's account exists) [sensitive]
  - Access: Student: only their own. Teacher: class-wide averages per subject, lesson and exercise, never per student; on FlaggedAnswers the flagged short answer, its AI mark and the student's note, never who wrote it.
- **Assistant conversations**: What students ask the assistant and its answers, with the page asked from; only prompts that pass the guard model are stored (keep: 12 months after the conversation, then deleted) [sensitive] (decided with the person)
  - Access: Student: only their own. Teacher and curriculum assistant: question text grouped and counted, never who asked.
- **Catalog**: Subjects, modules, lessons, exercises with their answer keys, visualizations and generated simulations (keep: until the teacher deletes them)
  - Access: Teacher: all, including drafts. Students: published items only, and never the answer keys.
- **Teacher account**: Email and the public keys of registered passkeys (keep: while the app runs) [sensitive]
  - Access: The teacher only
- **Generated drafts and prototype feedback**: Visualizations and exercises the assistant drafts in the generation studio, their approval state, the teacher's prompts, and the teacher's ratings and feedback (keep: until the teacher deletes them or the prototype is retired)
  - Access: The teacher only, on their own computer; nothing reaches students or the catalog until approved and moved there

## Threats

- **One person reaching what is not theirs: a student reading another student's conversations or attempts, a student using the teacher's editing actions, the teacher pulling one student's scores or who asked a question, a student opening drafts** (kind: access) [high]
  - Mitigation: Every read and change is checked on the server against the signed-in person and role; teacher views are built from aggregates and never carry student ids; ids are random
  - Verify: A student's request for another student's conversation returns 404
  - Verify: A student's request to publish, edit or delete catalog content returns 403
  - Verify: No response to the teacher on ClassProgress, QuestionQueue or FlaggedAnswers contains a student's name, email or id
  - Verify: A student's request for an unpublished lesson, exercise or media file returns 404
  - Verify: A student's request to remove a student from the class returns 403
  - Verify: A student's request for a draft lesson or exercise in preview mode returns 404, the same as without it
- **Taking over the one teacher account, which controls everything students see, through a phished sign-in, a stolen recovery link or a lost device** (kind: takeover, at: Login) [high] (decided with the person)
  - Mitigation: The teacher signs in only with a passkey (WebAuthn: fingerprint, face or device PIN); the teacher account has no password and no other sign-in method; the teacher is urged to register a second passkey on another device
  - Mitigation: Recovery after a lost device is by a link sent to the teacher's email: single-use, valid 30 minutes, rate limited, and it only lets a new passkey be registered; every passkey added or removed is announced by email to the teacher, and the teacher can remove a lost device's passkey
  - Verify: The teacher account cannot be reached with any password, and a sign-in attempt without a registered passkey does not reach CatalogEditor
  - Verify: A recovery link works once, fails the second time and fails after 30 minutes
  - Verify: Registering a new passkey sends an email to the teacher's address
  - Verify: After a passkey is removed, it can no longer sign in
- **Simulation code, generated by the assistant or pasted into the code box, runs in every student's browser and could read their session or send their data elsewhere** (kind: injection, at: SimulationBuilder) [high]
  - Mitigation: Simulations run in a sandboxed frame with no origin of its own and a policy that blocks all network access; the frame only exchanges slider values and results with the page
  - Verify: Simulation code that calls fetch to an outside address is blocked
  - Verify: Simulation code cannot read the app's cookie or the parent page
  - Verify: In GenerationStudio's student preview, generated code that calls fetch to an outside address is blocked
- **A student types a question built to steer the curriculum assistant, or containing script, so the teacher's draft lesson or trends page carries it** (kind: injection, at: QuestionQueue) [medium]
  - Mitigation: Questions are shown as plain text; the curriculum assistant gets them marked as quoted student text; assistant drafts never publish themselves; lesson text allows no raw HTML
  - Verify: A question containing <script> is shown literally on QuestionQueue
  - Verify: A lesson drafted from questions stays Draft until the teacher presses Publish
- **A signed-in student, or a script using their session, sends hundreds of assistant messages to run up the AI bill** (kind: denial, at: AssistantModalInput) [medium]
  - Mitigation: Each student gets 50 assistant messages a day and one at a time; messages are cut at 1,000 characters; conversations send only their last few turns to the model
  - Verify: The 51st message from one student in a day is refused with a clear message
- **A student sends a full score straight to the server, or reads the correct answer from the page data or by asking the assistant** (kind: forgery, at: Exercise) [medium]
  - Mitigation: Answer keys stay on the server; the server scores what the student submitted and ignores any score from the browser; the assistant is never given the answer key
  - Verify: The Exercise page's data contains no marked-correct option, expected answer or correct order
  - Verify: A request carrying score=100 with wrong answers is stored as wrong
- **Students' questions and progress are sent to an AI provider through the gateway, where they could be kept or reused outside the EU** (kind: theft) [medium]
  - Mitigation: The gateway routes only to models from providers that keep data in the EU or offer zero data retention and do not train on it; requests carry no name, email or account id
  - Verify: A logged request to the model contains no student name or email
- **A class code or invite link posted online lets strangers make accounts and use the assistant on the teacher's bill** (kind: abuse, at: JoinClass) [medium]
  - Mitigation: Codes have 8 random characters; code checks are limited per address; joining can close on a date; resetting the code kills old links; the teacher can remove a student from the roster
  - Verify: The 21st wrong class code from one address in an hour is refused
  - Verify: After the code is reset, the old invite link shows that the code is no longer valid
- **A student, or the teacher, writes personal or special-category details (names, contact details, health, family) or abusive or off-topic text into an assistant, so it reaches the AI provider, the question history or the teacher's trends** (kind: abuse, at: AssistantModalInput) [high]
  - Mitigation: Every prompt to the student assistant, curriculum assistant, simulation builder and the generation studio's assistant is first checked by a guard model through Vercel AI Gateway; a blocked prompt never reaches the main model, is not stored and never appears on QuestionQueue; only an anonymous count per block category is logged
  - Verify: A question containing a classmate's name and a health detail is not sent to the main model and does not appear in My questions or on QuestionQueue
  - Verify: An abusive or off-topic prompt is blocked and only the count for its category increases
  - Verify: A blocked prompt leaves no trace of its text in the database or logs
- **The generation studio has no sign-in, so if it were reachable from the network anyone could generate content on the teacher's AI bill or push drafts toward the catalog** (kind: denial, at: GenerationStudio) [high]
  - Mitigation: The studio listens only on the local machine and is left out of the deployed build; the AI Gateway's monthly spending limit applies to its calls too
  - Verify: A request to the studio from another machine on the network is refused
  - Verify: The deployed app returns 404 for GenerationStudio
- **The AI Gateway key the local prototype needs ends up in the repository or in the browser** (kind: secrets, at: GenerationStudio) [medium]
  - Mitigation: The key is kept in a local environment file that is ignored by version control, and gateway calls are made only from the local server, never from the page
  - Verify: The repository contains no AI Gateway key, and the studio page's data and scripts contain no key

## Compliance

- **GDPR**: The app holds accounts, school results and free-text questions of students in Denmark, many of them children
  - Rule: Data stays in the EU or is not retained by the AI provider, and Vercel and the AI providers are bound by data processing agreements as processors
  - Rule: Sign-up tells students the teacher sees their questions without names and their results only inside class-wide figures
  - Rule: A student can download and delete their account, attempts and conversations
  - Verify: Deleting a student account removes their attempts and conversations within 30 days
- **EU AI Act**: Students and the teacher talk to AI assistants
  - Rule: 

## Payments

Does not apply: No flow involves paying; the app is free to the class

## Errors

- **Something goes wrong loading a page or saving work**
  - User sees: A friendly message in the chosen language with a Try again button; what was typed in forms and exercise answers is kept
- **The assistant fails or is slow to answer** (at: AssistantModalAnswer)
  - User sees: The server retries the AI call twice; if it still fails, the chat shows 'The assistant could not answer just now' with a Retry button, and the student's question stays in the conversation
  - Verify: When the AI service is down, the question remains in the chat with a Retry button
- **The simulation assistant fails to produce a new version** (at: SimulationBuilder)
  - User sees: A message in the chat; the last working version stays current and the teacher's request is kept to resend
- **The guard model blocks a question for personal details or misuse** (at: AssistantModalAnswer)
  - User sees: A short, friendly message in the chosen language saying why the question was not sent and asking to rephrase it without personal details; the typed text stays in the field for editing and is not saved
  - Verify: After a block, the student's text remains in the message field and nothing is added to the conversation
- **The guard model fails or does not answer**
  - User sees: The prompt is not sent to the main model and not stored; the chat says the assistant could not answer just now, with a Retry button
  - Verify: When the guard model is down, no prompt reaches the main model
- **The assistant fails to generate or change a draft** (at: GenerationStudio)
  - User sees: A message in the chat with a Retry button; the last draft stays in the preview and the teacher's request is kept to resend

## Logging and audit

- **Structured server logs of requests, errors and AI call failures, without student content**
  - Never: Question text, answers, names, emails, passwords or keys in logs
  - Alert: Repeated AI failures or the AI Gateway spending limit being reached notify the teacher
  - Never: The text of prompts blocked by the guard model; only an anonymous count per category
- **Audit log of the teacher's publish, unpublish and delete actions on subjects, lessons, exercises and media, and of students removed from the class, with when**
  - Verify: Unpublishing a subject adds an audit entry with the item and time

## Scale

- **One class of up to a few hundred students, with assistant traffic peaking during lessons**
  - Plan: AI calls are rate-limited per student (50 a day, one at a time); published catalog pages are cached and refreshed on publish

## Edge cases

- **A subject is deleted or unpublished while students have progress in it** (at: CatalogEditor)
  - Handled by: It disappears from students' catalog at once; their attempts and progress are kept and return if it is republished
  - Verify: A student's progress in an unpublished subject is still there after it is republished
- **A simulation's code is broken or runs forever** (at: Exercise)
  - Handled by: It runs only in the sandboxed frame; a frame that stops responding is stopped and the exercise shows that the simulation could not load
- **A student switches to Dansk on content the teacher wrote only in English**
  - Handled by: Untranslated content falls back to English; the app's own labels switch at once
- **The teacher previews a lesson or exercise, including a draft, as a student would** (at: CatalogEditor)
  - Handled by: Preview is allowed only for the signed-in teacher, decided on the server; answers in preview are scored so the teacher sees what a student would, but nothing is saved, and nothing counts toward any student's progress, Class progress figures or Avg retries
  - Verify: Completing an exercise in preview leaves Class progress figures and attempt counts unchanged
  - Verify: A draft lesson opened in preview stays Draft and is still hidden from students
- **The teacher keeps or changes a flagged AI mark** (at: FlaggedAnswers)
  - Handled by: Each short answer can be flagged once per attempt; the decision is recorded once with the teacher's comment; a changed mark updates the student's score and the class figures, and the student sees the outcome on the exercise and on Progress
  - Verify: Changing a flagged mark from 0 of 2 to 2 of 2 updates the student's score and the class average
  - Verify: Flagging the same short answer a second time in one attempt is refused
- **Generated content is used before the teacher has checked it** (at: GenerationStudio)
  - Handled by: Every generated visualization or exercise stays a draft; it can be saved for use only after the teacher ticks that they checked it for accuracy and presses Approve draft; Ask for changes keeps the draft unapproved; the student preview saves and counts nothing
  - Verify: A draft that has not been approved cannot be placed in the catalog or published
  - Verify: Approve draft is refused while the accuracy checkbox is unticked
