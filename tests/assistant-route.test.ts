import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/app-context", () => ({
  signedInPerson: async () => ({ id: "p1", role: "Student" }),
  jsonBody: async (req: Request) => req.json(),
  assistantStore: async () => ({
    ask: async () => {
      const e = new Error("connection to db://secret-password failed");
      e.name = "DatabaseDown";
      throw e;
    },
  }),
}));

afterEach(() => vi.restoreAllMocks());

describe("POST /api/assistant when asking fails inside the app", () => {
  it("tells the browser the Assistant is unavailable, and logs the error's kind but not its text", async () => {
    const lines: string[] = [];
    vi.spyOn(console, "log").mockImplementation((line: unknown) => void lines.push(String(line)));
    const { POST } = await import("../app/api/assistant/route");
    const res = await POST(new Request("http://localhost/api/assistant", { method: "POST", body: JSON.stringify({ text: "Hi", path: "/catalog" }) }));
    expect(await res.text()).toContain('"reason":"ai-down"');
    const logged = lines.join("\n");
    expect(logged).toContain("DatabaseDown");
    expect(logged).toContain("assistant");
    expect(logged).not.toContain("secret-password");
  });
});
