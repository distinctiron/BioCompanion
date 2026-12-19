/**
 * The seeded example each placeholder of a catalog route stands for: the Subject Cell Biology, its
 * Lesson Diffusion, the picture placed in it and the visualization-based Exercise on that picture.
 * Their ids are fixed (see withFixedIds), the same on every check server.
 */
const EXAMPLE: Record<string, string> = {
  "[id]": "00000000-0000-4000-8000-000000000004",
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

const decoded = (segment: string) => {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
};

/**
 * In check mode a catalog page opened with its route's placeholders left in the address
 * (/catalog/[id]/exercises/[exerciseId]) shows the seeded example: this is the example's address,
 * or undefined when the address has no placeholder. Real ids pass through untouched, and outside
 * check mode there is no example, so a placeholder is "not found" there.
 */
export function exampleAddress(pathname: string, checkMode: boolean): string | undefined {
  if (!checkMode || !CATALOG_PAGE.test(pathname)) return undefined;
  const segments = pathname.split("/");
  const example = segments.map((segment, i) => {
    // A placeholder in angle brackets (<id>) is the same as in square ones; a bare <id> is known by the word before it.
    const d = decoded(segment);
    const name = d.replace(/^<(.*)>$/, "[$1]");
    // The one bare <id> that is not the same as [exerciseId] is an Exercise: it is the seeded Simulation, the page that has most to show.
    if (d === "<id>" && segments[i - 1] === "exercises") return EXAMPLE["[simulationId]"];
    return EXAMPLE[name === "[id]" && i > 0 ? (BARE_ID[segments[i - 1]] ?? name) : name] ?? segment;
  });
  return example.some((segment, i) => segment !== segments[i]) ? example.join("/") : undefined;
}
