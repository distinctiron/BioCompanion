import type { AiUse, BlockCategory } from "./outside/ai";

/**
 * Structured server logs: one JSON object per line, on stdout.
 *
 * Every entry is built here from fixed fields of known shape: methods, paths
 * without their query, status codes, timings, constant names and categories.
 * No entry takes free text, so Question text, answers, names, emails, passwords,
 * keys and blocked prompts have no way in. Error messages are never logged, only
 * the error's kind, because messages often echo what was sent.
 */
export type LogEntry =
  | { event: "request"; method: string; path: string; status: number; ms: number }
  | { event: "error"; where: string; kind: string }
  | { event: "ai-failure"; use: AiUse; stage: "guard" | "model"; kind: string; code: string }
  | { event: "guard-block"; use: AiUse; category: BlockCategory }
  | { event: "alert-sent"; alert: string };

export type LogSink = (line: string) => void;

export type ServerLog = ReturnType<typeof serverLog>;

export function serverLog(sink: LogSink = (line) => console.log(line)) {
  const write = (entry: LogEntry) => sink(JSON.stringify(entry));
  return {
    request(r: { method: string; url: string; status: number; ms: number }) {
      write({ event: "request", method: safeWord(r.method), path: safePath(r.url), status: r.status, ms: Math.round(r.ms) });
    },
    /** `where` is a constant naming the place in the code, never data. */
    error(where: string, error: unknown) {
      write({ event: "error", where: safeWord(where), kind: errorKind(error) });
    },
    aiFailure(f: { use: AiUse; stage: "guard" | "model"; error: unknown }) {
      const { kind, code } = failureOf(f.error);
      write({ event: "ai-failure", use: f.use, stage: f.stage, kind, code });
    },
    guardBlock(b: { use: AiUse; category: BlockCategory }) {
      write({ event: "guard-block", use: b.use, category: b.category });
    },
    alertSent(alert: string) {
      write({ event: "alert-sent", alert: safeWord(alert) });
    },
  };
}

/** The path alone: the query is dropped and long opaque segments (tokens, codes) are masked. */
function safePath(url: string): string {
  const path = url.split(/[?#]/)[0] || "/";
  return path
    .split("/")
    .map((segment) => (/^[A-Za-z0-9_-]{20,}$/.test(segment) || segment.includes("%40") || segment.includes("@") ? "…" : segment))
    .join("/");
}

function safeWord(value: string): string {
  return /^[A-Za-z0-9_.:-]{1,60}$/.test(value) ? value : "?";
}

function errorKind(error: unknown): string {
  return error instanceof Error ? safeWord(error.name) : typeof error;
}

function failureOf(error: unknown): { kind: string; code: string } {
  if (error instanceof Error && error.name === "AiFailure") {
    const failure = error as Error & { kind?: string; code?: string };
    return { kind: safeWord(failure.kind ?? "unavailable"), code: safeWord(failure.code ?? "?") };
  }
  return { kind: "unavailable", code: errorKind(error) };
}

/** A sink that keeps lines in memory, for tests. */
export function memorySink() {
  const kept: string[] = [];
  return {
    sink: ((line) => kept.push(line)) as LogSink,
    lines: () => [...kept],
    entries: () => kept.map((line) => JSON.parse(line) as LogEntry & Record<string, unknown>),
  };
}
