# Biology Companion

The language of this app, settled with the person who commissioned it.

## Language

**Teacher**:
The one person who builds the **Catalog**, runs the **Class** and sees class-wide figures and **Question trends**. There is exactly one.
_Avoid_: admin, instructor, owner

**Student**:
A person who has joined the **Class** with the **Join code** or an **Invite link** and studies the published **Catalog**.
_Avoid_: pupil, user, learner

**Class**:
The single group of **Students** the **Teacher** teaches; everyone in it sees the same **Catalog**.
_Avoid_: group, course, cohort

**Join code**:
The 8-character code that lets a person create a **Student** account in the **Class**; resetting it makes old **Invite links** stop working.
_Avoid_: class code, invite code, access code

**Invite link**:
A link that carries the **Join code**, sent or shared by the **Teacher** so a **Student** can join the **Class**.
_Avoid_: invitation, join link

**Roster**:
The list of **Students** in the **Class**, showing only name, join date and last active.
_Avoid_: student list, members

**Catalog**:
Everything the **Teacher** has built for the **Class**: **Subjects** with their **Modules**, **Lessons**, **Exercises** and **Visualizations**.
_Avoid_: course, curriculum, library

**Subject**:
A top-level area of biology in the **Catalog**, such as Genetics, made of **Modules** and labelled with a **Level**.
_Avoid_: course, topic, unit

**Level**:
A free-text label the **Teacher** gives a **Subject** or the **Class**, such as 'Year 9' or '2.g'.
_Avoid_: year, grade, stage

**Module**:
A named group of **Lessons** and **Exercises** inside a **Subject**, shown as a collapsible section on the subject page and never as its own page.
_Avoid_: unit, chapter, section

**Lesson**:
An article in a **Module**: text blocks with **Visualizations** and **Exercises** placed in the order the **Teacher** sets.
_Avoid_: article, page, reading

**Exercise**:
A scored task of one **Exercise type**, tied to a **Module** or to one **Lesson**, that a **Student** can retry as often as they like.
_Avoid_: task, quiz, activity, assignment

**Exercise type**:
One of the fixed kinds of **Exercise**: quick knowledge check, multiple choice, label the diagram, short answer, ordering, visualization-based or **Simulation**.
_Avoid_: template, format

**Simulation**:
An **Exercise type** in which a **Student** runs a small biological model the **Simulation assistant** wrote, changing only the settings the **Teacher** left adjustable; it is scored by the questions placed beside it.
_Avoid_: model, sim, game

**Visualization**:
A 3D model, image or video the **Teacher** uploads, viewable on its own page or placed in a **Lesson**.
_Avoid_: media, asset, file, upload

**Answer key**:
What the **Teacher** sets as correct for an **Exercise**: the marked option, the **Model answer** for a short answer, the correct labels or areas, or the correct order. **Students** never see it, not even after an **Attempt**.
_Avoid_: solution, correct answer, key

**Attempt**:
One submission of a **Student's** answers to an **Exercise**, scored against its **Answer key**; the latest one counts.
_Avoid_: submission, try, response

**Draft**:
A **Catalog** item **Students** cannot see until the **Teacher** publishes it.
_Avoid_: unpublished, hidden, pending

**Assistant**:
The AI helper pinned at the bottom of every **Student** page that answers biology, progress and app questions in a **Conversation**.
_Avoid_: chatbot, AI tutor, helper

**Conversation**:
A short exchange of **Questions** and answers between one **Student** and the **Assistant**, kept for that **Student** in My questions.
_Avoid_: chat, thread, session

**Question**:
Something a **Student** asks the **Assistant**; counted in **Question trends** under the **Subject** or **Lesson** it was asked from, without who asked.
_Avoid_: query, prompt, message

**Question trends**:
The **Teacher's** page showing **Students'** **Questions** grouped by **Subject**, **Lesson** and theme, with how often each was asked and never by whom.
_Avoid_: question queue, inbox, question overview

**Curriculum assistant**:
The **Teacher's** AI helper on **Question trends** that finds themes and gaps in **Questions** and drafts **Lessons** from them.
_Avoid_: teacher assistant, insights bot

**Simulation assistant**:
The **Teacher's** AI helper in the simulation builder that writes and changes a **Simulation** from plain-word descriptions.
_Avoid_: code assistant, vibe coder

**Class progress**:
The **Teacher's** class-wide figures per **Subject**, **Lesson** and **Exercise**: average score, share right, completion and retries, never per **Student**.
_Avoid_: analytics, gradebook, results, dashboard

**Knowledge check**:
An **Exercise type**: a short set of quick true-or-false or pick-one questions on one idea, scored together as one **Exercise**.
_Avoid_: quiz, quick check, test

**Score**:
The share of an **Exercise**'s parts a **Student** got right in an **Attempt**, shown as a percentage; a short answer marked partly right counts as half.
_Avoid_: grade, mark, points, result

**Visualization library**:
The **Teacher**'s single shared collection of **Visualizations**. Each one can be placed in any number of **Lessons**.
_Avoid_: media library, gallery, uploads

**Done**:
An **Exercise** is done once a **Student** submits an **Attempt**, whatever the **Score**; a **Lesson** is done when all its **Exercises** are done, or once opened if it has none; a **Module** is done when all its **Lessons** and its own **Exercises** are done.
_Avoid_: completed, finished, passed

**Awaiting marking**:
The state of an **Attempt** whose short answer could not be marked yet because the AI was unavailable; it already counts as **Done** and gets its **Score** as soon as it is marked.
_Avoid_: pending, unmarked, in review

**Model answer**:
The one answer the **Teacher** writes for a short answer **Exercise**; a **Student's** answer is judged by whether it captures its meaning, and marked right, partly right or wrong.
_Avoid_: expected answer, accepted answers, reference answer

**AI-marked**:
A short answer in an **Attempt** that the AI judged against the **Model answer**; the **Student** is always shown that it was marked by the AI.
_Avoid_: auto-graded, machine-marked

**Flag**:
A **Student's** one-time request that the **Teacher** check an **AI-marked** short answer they think was marked wrongly. The **Teacher** sees it without who wrote it and keeps or changes the mark, and that decision is final.
_Avoid_: appeal, complaint, report, dispute

**Guard**:
The AI check every **Question**, teacher prompt and AI-marked short answer passes first; anything it blocks for personal details or misuse is not sent on and not kept.
_Avoid_: filter, moderation, safety check

**Published**:
The state of a **Catalog** item that **Students** can see, reached when the **Teacher** presses Publish on a **Draft**; unpublishing makes it hidden again without losing **Students'** progress.
_Avoid_: live, visible, released

**Preview**:
The Teacher trying a **Lesson** or **Exercise**, including **Drafts**, as a **Student** would. No **Attempt** is saved and nothing counts in **Class progress**.
_Avoid_: test run, student view, try-out
