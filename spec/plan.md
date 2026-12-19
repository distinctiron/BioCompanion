# Biology Companion: the plan

Agreed with the person who asked for the app, page by page. The pages themselves are in `app.ui`, as sketches: they say what is on each page and where it leads, not how it looks (see `../design`).

## Roles

- **Student**: Browses subjects, studies visualizations, does exercises and asks questions
- **Teacher**: Builds the catalog, uploads visualizations, writes exercises, builds simulations natively and uses question trends for curriculum insights

## Flows

### Browse the catalog and open a subject (accepted) (Student)

1. Sign in → page `Login`
2. Browse subjects → page `Catalog`
3. Open a subject → page `SubjectDetail`

### Complete an interactive exercise (accepted) (Student)

1. Open a subject → page `SubjectDetail`
2. Open a lesson or exercise → page `Exercise`
3. Run the exercise → page `Exercise`
4. See progress → page `Progress`

### Ask a question (accepted) (Student)

1. Click Assistant pinned at the bottom of the left panel → page `AssistantLauncher`
2. Ask a question in the modal panel → page `AssistantModalInput`
3. View the instant answer in the modal → page `AssistantModalAnswer`
4. Find past answers later → page `Questions`

### Build a subject in the catalog (accepted) (Teacher)

1. Sign in → page `Login`
2. Organize modules → page `CatalogEditor`
3. Write the lesson text and embed content → page `CatalogEditor`
4. Upload a visualization → page `MediaUpload`

### Add an interactive exercise (accepted) (Teacher)

1. Open the catalog editor → page `CatalogEditor`
2. Choose an exercise type and write it → page `ExerciseEditor`
3. Tie it to a module or lesson → page `ExerciseEditor`
4. Configure the chosen type's settings → page `ExerciseEditor`
5. Build a simulation if that type is chosen → page `SimulationBuilder`
6. Pair the exercise with questions → page `ExerciseEditor`

### Browse the catalog, open a subject, and open a lesson (accepted) (Student)

1. Sign in → page `Login`
2. Browse subjects → page `Catalog`
3. Open a subject → page `SubjectDetail`
4. Open a lesson → page `Lesson`

### Explore a visualization (accepted) (Student)

1. Open a subject → page `SubjectDetail`
2. View the visualization → page `Visualization`

### Join the class (Student)

1. Open the invite or enter the join code → page `JoinClass`
2. Create an account → page `SignUp`
3. Arrive at the course catalog → page `Catalog`

### Use question trends for curriculum insights (accepted) (Teacher)

1. See the questions students ask, grouped by area → page `QuestionQueue`
2. Explore grouped themes and gaps → page `QuestionQueue`
3. Ask the curriculum assistant for insights → page `QuestionQueue`
4. Draft a lesson from a group of questions → page `QuestionQueue`
5. Edit and publish the draft lesson → page `CatalogEditor`

### Set up the class and invite students (Teacher)

1. Create the class → page `ClassSetup`
2. Share the join code or invite links → page `InviteStudents`
3. See who has joined → page `ClassRoster`

### Remove or unpublish a subject (Teacher)

1. Find the subject → page `CatalogEditor`
2. Unpublish or delete it → page `CatalogEditor`

### See how the class is doing (Teacher)

1. Open Class progress → page `ClassProgress`
2. See where the class is struggling → page `ClassProgress`

### Remove a student from the class (Teacher)

1. Open the class roster → page `ClassRoster`
2. Choose the student and remove them → page `ClassRoster`
3. Confirm that this deletes their account and everything they stored → page `ClassRoster`

### Delete a visualization from the library (Teacher)

1. Find the visualization in the library → page `MediaUpload`
2. Choose to delete it → page `MediaUpload`
3. See the lessons where it is used and confirm → page `MediaUpload`

### Generate a visualization with the assistant (Milestone 1) (Teacher)

1. Open the local generation studio, no sign-in → page `GenerationStudio`
2. Describe the visualization to the assistant → page `GenerationStudio`
3. Preview it as a student would → page `GenerationStudio`
4. Approve the draft or ask for changes → page `GenerationStudio`

### Generate an interactive exercise with the assistant (Milestone 1) (Teacher)

1. Pick an exercise type and describe it → page `GenerationStudio`
2. Preview and try the exercise → page `GenerationStudio`
3. Approve the draft or ask for changes → page `GenerationStudio`

### Give feedback on the prototype (Milestone 1) (Teacher)

1. Rate a generated draft and leave feedback → page `GenerationStudio`

### Delete a past conversation (Student)

1. Open My questions → page `Questions`
2. Choose a conversation → page `Questions`
3. Delete it and confirm → page `Questions`

### Manage my account (Student)

1. Open My account from the side menu → page `MyAccount`
2. Change the app language → page `MyAccount`
3. Download my data → page `MyAccount`
4. Delete my account after confirming → page `MyAccount`

### Flag an AI-marked short answer (Student)

1. See the short answer marked by AI → page `Exercise`
2. Flag the mark as wrong → page `Exercise`
3. See that it is waiting for the teacher's review → page `Exercise`
4. See the teacher's decision on the flagged mark → page `Exercise`

### Review flagged short answers (Teacher)

1. Open the flagged answers → page `FlaggedAnswers`
2. Read a flagged answer without the student's name → page `FlaggedAnswers`
3. Keep or change the mark → page `FlaggedAnswers`

### Preview content as a student (Teacher)

1. Open a lesson or exercise, including a draft → page `CatalogEditor`
2. Press Preview → page `CatalogEditor`
3. Try the lesson as a student would, nothing saved or counted → page `Lesson`
4. Try the exercise as a student would, nothing saved or counted in Class progress → page `Exercise`

## Pages

- `Login`
- `Catalog`
- `SubjectDetail`
- `Visualization`
- `Exercise`
- `Progress`
- `Questions`
- `CatalogEditor`
- `MediaUpload`
- `ExerciseEditor`
- `QuestionQueue`
- `Lesson`
- `SimulationBuilder`
- `AssistantLauncher`
- `AssistantModalInput`
- `AssistantModalAnswer`
- `JoinClass`
- `SignUp`
- `ClassSetup`
- `InviteStudents`
- `ClassRoster`
- `ClassProgress`
- `MyAccount`
- `FlaggedAnswers`
- `GenerationStudio`
