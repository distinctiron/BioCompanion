/** The string entries of a form as name to values (in order), leaving out the names in `skip`. */
export function stringEntries(form: FormData, skip: readonly string[] = []): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const [k, v] of form.entries()) if (typeof v === "string" && !skip.includes(k)) (out[k] ??= []).push(v);
  return out;
}
