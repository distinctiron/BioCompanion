/** The shape of a Join code and the password rule; no server imports, so pages and the server share them. */
export const JOIN_CODE_LENGTH = 8;
export const MIN_PASSWORD_LENGTH = 8;

/** A code as a person types it: any case, with spaces or dashes. */
export function normaliseCode(typed: string): string {
  return typed.toUpperCase().replace(/[\s-]/g, "");
}
