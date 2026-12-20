/** Reads a streamed response of JSON lines (NDJSON), handing each line to `onLine` as it arrives. */
export async function readJsonLines(res: Response, onLine: (line: unknown) => void): Promise<void> {
  const reader = res.body?.getReader();
  if (!reader) throw new Error("no stream");
  const decoder = new TextDecoder();
  let pending = "";
  for (;;) {
    const { done, value } = await reader.read();
    pending += decoder.decode(value, { stream: !done });
    const parts = pending.split("\n");
    pending = parts.pop() ?? "";
    for (const part of parts) if (part.trim()) onLine(JSON.parse(part));
    if (done) break;
  }
  if (pending.trim()) onLine(JSON.parse(pending));
}
