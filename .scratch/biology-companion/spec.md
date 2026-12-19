## Problem Statement

A biology Teacher in Denmark wants one place where the Class can study what the Teacher has built: Subjects, their Modules and Lessons, 3D models, images and videos, and interactive Exercises, including Simulations. Today that material is scattered and static. Students cannot easily get from a Subject to the Lesson they want, cannot try things and see how they did, and have nobody to ask straight away when they are stuck.

The Teacher also has no clear view of where the Class struggles or what Students keep asking about. Students must not feel judged, and their individual results and their questions must stay private to them.

The Teacher is a single person with no time to moderate, mark every written answer, or code simulations by hand. Many of the Students are children, so their data has to stay in the EU, out of the wrong hands and out of AI providers' training. The one Teacher account controls everything Students see, so it has to be very hard to take over.

## Solution

Biology Companion is a web app with two roles.

**Students** join the Class only with the Teacher's Join code or an Invite link. They then:

- browse the published Catalog and go from a Subject straight into a Lesson, where text, Visualizations and Exercises sit in the order the Teacher set;
- do seven Exercise types, which are scored on the server, and retry as often as they like;
- see their own progress;
- ask the Assistant, pinned at the bottom of every Student page, for instant answers in a short Conversation.

Short answers are AI-marked against the Teacher's Model answer. Students always see that a short answer was AI-marked and can Flag a mark they think is wrong.

**The Teacher** signs in with a passkey only. The Teacher can:

- build the Catalog in a catalog editor, with Drafts, Publish, Preview and a shared Visualization library;
- write Exercises of the seven types;
- build Simulations by describing them to the Simulation assistant;
- set up the Class and invite Students;
- read Class progress as class-wide figures only, never per Student;
- see Question trends, with Students' actual Questions grouped and counted but never who asked, and use the Curriculum assistant to find gaps and draft Lessons;
- review Flagged short answers without knowing who wrote them.

Every prompt to any AI first passes the Guard. Blocked prompts are never sent on and never kept. AI calls go through an EU or zero-data-retention gateway and never carry a Student's name or email. Students can change their language, name and password, download their data and delete their account. The app is available in English and Danish.

## The look

There is no designed page. This was a deliberate choice: the quiet path, where the design stays out of the way. Every page:

- follows design/DESIGN.md and design/tokens.css;
- is laid out plainly as the page sketches show;
- keeps to the colours in tokens.css: background #F7F9F5, surface #FFFFFF, text #1E2A24, muted #5B6B63, brand #2E7D5B and accent #C98A2B;
- uses Outfit for both headings and body text.

Pages are kept plain, usable and consistent across Student and Teacher pages. The app gets a simple logo inspired by a stylised plant. It should feel scientific, minimalistic and clean, never corporate. No plan page has a bespoke layout beyond its sketch.

## User Stories

**Joining the Class (Student)**

1. As a Student, I want to open an Invite link the Teacher shared, so that I reach JoinClass with the Join code already filled in.
2. As a Student, I want to type the 8-character Join code on JoinClass, so that I can join even without a link.
3. As a Student, I want to create an account with my name, school email and a password on SignUp, so that I can come back to my work later.
4. As a Student, I want sign-up to tell me three things, so that I know exactly what stays private:
   - the Teacher sees the Questions I ask without my name;
   - my Scores count toward class-wide figures without my name;
   - only I see my own individual Scores.
5. As a Student, I want to arrive at the Catalog as soon as my account is created, so that I can start straight away.
6. As a Student, I want sign-up not to make me confirm my email first, so that I can start during the lesson.
7. As a Student, I want a clear message when the Join code is wrong, reset or closed, so that I know to ask the Teacher.
8. As a Student, I want to be refused after the 20th wrong Join code from my address within an hour, so that strangers cannot guess their way into the Class.
9. As a Student, I want an old Invite link to say the code is no longer valid after the Teacher resets the Join code, so that leaked links stop working.
10. As a Student, I want joining to be refused after the closing date or once the Teacher closes joining, so that the Class stays as the Teacher intends.
11. As a Student, I want sign-up never to offer teacher access, so that only the Teacher can change what the Class sees.

**Signing in (Student)**

12. As a Student, I want to sign in on Login with my school email and password, so that I can reach my own work.
13. As a Student, I want to receive a password reset link by email, so that I can get back in if I forget my password.
14. As a Student, I want Login to have no "Create an account" link and no "Continue as teacher" button, so that nobody can make a teacher account.

**Signing in (Teacher)**

15. As the Teacher, I want a link sent to my email when the app first starts, so that I can register my first passkey.
16. As the Teacher, I want to sign in only with a passkey (fingerprint, face or device PIN), so that a phished password cannot take over the app.
17. As the Teacher, I want to be urged to register a second passkey on another device, so that losing one device does not lock me out.
18. As the Teacher, I want to request a recovery link by email after losing a device, so that I can register a new passkey.
19. As the Teacher, I want every passkey added or removed to be announced to my email, so that I notice if someone else adds one.
20. As the Teacher, I want to remove a lost device's passkey, so that the device can no longer sign in.
21. As the Teacher, I want the account never to be reachable with any password, and a sign-in attempt without a registered passkey never to reach CatalogEditor, so that only my passkeys open it.
22. As the Teacher, I want a recovery link to work once, fail the second time and fail after 30 minutes, so that a stolen old link is useless.
23. As the Teacher, I want recovery requests to be rate limited, and a recovery link to allow only registering a new passkey, so that recovery cannot be abused for anything else.
24. As the Teacher, I want a removed passkey to be unable to sign in, so that removing a lost device actually protects me.
25. As the Teacher, I want an email to reach my address whenever a new passkey is registered, so that I am always told.

**Browsing the Catalog and opening a Subject (Student)**

26. As a Student, I want to see every Published Subject on the Catalog with its Level, so that I can choose what to study.
27. As a Student, I want a level filter listing the Levels the Teacher typed, so that I can narrow the list when I want to.
28. As a Student, I want the level filter never to stop me opening any Subject, so that I can study ahead or revise.
29. As a Student, I want to open a Subject on SubjectDetail and see its Modules as collapsible sections with their Lessons and Exercises underneath, so that I reach what I want in one click.
30. As a Student, I want SubjectDetail to list the Visualizations placed in that Subject's Lessons, so that I can open them directly.
31. As a Student, I want to see which Lessons, Exercises and Modules are Done, so that I know where I am.
32. As a Student, I want every Lesson and Exercise open in any order, with nothing locked, so that I can follow my own path.
33. As a Student, I want there to be no separate Module page, so that I am never an extra click away from a Lesson.
34. As a Student, I want a Subject the Teacher unpublishes to disappear from my Catalog at once, so that I only see what the Teacher wants shown.
35. As a Student, I want my progress in an unpublished Subject still to be there after it is republished, so that my work is never lost.
36. As a Student, I want Catalog pages to load quickly during busy lessons, so that I am not kept waiting.

**Opening a Lesson (Student)**

37. As a Student, I want to open a Lesson straight from SubjectDetail, so that I get to the content fast.
38. As a Student, I want a Lesson to read like an article, with text blocks, Visualizations and Exercises in the order the Teacher set, so that it flows as taught.
39. As a Student, I want a Lesson with no Exercises to count as Done once I have opened it, so that reading it counts.
40. As a Student, I want a Lesson to count as Done when all its Exercises are Done, so that my progress reflects what I did.
41. As a Student, I want to see the Lesson as the Teacher last published it, never half-finished edits, so that what I read is complete.
42. As a Student, I want the content to appear in the language the Teacher wrote it in, falling back to English, while the app's own labels follow my chosen language, so that switching to Dansk never leaves me with blank content.

**Exploring a Visualization (Student)**

43. As a Student, I want to open a Visualization from SubjectDetail on the Visualization page, so that I can study a 3D model, image or video on its own.
44. As a Student, I want to turn and zoom 3D models, view images and play videos, so that I can explore them properly.
45. As a Student, I want a request for a Visualization that is only in a Draft or unpublished Lesson to return "not found", so that I never see content that is not ready.
46. As a Student, I want a link to a Visualization copied out of the app to stop working after 15 minutes, so that Class material does not spread outside.

**Doing an Exercise (Student)**

47. As a Student, I want to open an Exercise from SubjectDetail or from inside a Lesson, so that I can practise where it fits.
48. As a Student, I want to answer a Knowledge check, a short set of quick true-or-false or pick-one questions, so that I can check one idea quickly.
49. As a Student, I want to answer a multiple choice question with exactly one right option, so that it is clear what is asked.
50. As a Student, I want to drag the given labels onto the marked spots on a picture in a label-the-diagram Exercise, so that I can show I know the parts.
51. As a Student, I want to write a short answer in my own words, so that I can show I understand the idea rather than a fixed phrase.
52. As a Student, I want to put steps in order in an ordering Exercise, so that I can show I know a process.
53. As a Student, I want to click a spot on an image or 3D model in a visualization-based Exercise, and answer questions beside it, so that I can point at what is asked.
54. As a Student, I want a visualization-based Exercise on a video to ask questions beside the video only, so that I know how to answer.
55. As a Student, I want to run a Simulation and change only the settings the Teacher left adjustable, then answer the questions beside it, so that I can explore a biological model.
56. As a Student, I want a Simulation that is broken or freezes to be stopped with a message that it could not load, so that the rest of the page keeps working.
57. As a Student, I want an "Explain your reasoning" box that only I see and that is not scored, so that I can think out loud.
58. As a Student, I want to submit my Attempt and see my Score as a percentage, so that I know how I did.
59. As a Student, I want to see which parts were right or wrong but not the correct answers, so that I still have to think when I retry.
60. As a Student, I want each part of a Knowledge check, labelling, ordering or multi-question Exercise scored on its own, so that a partly right Attempt gets partial credit.
61. As a Student, I want each step in its right place to count in an ordering Exercise, so that one misplaced step does not cost everything.
62. As a Student, I want to retry any Exercise as often as I like, with my latest Attempt counting, so that I can learn from mistakes.
63. As a Student, I want an Exercise to count as Done as soon as I submit an Attempt, whatever the Score, so that trying counts.
64. As a Student, I want my typed answers kept when saving fails, with a friendly message and a Try again button, so that I never lose work.
65. As a Student, I want a Module I finished to show as not Done again when the Teacher publishes a new Lesson or Exercise in it, so that I notice new material.
66. As a Student, I want my earlier Attempts re-marked when the Teacher corrects an Exercise, so that my Score is fair.

**Short answers, AI marking and Flags (Student)**

67. As a Student, I want my short answer judged on whether it captures the meaning of the Teacher's Model answer, so that different wording is not marked wrong.
68. As a Student, I want a short answer marked right, partly right (counting as 50%) or wrong, so that half the idea gets half credit.
69. As a Student, I want to always be shown that a short answer was AI-marked, so that I know a machine judged it.
70. As a Student, I want my short answer to be saved and shown as Awaiting marking when the AI is unavailable or the AI budget is used up, with the Score arriving once it is marked, so that my work is not lost.
71. As a Student, I want an Awaiting marking Attempt already to count as Done, so that my progress is not held back.
72. As a Student, I want a short answer containing personal details, such as a classmate's name or a health detail, not to be submitted, and to be asked to rephrase it, so that such details never reach the AI.
73. As a Student, I want to Flag an AI-marked short answer as wrong on the Exercise page, optionally with a note, so that the Teacher can check it.
74. As a Student, I want to see that my Flag is waiting for the Teacher's review, so that I know it was received.
75. As a Student, I want to see the Teacher's decision on the Exercise page: whether the mark was kept or changed, the new mark and the Teacher's comment, so that I know the outcome.
76. As a Student, I want the Progress page to show which Flags are decided, kept or changed, and which are still waiting, so that I can follow them in one place.
77. As a Student, I want the Teacher's decision on a Flag to be final, so that the matter is settled.
78. As a Student, I want a second Flag on the same short answer in the same Attempt to be refused, so that the Teacher's list is not flooded.
79. As a Student, I want retrying the Exercise to withdraw my open Flag on the old Attempt, so that the Teacher only reviews what counts.
80. As a Student, I want the Teacher never to learn who wrote a Flagged answer, so that I can Flag without worry.

**Seeing progress (Student)**

81. As a Student, I want a Progress page with my Scores and what is Done per Subject, Module and Lesson, so that I see how far I have come.
82. As a Student, I want my Progress to keep my Attempts on Subjects that are unpublished and later republished, so that nothing goes missing.
83. As a Student, I want my progress on a deleted Subject, Lesson or Exercise to go with it, so that Progress only shows what exists.

**Asking the Assistant (Student)**

84. As a Student, I want the Assistant pinned at the bottom of the left panel on every Student page, apart from the menu items, so that I can always find it.
85. As a Student, I want the Assistant to open as a modal over the current page, so that I keep my place.
86. As a Student, I want to just type a Question, with no context picker, so that asking is simple.
87. As a Student, I want an instant answer that streams in, so that I am not kept waiting.
88. As a Student, I want to ask follow-up Questions in the same Conversation, so that I can dig deeper.
89. As a Student, I want the Assistant to know which page I asked from, my own progress and the app's pages, so that it can help with biology, my progress or finding my way.
90. As a Student, I want the Assistant to answer from general biology knowledge, so that I can ask beyond the Teacher's material.
91. As a Student, I want the Assistant to answer in the language I write in, so that I can ask in Danish or English.
92. As a Student, I want a short line in the Assistant saying answers come from an AI and can be wrong, so that I treat them with care.
93. As a Student, I want my message cut at 1,000 characters and only one message in flight at a time, so that I know the limits.
94. As a Student, I want a clear message when my 51st message in a day is refused, so that I understand the daily limit of 50.
95. As a Student, I want my Question to stay in the Conversation with "The assistant could not answer just now" and a Retry button when the AI fails after the server's two retries, so that I can try again without retyping.
96. As a Student, I want a short, friendly message in my language when the Guard blocks my Question, saying why and asking me to rephrase without personal details, with my text left in the field and not saved, so that I can fix it.
97. As a Student, I want a blocked Question to add nothing to my Conversation, so that it leaves no trace.
98. As a Student, I want my Question not to be sent or stored when the Guard is down, with the "could not answer just now" message and Retry, so that unchecked text never reaches the AI.
99. As a Student, I want a clear message that the Assistant is paused when the monthly AI budget runs out, so that I know it is not my fault.
100. As a Student, I want the Assistant never to give me an Exercise's correct answer, because it never has the Answer key, so that Exercises stay fair.
101. As a Student, I want my name and email never sent to the AI model, so that the provider cannot tie Questions to me.
102. As a Student, I want a Question containing a classmate's name and a health detail never sent to the main model, and never shown in My questions or on Question trends, so that personal details stay out.
103. As a Student, I want an abusive or off-topic prompt blocked with only an anonymous count for its category recorded, so that nothing of its text is kept.
104. As a Student, I want a blocked prompt to leave no trace of its text in the database or logs, so that it is truly gone.

**My questions (Student)**

105. As a Student, I want to find my past Conversations later on Questions (My questions), so that I can reread answers.
106. As a Student, I want to choose a Conversation and delete it after confirming, being told this also removes its Questions from Question trends, so that I control what is kept.
107. As a Student, I want my Conversations deleted automatically 12 months after they took place, so that old Questions are not kept forever.
108. As a Student, I want my past Conversations about a deleted Subject to stay in My questions, so that I keep the answers I got.
109. As a Student, I want another Student's request for my Conversation to return "not found", so that nobody else can read it.

**My account (Student)**

110. As a Student, I want to open My account from the side menu on every Student page, so that I can manage my settings.
111. As a Student, I want to change the app language between English and Dansk and see the labels change at once, so that I use the app in my language.
112. As a Student, I want to correct my name and change my password, so that my account stays right and safe.
113. As a Student, I want my school email to stay fixed, so that my identity in the Class is stable.
114. As a Student, I want to download my data (account details, Attempts and Conversations), so that I can see everything the app holds about me.
115. As a Student, I want to delete my account after confirming, so that I can leave and take my data with me.
116. As a Student, I want my Attempts and Conversations removed within 30 days of deleting my account, so that deletion really happens.
117. As a Student, I want my account deleted after 12 months without use, with an email warning a month before, so that my data is not kept after I leave.

**Privacy and access (Student)**

118. As a Student, I want my requests to publish, edit or delete Catalog content to be refused with 403, so that Students cannot change what the Class sees.
119. As a Student, I want my requests for a Draft or unpublished Lesson, Exercise or Visualization to return 404, so that Drafts stay hidden.
120. As a Student, I want my request to remove a Student from the Class to be refused with 403, so that only the Teacher can remove anyone.
121. As a Student, I want my request for a Draft Lesson or Exercise in Preview mode to return 404, the same as without it, so that Preview is no back door.
122. As a Student, I want the Exercise page's data to contain no marked-correct option, expected answer, right area or correct order, so that nobody can cheat by reading the page.
123. As a Student, I want a request carrying a score of 100 with wrong answers to be stored as wrong, so that Scores cannot be forged.
124. As a Student, I want Simulation code never to reach the internet or read my sign-in cookie or the page around it, so that a Simulation cannot steal my session or data.

**Setting up the Class and inviting Students (Teacher)**

125. As the Teacher, I want to create the Class on ClassSetup with a name and a free-text Level such as "2.g", so that it matches my school.
126. As the Teacher, I want an 8-character random Join code and Invite links on InviteStudents, so that I can share them in class.
127. As the Teacher, I want to send Invite links by email once my sending domain is set up, so that Students get them directly.
128. As the Teacher, I want to reset the Join code so that old Invite links stop working, so that a leaked code is harmless.
129. As the Teacher, I want an optional closing date for joining and a "Close joining now" switch, so that I control when Students can join.
130. As the Teacher, I want to see who has joined on ClassRoster, with name, join date and last active only, so that I can check the Class without seeing results.

**Removing a Student (Teacher)**

131. As the Teacher, I want to open ClassRoster and choose a Student to remove, so that strangers or leavers are taken out.
132. As the Teacher, I want a confirmation warning that removing deletes the Student's account and everything they stored, so that I do not remove anyone by accident.
133. As the Teacher, I want every Student removal recorded in the audit log with when, so that there is a record.

**Building a Subject (Teacher)**

134. As the Teacher, I want to create Subjects with a free-text Level in CatalogEditor, so that I can organise the Catalog my way.
135. As the Teacher, I want to create, name and order Modules inside a Subject, so that Lessons are grouped sensibly.
136. As the Teacher, I want to write a Lesson's text blocks in the lesson editor, so that I can write the article.
137. As the Teacher, I want to embed any Visualization from the Visualization library and any Exercise in the Lesson, in the order I choose, so that the Lesson flows as I teach.
138. As the Teacher, I want Lesson text to allow no raw HTML, so that nothing unsafe slips into a Lesson.
139. As the Teacher, I want Subjects, Lessons and Module Exercises each to have their own Publish, with a Lesson's own Exercises published with it, so that I release content piece by piece.
140. As the Teacher, I want edits to something already Published to reach Students only when I press Publish again, so that Students never see half-finished changes.
141. As the Teacher, I want published Catalog pages refreshed as soon as I publish, so that Students see the new version straight away.
142. As the Teacher, I want every publish recorded in the audit log, so that I can see what changed when.

**Uploading and managing Visualizations (Teacher)**

143. As the Teacher, I want to upload a GLB, PNG, JPG or MP4 up to 200 MB with a title on MediaUpload, so that I can add 3D models, images and videos.
144. As the Teacher, I want every upload to go into one shared Visualization library with a search, so that I can find and reuse Visualizations.
145. As the Teacher, I want to place a Visualization in as many Lessons as needed, so that I upload it only once.
146. As the Teacher, I want a file named .png whose contents are HTML or SVG to be refused at upload, so that nothing harmful is served.

**Deleting a Visualization (Teacher)**

147. As the Teacher, I want to find a Visualization in the library and choose Delete, so that I can tidy the library.
148. As the Teacher, I want to see the Lessons where it is used and confirm, with confirming removing it from those Lessons, so that I know what changes.
149. As the Teacher, I want Visualization deletions recorded in the audit log, so that there is a record.

**Adding an interactive Exercise (Teacher)**

150. As the Teacher, I want to open the Exercise editor from CatalogEditor, so that adding Exercises is part of building the Catalog.
151. As the Teacher, I want to choose one of the seven Exercise types first, so that I only see the settings that type needs.
152. As the Teacher, I want to tie each Exercise to a Module or to one Lesson, so that it appears in the right place.
153. As the Teacher, I want to set up a Knowledge check as several quick questions, each true-or-false or pick-one with the right answer marked, so that it is clearly a short set of quick questions.
154. As the Teacher, I want to set up multiple choice with exactly one right option, so that marking is clear.
155. As the Teacher, I want to mark a spot on the chosen Visualization for each label in a label-the-diagram Exercise, so that Students drag labels onto those spots.
156. As the Teacher, I want to write one Model answer for a short answer Exercise, so that the AI judges Students' answers by meaning.
157. As the Teacher, I want to set the correct order in an ordering Exercise, so that each step's position can be scored.
158. As the Teacher, I want to mark the right area on an image or 3D model in a visualization-based Exercise, and add questions beside it, with only questions beside a video, so that both ways of answering are possible.
159. As the Teacher, I want to pair Simulations and videos with true-or-false, pick-one or short answer questions placed beside them, so that they can be scored.
160. As the Teacher, I want my corrections to an Exercise, once published, to re-mark Students' earlier Attempts, while marks I already decided on a Flag stay, so that Scores are fair and my reviews stand.
161. As the Teacher, I want Exercise publishes, unpublishes and deletions recorded in the audit log, so that there is a record.

**Building a Simulation (Teacher)**

162. As the Teacher, I want to open SimulationBuilder when the Exercise type is Simulation, so that only Simulations use the builder.
163. As the Teacher, I want to describe the Simulation in plain words to the Simulation assistant, so that I do not have to write code.
164. As the Teacher, I want to watch the Simulation run in a preview and ask for changes until it is right, so that I get what I pictured.
165. As the Teacher, I want to choose which settings Students may adjust, so that they explore only what matters.
166. As the Teacher, I want to save the finished Simulation to the Exercise, so that Students can run it.
167. As the Teacher, I want a message in the builder when the Simulation assistant fails, with the last working version kept current and my request kept to resend, so that I lose nothing.
168. As the Teacher, I want no code box, so that a Simulation is changed only by describing it.
169. As the Teacher, I want my prompts to the Simulation assistant checked by the Guard, so that personal details I type never reach the AI.
170. As the Teacher, I want a short line saying answers come from an AI and can be wrong, so that I check what it makes.
171. As the Teacher, I want Simulation code that calls fetch to an outside address to be blocked, so that a Simulation cannot send data anywhere.
172. As the Teacher, I want Simulation code to be unable to read the app's cookie or the parent page, so that it cannot reach Students' sessions.

**Using Question trends (Teacher)**

173. As the Teacher, I want to see Students' actual Questions on Question trends, grouped by Subject, Lesson and theme with how often each was asked, so that I see what confuses the Class.
174. As the Teacher, I want to explore themes and gaps in the grouped Questions, so that I can improve the Catalog.
175. As the Teacher, I want to ask the Curriculum assistant for insights from the Questions, so that patterns stand out.
176. As the Teacher, I want the Curriculum assistant to draft a Lesson with suggested Exercises from a group of Questions, so that I can respond quickly.
177. As the Teacher, I want the draft placed as a Draft in the Subject and Module its Questions came from, with its suggested Exercises also Drafts, so that nothing reaches Students early.
178. As the Teacher, I want to move, edit, publish or discard the drafted Lesson in CatalogEditor, so that I stay in control.
179. As the Teacher, I want a Lesson drafted from Questions to stay Draft until I press Publish, so that AI drafts never publish themselves.
180. As the Teacher, I want a Question containing a script tag shown literally on Question trends, so that no Question can run code on my page.
181. As the Teacher, I want the Curriculum assistant to receive Questions marked as quoted Student text, so that a Question cannot steer it.
182. As the Teacher, I want my prompts to the Curriculum assistant checked by the Guard, with an AI disclosure line, so that personal details stay out and I know it is AI.
183. As the Teacher, I want Questions from deleted Conversations, from Conversations older than 12 months, and about deleted Subjects or Lessons to drop out of Question trends, so that trends reflect what is kept.
184. As the Teacher, I want Question trends never to show who asked, so that Students can ask freely.

**Removing or unpublishing (Teacher)**

185. As the Teacher, I want to find a Subject in CatalogEditor and unpublish it, so that it disappears from Students at once while their progress and past Questions are kept.
186. As the Teacher, I want deleting a Subject also to remove its Lessons, Exercises and Students' progress on it, so that nothing is left behind.
187. As the Teacher, I want Students' Conversations about a deleted Subject to stay in their My questions, so that Students keep their answers.
188. As the Teacher, I want unpublishing and deleting a single Lesson or Exercise to behave the same way as for a Subject, so that the rules are consistent.
189. As the Teacher, I want unpublishing a Subject to add an audit entry with the item and time, so that there is a record.

**Seeing how the Class is doing (Teacher)**

190. As the Teacher, I want Class progress to show, for each Subject, Lesson and Exercise, the average Score, share right, average completion and average retries, so that I see where the Class stands.
191. As the Teacher, I want figures based on each Student's latest Attempt, so that they reflect current understanding.
192. As the Teacher, I want a figure shown only once at least 5 Students have tried the item, so that a small group never exposes one Student's result.
193. As the Teacher, I want to see where the Class is struggling, so that I can adjust my teaching.
194. As the Teacher, I want Class progress never to show a Student's name, email or id, or list Students by result, so that Students' results stay private.

**Reviewing Flagged short answers (Teacher)**

195. As the Teacher, I want a count beside Flagged answers in the teacher menu of the Flags still waiting, so that I notice new ones.
196. As the Teacher, I want to open FlaggedAnswers and see each one with the question, the Model answer, the Student's answer, the AI's mark and the Student's note, so that I can judge it.
197. As the Teacher, I want to read a Flagged answer without the Student's name, so that my review is fair.
198. As the Teacher, I want to keep or change the mark with a comment, recorded once, so that the decision is clear and final.
199. As the Teacher, I want a changed mark to update the Student's Score and the class figures, so that results stay correct.
200. As the Teacher, I want changing a Flagged mark from 0 of 2 to 2 of 2 to update the Student's Score and the class average, so that my decision shows everywhere.
201. As the Teacher, I want no response on FlaggedAnswers to carry a Student's name, email or id, so that anonymity holds.

**Previewing as a Student (Teacher)**

202. As the Teacher, I want to open a Lesson or Exercise in CatalogEditor, including a Draft, and press Preview, so that I can check it before Students do.
203. As the Teacher, I want to try the Lesson on the Lesson page as a Student would, with nothing saved or counted, so that I see the real experience.
204. As the Teacher, I want to try an Exercise on the Exercise page, with my answers scored so I see what a Student would, but nothing saved or counted in Class progress, so that my tries never skew the figures.
205. As the Teacher, I want completing an Exercise in Preview to leave Class progress figures and attempt counts unchanged, so that Preview is truly harmless.
206. As the Teacher, I want a Draft Lesson opened in Preview to stay Draft and still be hidden from Students, so that previewing never publishes.
207. As the Teacher, I want Preview to be allowed only for me, decided on the server, so that Students cannot use it.

**Across the app**

208. As the Teacher, I want to choose my own language for the app's pages, so that I work in English or Danish.
209. As anyone using the app, I want a friendly message in my language with a Try again button when a page fails to load or save, keeping what I typed, so that I never lose work.
210. As the Teacher, I want to be notified when AI calls keep failing or the AI Gateway spending limit is reached, so that I can act.
211. As the Teacher, I want the Assistant, the Curriculum assistant and the Simulation assistant paused with a clear message when the monthly budget runs out, with short answers waiting to be marked, so that costs stay capped.
212. As a Student, I want server logs never to contain my Questions, answers, name, email or password, so that logs cannot leak my data.
213. As a Student, I want a logged request to the AI model never to contain my name or email, so that the provider cannot identify me.
214. As a Student, I want my data stored in the EU, and AI calls routed only to EU-hosted or zero-data-retention providers that do not train on it, so that my data stays protected.
215. As a Student, I want ids in links to be random, so that nobody can guess their way to other Students' data.

## Implementation Decisions

**Stack and hosting (ADRs and architecture respected)**

- A server-rendered Next.js and React web app on Vercel in Frankfurt (fra1) serves both Student and Teacher pages. Vercel is on the Pro plan.
- Postgres on Neon, in an EU region, holds everything except Visualization files: accounts, the Class, the Catalog, Attempts, Conversations, Flags, audit log, rate-limit counters, Guard block counts and retention timestamps.
- Visualization files live privately in Vercel Blob (EU). They are uploaded and viewed only through short-lived links that expire after 15 minutes.
- Resend sends email: Invite links, Student password resets, the Teacher's passkey setup, recovery and passkey added or removed notices, the inactive-account warnings and the Teacher alerts.
- All AI goes through Vercel AI Gateway and is called only from the server, routed to EU-hosted or zero-data-retention providers. The AI uses are: the Guard, the Assistant, short answer marking, the Curriculum assistant and the Simulation assistant.
- Functions keep no state between requests. Rate limits, in-flight flags and Conversation state live in the database.
- Long AI replies are streamed so they finish within function time limits.
- Settings: DATABASE_URL, BLOB_READ_WRITE_TOKEN, RESEND_API_KEY, AI_GATEWAY_API_KEY, SESSION_SECRET (signs the sign-in cookie) and TEACHER_EMAIL.

**Modules to build (deep modules with small interfaces)**

*Identity and access*
- Student accounts:
  - email and password sign-in, with password hashes;
  - email password reset;
  - no email check at sign-up.
- Teacher account, per the ADR:
  - passkeys only (WebAuthn); there is no password and no other sign-in method;
  - created once at setup by emailing TEACHER_EMAIL a passkey setup link;
  - recovery is a single-use link, valid 30 minutes and rate limited, that only lets a new passkey be registered;
  - every passkey added or removed triggers an email notice;
  - the Teacher can list and remove passkeys.
- A single policy layer checks every read and change on the server against the signed-in person and role:
  - another Student's resources and Drafts give 404;
  - Teacher-only actions attempted by a Student give 403.
- All ids are random.

*Class and joining*
- There is one Class, per the ADR, with a name and a free-text Level.
- The Join code is 8 random characters. Invite links carry it. Resetting it invalidates old links.
- Joining can be closed by an optional closing date or by a "Close joining now" switch.
- Join code checks are rate limited per address: the 21st wrong code within an hour is refused.
- The Roster shows name, join date and last active only.
- Removing a Student deletes their account and all their data, and writes an audit entry.

*Catalog*
- Subjects contain Modules. Modules contain Lessons and Module Exercises. A Lesson holds an ordered list of blocks: text, an embedded Visualization or an embedded Exercise.
- Lesson text is a structured, HTML-free rich text.
- Publishable units, each with its own Publish and Unpublish:
  - Subjects;
  - Lessons, which carry their own Exercises with them;
  - Module Exercises.
- Every publishable unit keeps a working version and a published version. Students only ever read the published version, and pressing Publish again replaces it.
- Unpublishing hides an item at once and keeps Students' Attempts.
- Deleting removes the item, its children and Students' Attempts on them. Conversations stay, but their Questions drop out of Question trends.
- Published pages are cached and invalidated on publish, unpublish and delete.
- Publish, unpublish and delete of Subjects, Lessons, Exercises and Visualizations write an audit entry with the item and time.
- Content is stored once, in the language the Teacher wrote it, with no second language version.

*Visualization library*
- Accepted formats are GLB, PNG, JPG and MP4, up to 200 MB, each with a title.
- File contents are checked against the stated type at upload. For example, HTML or SVG named .png is refused.
- The library is shared and searchable. A Visualization can be placed in any number of Lessons.
- Deleting a Visualization first returns the Lessons that use it. Confirming removes it from those Lessons and deletes the file.
- A Student may fetch a Visualization only if it is placed in a Published Lesson (or used by a Published Exercise). Otherwise the answer is 404.
- SubjectDetail lists the Visualizations placed in the Subject's Published Lessons.

*Exercises and scoring (server-side only)*
- There are seven fixed Exercise types. Each Exercise is tied to a Module or to one Lesson.
- The Answer key never leaves the server and is never given to any AI except the Model answer for marking. Page data sent to Students carries none of it: no marked option, no right area, no label positions, no order and no Model answer.
- The server ignores any score sent by the browser and scores only the submitted answers.
- The Score is the share of parts right, shown as a percentage. How each type is scored:

  | Exercise type | How it is scored |
  |---|---|
  | Knowledge check | One part per quick question; each is true-or-false or pick-one. |
  | Multiple choice | Exactly one right option. |
  | Label the diagram | One part per label dragged onto the Teacher's marked spot. |
  | Ordering | One part per step in its right place. |
  | Visualization-based, image or 3D model | A click inside the Teacher-marked area is one part; questions beside it add parts. |
  | Visualization-based, video | Questions beside the video only. |
  | Simulation | Only the questions beside it: true-or-false, pick-one or short answer. |
  | Short answer | Right counts 1, partly right 0.5, wrong 0. |

- "Explain your reasoning" is stored for the Student only and is never scored.
- After an Attempt, the Student sees their Score and which parts were right or wrong, but never the correct answers.
- Unlimited retries are allowed and the latest Attempt counts.
- When the Teacher publishes a corrected Answer key, earlier Attempts are re-marked:
  - short answers whose Model answer changed go back through the Guard and AI marking (Awaiting marking until done);
  - marks the Teacher set when deciding a Flag are kept.

*Short answer marking (per the ADR)*
1. An answer equal to the Model answer, ignoring capitals and extra spaces, is marked right without the AI. This is an interpretation; see Further Notes.
2. Any other answer goes first to the Guard.
3. If the Guard blocks it, the Attempt is not submitted and the Student is asked to rephrase. Nothing is stored.
4. If the Guard passes it, the marking model judges whether the answer captures the meaning of the Model answer: right, partly right or wrong. The answer is labelled AI-marked.
5. If the AI is unavailable or the budget is exhausted, the Attempt is saved as Awaiting marking. It counts as Done, and a background job marks it when the AI is back, Guard first.

*Flags*
- One Flag per AI-marked short answer per Attempt, with an optional note. A second Flag is refused.
- Retrying withdraws any open Flag on the earlier Attempt.
- The Teacher's decision (keep, or change to right, partly right or wrong, with a comment) is recorded once and is final.
- A changed mark recomputes the Attempt's Score and the class figures.
- The outcome shows on the Exercise page and on Progress.
- FlaggedAnswers responses carry the question, the Model answer, the Student's answer, the AI's mark and the note. They never carry the Student's name, email or id.
- The teacher menu shows a count of open Flags.

*Done and progress*
- An Exercise is Done once an Attempt is submitted, Awaiting marking included.
- A Lesson is Done when all its Exercises are Done, or once it has been opened if it has none.
- A Module is Done when all its Published Lessons and its own Exercises are Done. Publishing a new item in a Module makes it not Done again.
- A Subject's progress rolls up from its Modules.
- Attempts on unpublished items are kept and count again on republish.

*Class progress (per the ADR "Teacher sees only class-wide figures")*
- Aggregates per Subject, Lesson and Exercise, all over each Student's latest Attempt:
  - average Score;
  - share right, meaning latest Attempt fully right (see Further Notes);
  - average completion, meaning the share of Students for whom the item is Done;
  - average retries, meaning extra Attempts beyond the first.
- A figure is suppressed until at least 5 distinct Students have an Attempt on the item.
- Responses carry no Student name, email or id and no per-Student rows.
- Preview Attempts are never stored, so they never count.

*Assistant and Conversations*
- The launcher is pinned at the bottom of the left panel on every Student page, separate from the menu items. It opens a modal over the current page, with no context picker.
- The server sends the model:
  - the Question;
  - the page it was asked from (Subject, Lesson, Exercise or Visualization);
  - a summary of that Student's own progress;
  - knowledge of the app's pages;
  - only the last few turns of the Conversation.

  It never sends the name, email, account id or any Answer key.
- Answers are streamed and given in the language the Student writes in.
- Each Student gets 50 messages a day and one at a time. Messages are cut at 1,000 characters.
- The server retries a failed AI call twice. After that, the Conversation shows "The assistant could not answer just now" with Retry, and the Question is kept.
- Every Question passes the Guard first:
  - a blocked Question gets a friendly reason in the Student's language, is not stored and leaves no Conversation entry;
  - when the Guard is down, nothing is sent and nothing is stored, and the Retry message is shown.
- Only Questions that pass are stored, with their answers and page.
- Conversations are deleted 12 months after they took place. A Student can delete one at any time, which also removes its Questions from Question trends.
- Every assistant, including both Teacher assistants, shows a line that answers come from an AI and can be wrong. This fills the EU AI Act rule left empty in the architecture, from Q6.6.

*Guard*
- One check, through AI Gateway, sits in front of every AI call that carries free text: Questions, Curriculum assistant prompts, Simulation assistant prompts and short answers headed for AI marking.
- It blocks personal or special-category details, abuse and off-topic text.
- A blocked text never reaches the main model, is never stored and never appears in logs. Only an anonymous count per block category is recorded.
- If the Guard fails, the request is treated as unsendable.

*Question trends and the Curriculum assistant*
- Stored Questions are grouped by the Subject and Lesson they were asked from and by theme, with counts.
- Each Question is shown as plain text, escaped. Who asked is never shown.
- The Curriculum assistant receives Questions wrapped as quoted Student text, and its prompts pass the Guard.
- Drafting from a group of Questions creates a Draft Lesson, with Draft suggested Exercises, in the Subject and Module the Questions came from. It never publishes itself.
- Questions about deleted Subjects or Lessons, and from deleted or expired Conversations, drop out of the trends.

*Simulations*
- The Simulation assistant writes JavaScript from the Teacher's descriptions. Teacher prompts pass the Guard. There is no code box.
- On failure, the last working version stays current and the request is kept to resend.
- Simulations run only in the browser, in a sandboxed frame with no origin of its own and a content policy that blocks all network access. The frame exchanges only adjustable setting values and results with the page.
- A frame that stops responding is stopped, and the Exercise shows that the Simulation could not load.
- The Teacher chooses which settings Students may adjust. Simulations are never run on the server.

*Preview*
- Preview is a server-decided mode, allowed only for the signed-in Teacher. It renders the working version of a Lesson or Exercise, including Drafts, on the Student pages.
- Exercises are scored in Preview, but no Attempt is saved, and nothing counts toward any progress, Class progress figure or average retries.
- A Student requesting Preview gets the same 404 as without it.

*My account and retention*
- Students can change language, name and password. The school email cannot be changed.
- Data download contains the account, Attempts, Flags and Conversations.
- Account deletion requires confirmation. The account, Attempts and Conversations are removed within 30 days.
- Accounts unused for 12 months are deleted, after a warning email one month before.
- A scheduled job handles Conversation expiry, inactive-account warnings and deletion, and catch-up marking of Awaiting marking Attempts.

*Language*
- English and Danish app labels, chosen per person, Students and Teacher alike. Labels switch at once.
- Teacher content is shown as written, with untranslated content falling back to English.

*Errors and budget*
- Page load and save failures show a friendly, translated message with Try again, and keep form input and Exercise answers.
- When the AI Gateway monthly spending limit is reached, the assistants pause with a clear message and short answers wait as Awaiting marking.

*Logging and audit*
- Structured server logs cover requests, errors and AI failures. They never contain Question text, answers, names, emails, passwords, keys or blocked prompt text.
- Repeated AI failures and reaching the spending limit notify the Teacher by email.
- The audit log records publish, unpublish and delete of Subjects, Lessons, Exercises and Visualizations, and Student removals, each with a timestamp.

*Sign-up notice*
- Sign-up states that the Teacher sees Questions without names and results only inside class-wide figures, and that only the Student sees their own individual results.

**Superseded statements.** These earlier settled lines were overridden by later decisions and must not be built:

- the Teacher reviewing, correcting or adding to Assistant answers;
- the Teacher replying to Questions;
- a separate Module page;
- a list of accepted short answers;
- a simulation code box.

## Testing Decisions

**What makes a good test.** A good test drives the app only through the agreed seams and checks behaviour a Student or the Teacher would notice: responses, status codes, what is stored and visible afterwards, and which emails or AI calls go out. It never checks internal functions, table shapes or private helpers, so the inside can change without breaking tests. Every Verify line in the architecture is a test, placed at the seam listed below.

**Seam 1: the app's server, used as a signed-in Student or Teacher.** This is the primary seam, and most tests live here. Every page load and action goes through the server, with stand-ins for the AI, email and file storage. Tests check:

- *Access:*
  - a Student's request for another Student's Conversation returns 404;
  - publish, edit or delete of Catalog content by a Student returns 403;
  - removing a Student, when a Student asks, returns 403;
  - a Draft or unpublished Lesson, Exercise or Visualization returns 404 to a Student, with or without Preview;
  - no response to the Teacher on ClassProgress, QuestionQueue or FlaggedAnswers contains a Student's name, email or id.
- *Teacher sign-in:*
  - no password reaches the Teacher account, and sign-in without a registered passkey does not reach CatalogEditor;
  - a recovery link works once and fails after 30 minutes;
  - a removed passkey cannot sign in.
- *Scoring and Exercise data:*
  - the Exercise page data contains no marked-correct option, expected answer, right area or correct order;
  - score=100 with wrong answers is stored as wrong;
  - per-part Scores are right, partly right counts as half, and the latest Attempt counts;
  - re-marking after a published correction happens, and the Teacher's Flag decisions stay.
- *Done and Class progress:*
  - Done is correct for Exercises, Lessons and Modules, including a new item un-Doing a Module;
  - Class progress figures are correct and suppressed below 5 Students.
- *Flags:*
  - flagging the same short answer twice in one Attempt is refused;
  - a retry withdraws an open Flag;
  - changing a Flagged mark from 0 of 2 to 2 of 2 updates the Student's Score and the class average.
- *Preview:*
  - completing an Exercise in Preview leaves Class progress figures and attempt counts unchanged;
  - a Draft opened in Preview stays Draft and hidden.
- *Catalog lifecycle:*
  - progress in an unpublished Subject returns on republish;
  - unpublishing a Subject adds an audit entry with the item and time;
  - a Lesson drafted from Questions stays Draft until Publish;
  - a Question containing a script tag is returned literally on QuestionQueue.
- *Safeguards:*
  - the 51st Assistant message in a day is refused with a clear message;
  - the 21st wrong Join code from one address in an hour is refused;
  - after a code reset, the old Invite link shows the code is no longer valid;
  - a fake .png is refused.
- *Guard (with stand-ins):*
  - a blocked prompt leaves no trace in the database or logs;
  - only its category count increases;
  - a blocked Question adds nothing to the Conversation;
  - a Question with a classmate's name and a health detail does not appear in My questions or on QuestionQueue;
  - a short answer blocked by the Guard is not submitted.
- *Deletion:*
  - deleting a Student account removes Attempts and Conversations within 30 days, simulated by running the scheduled job;
  - deleting a Conversation removes its Questions from trends;
  - removing a Student from the Roster deletes their data;
  - Questions about a deleted Subject leave trends.

**Seam 2: the outside services (AI Gateway, email, file storage).** This is the one adapter where the server talks to the AI models, Resend and Vercel Blob. Server tests plug stand-ins in here.

*With stand-ins, tests check:*
- When the Guard is down, no prompt reaches the main model.
- When the AI service is down, the Question remains in the Conversation with a Retry state.
- When the AI is down or the budget is exhausted, a short answer becomes Awaiting marking and is marked later.
- When the Simulation assistant fails, the last working version is kept.
- A logged request to the model contains no Student name or email, and never an Answer key.
- Registering a new passkey sends an email to the Teacher's address.
- Recovery and inactive-account warning emails go out.
- Spending-limit and repeated-failure alerts reach the Teacher.

*A small set of checks runs against the real services:*
- a media link copied out of the app stops working after 15 minutes;
- the real Guard stops a Question with a classmate's name and a health detail;
- an email actually arrives.

A handful of sample checks catches obvious failures in AI marking and drafting, not fairness in general.

**Seam 3: the pages in a real browser.** These are a few slow end-to-end tests on top of the server with stand-ins. They check:

- Simulation code that calls fetch to an outside address is blocked;
- Simulation code cannot read the app's cookie or the parent page;
- a frozen Simulation is stopped with a "could not load" message;
- after a Guard block, the Student's text remains in the message field and nothing is added to the Conversation;
- Retry appears when the AI fails, and typed answers survive a save error;
- labels can be dragged onto spots, and the right area can be clicked;
- switching to Dansk changes the labels at once;
- Preview lets the Teacher try a Draft.

How pages look is checked by eye against design/DESIGN.md and design/tokens.css, not by tests.

**Which modules are tested where.** At Seam 1: identity and access, Class and joining, Catalog lifecycle, Visualization library rules, scoring, short answer marking flow, Flags, Done and progress, Class progress, Assistant limits and Conversations, Guard handling, Question trends, Preview, My account and retention, and audit. At Seam 2: the outside-services adapter itself. At Seam 3: the Simulation sandbox and the interactive Exercise and Assistant screens.

**Prior art.** None. This is a new app with no existing tests. The first tests at each seam set the pattern for the rest.

## Out of Scope

- Payments of any kind; the app is free to the Class.
- More than one Teacher, more than one Class, a class switcher, or Teacher sign-up.
- Any per-Student view of results for the Teacher, such as a gradebook or names next to Scores.
- The Teacher replying to, reviewing or correcting individual Assistant answers.
- A separate Module page, and locking Lessons or Exercises.
- A second language version of Teacher-written content.
- Teachers inventing their own Exercise types. New types come only in new app versions.
- Editing Simulation code by hand, and Students prompting changes to a Simulation.
- A general Teacher assistant on pages other than Question trends and SimulationBuilder.
- Importing the Catalog from a school course catalog or learning platform.
- Email verification at Student sign-up, and Students changing their school email.
- Teacher marking of ordinary short answers. The Teacher only reviews Flagged ones.
- Running Simulation code on the server.
- A bespoke designed page. Pages follow the sketches with the tokens only.

## Further Notes

**Steps for the person before real use.** The school's approval with a data processing agreement, and the move to Vercel Pro, are already done. Still to do:

- Accept Neon's terms for the Vercel team, and keep the database in Frankfurt.
- Install Resend and accept its terms.
- Set up a sending domain with Resend's DNS records. Until then, email reaches only the person's own address, so emailed Invite links wait.
- Enable AI Gateway, choose models from EU-hosted or zero-data-retention providers, and set a monthly spending limit.
- Provide TEACHER_EMAIL.

**Interpretations made while synthesising, to check with the person if any is wrong:**

- *Exact match on short answers.* An answer equal to the Model answer, ignoring capitals and extra spaces, is marked right without calling the AI. This reconciles Q2.1 and Q3.1 with the single Model answer of Q4.1. Such an answer is not labelled AI-marked and cannot be Flagged.
- *Guard down during short answer marking.* This is treated like the AI being unavailable: the Attempt is saved as Awaiting marking, and the Guard runs before marking resumes. If the Guard then blocks the text, the text is erased, that part is left unmarked, and the Student is asked on the Exercise to rephrase it in a retry.
- *Share right on Class progress* means the share of Students whose latest Attempt scored 100%.
- *Minimum of 5 Students.* For Subject and Lesson figures, this means 5 distinct Students with an Attempt on anything inside the item.
- *Re-marking timing.* Re-marking after a correction happens when the corrected Exercise is published, because Students only ever see published versions (Q8.1).
- *Lesson Exercises and Publish.* A Lesson's own Exercises are published with the Lesson. Module Exercises have their own Publish.

**Wording.** The page sketched as QuestionQueue is the Question trends page. Use "Question trends" in labels and copy, per the glossary.

**Alerts.** The Teacher is notified by email when AI calls keep failing or the spending limit is reached.
