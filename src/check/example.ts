/**
 * The seeded example each placeholder of a catalog route stands for: the Subject Cell Biology, its
 * Lesson Diffusion, the picture placed in it and the visualization-based Exercise on that picture.
 * Their ids are fixed (see withFixedIds), the same on every check server.
 */
const EXAMPLE: Record<string, string> = {
  "[id]": "00000000-0000-4000-8000-000000000004",
  // The Subject by its own name, as the factory writes the Teacher's catalog routes (/teacher/catalog/[subjectId]/…).
  "[subjectId]": "00000000-0000-4000-8000-000000000004",
  "[lessonId]": "00000000-0000-4000-8000-00000000000b",
  "[vizId]": "00000000-0000-4000-8000-000000001000",
  "[exerciseId]": "00000000-0000-4000-8000-000000001001",
  // The Simulation Exercises seeded in Membranes (see seedSimulations): "Trace the transport path", the one that tries to leak, the one that freezes.
  "[simulationId]": "00000000-0000-4000-8000-000000001007",
  "[leakySimulationId]": "00000000-0000-4000-8000-000000001009",
  "[frozenSimulationId]": "00000000-0000-4000-8000-00000000100b",
};

/** What a bare `[id]` stands for after each path word: a Subject after "catalog", and so on. */
const BARE_ID: Record<string, string> = {
  catalog: "[id]",
  lessons: "[lessonId]",
  visualizations: "[vizId]",
  exercises: "[exerciseId]",
};

/** The pages that have an example: the Student's and the Teacher's catalog pages. */
const CATALOG_PAGE = /^\/(teacher\/)?catalog\//;

/**
 * The Exercise page asked for by itself, as the plan names it and not as the catalog places it:
 * /exercises/ and one more segment. The factory opens the page at this address (/exercises/[id]).
 */
const EXERCISE_ALONE = /^\/exercises\/([^/]+)\/?$/;

/** The seeded Simulation Exercises, each by its placeholder: any other placeholder of the Exercise page alone is the first. */
const SIMULATIONS = ["[simulationId]", "[leakySimulationId]", "[frozenSimulationId]"];

const decoded = (segment: string) => {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
};

/** A placeholder in angle brackets (<id>) is the same as in square ones: both are written [id] here. */
const squared = (segment: string) => decoded(segment).replace(/^<(.*)>$/, "[$1]");

/**
 * Where the seeded Simulation Exercise is, for the Exercise page asked for by itself with a
 * placeholder (/exercises/[id], /exercises/<id>, encoded or not); undefined for an id or any other word.
 */
function simulationAddress(segment: string): string | undefined {
  const name = squared(segment);
  if (!/^\[.+\]$/.test(name)) return undefined;
  return `/catalog/${EXAMPLE["[id]"]}/exercises/${EXAMPLE[SIMULATIONS.includes(name) ? name : "[simulationId]"]}`;
}

/**
 * In check mode a catalog page opened with its route's placeholders left in the address
 * (/catalog/[id]/exercises/[exerciseId]) shows the seeded example: this is the example's address,
 * or undefined when the address has no placeholder. Real ids pass through untouched, and outside
 * check mode there is no example, so a placeholder is "not found" there. The Exercise page asked
 * for by itself (/exercises/[id]) is the seeded Simulation Exercise, in the catalog where it lives.
 */
export function exampleAddress(pathname: string, checkMode: boolean): string | undefined {
  if (!checkMode) return undefined;
  const alone = EXERCISE_ALONE.exec(pathname);
  if (alone) return simulationAddress(alone[1]);
  if (!CATALOG_PAGE.test(pathname)) return undefined;
  const segments = pathname.split("/");
  // The SimulationBuilder opens only a Simulation Exercise: there, any Exercise placeholder is the seeded Simulation.
  const builder = segments[segments.length - 1] === "simulation";
  const example = segments.map((segment, i) => {
    // A bare [id] or <id> is known by the word before it.
    const d = decoded(segment);
    const name = squared(segment);
    // The one bare <id> that is not the same as [exerciseId] is an Exercise: it is the seeded Simulation, the page that has most to show.
    if (d === "<id>" && segments[i - 1] === "exercises") return EXAMPLE["[simulationId]"];
    if (builder && segments[i - 1] === "exercises" && /^\[.+\]$/.test(name) && !SIMULATIONS.includes(name)) return EXAMPLE["[simulationId]"];
    return EXAMPLE[name === "[id]" && i > 0 ? (BARE_ID[segments[i - 1]] ?? name) : name] ?? segment;
  });
  return example.some((segment, i) => segment !== segments[i]) ? example.join("/") : undefined;
}
