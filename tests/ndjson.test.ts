import { describe, expect, it } from "vitest";
import { readJsonLines } from "../src/ui/ndjson";

const streamOf = (...pieces: string[]) =>
  new Response(new ReadableStream({ start(c) { for (const p of pieces) c.enqueue(new TextEncoder().encode(p)); c.close(); } }));

describe("reading a streamed reply line by line", () => {
  it("hands over each JSON line in order, even when a line is split across pieces", async () => {
    const seen: unknown[] = [];
    await readJsonLines(streamOf('{"a":1}\n{"b"', ':2}\n\n{"c":3}\n'), (line) => seen.push(line));
    expect(seen).toEqual([{ a: 1 }, { b: 2 }, { c: 3 }]);
  });

  it("fails when there is no body to read", async () => {
    await expect(readJsonLines(new Response(null), () => {})).rejects.toThrow();
  });
});
