import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The threat "The AI Gateway key the local prototype needs ends up in the repository or in the browser".
describe("the AI Gateway key", () => {
  const files = execFileSync("git", ["ls-files", "-co", "--exclude-standard"], { encoding: "utf8" }).split("\n").filter(Boolean);

  it("is in no file of the repository", () => {
    const found = files.filter((f) => !f.startsWith("node_modules/")).filter((f) => {
      let text: string;
      try { text = readFileSync(f, "utf8"); } catch { return false; }
      return /\bvck_[A-Za-z0-9_-]{16,}/.test(text) || /^[ \t]*AI_GATEWAY_API_KEY[ \t]*=[ \t]*[^\s#]/m.test(text);
    });
    expect(found).toEqual([]);
  });

  it("is kept in a local environment file that version control ignores", () => {
    expect(execFileSync("git", ["check-ignore", ".env.local"], { encoding: "utf8" }).trim()).toBe(".env.local");
  });
});
