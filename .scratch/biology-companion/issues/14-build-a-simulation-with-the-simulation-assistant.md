# 14: Build a Simulation with the Simulation assistant

**What to build:** When the Exercise type is Simulation, the Teacher describes it in plain words, watches it run, asks for changes, chooses the adjustable settings and saves it to the Exercise

**Blocked by:** 01: The app's shell and check mode; 02: Outside services and the Guard; 13: Simulations run in a locked frame

**Status:** ready-for-agent

- [ ] Choosing Simulation in the Exercise editor leads to SimulationBuilder. The Teacher describes the Simulation and watches it run in a preview using the same locked frame. There is no code box.
- [ ] The Teacher chooses which settings Students may adjust and saves the Simulation to the Exercise. A Student can then run it.
- [ ] The Teacher's prompts pass the Guard, long replies stream in, and a line says the answers come from an AI and can be wrong.
- [ ] When the Simulation assistant fails, a message appears in the chat. The last working version stays current and the Teacher's request is kept to resend.
- [ ] SimulationBuilder and ExerciseEditor follow the design (Lab Morning colours, Outfit, laid out as sketched), checked at desktop and phone width.

## Pages and their look

This ticket builds or changes the pages `SimulationBuilder`, `ExerciseEditor`, sketched in `spec/app.ui`.

The pages must follow the design: the colours and fonts in design/tokens.css (use its custom properties, never other colours or fonts) and the brief in design/brief.md. There is no designed page: lay the pages out plainly and consistently, as sketched in spec/app.ui.

## End-to-end tests

Written in `e2e/`, test-first, going through the pages as a person would (signed in through the check sign-in), and passing:

- The flow "Add an interactive exercise (accepted)", as Teacher: 1. Open the catalog editor (page CatalogEditor) 2. Choose an exercise type and write it (page ExerciseEditor) 3. Tie it to a module or lesson (page ExerciseEditor) 4. Configure the chosen type's settings (page ExerciseEditor) 5. Build a simulation if that type is chosen (page SimulationBuilder) 6. Pair the exercise with questions (page ExerciseEditor)
