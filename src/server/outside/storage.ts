/** The file storage port: private Vercel Blob on the target, memory in tests and check mode. */
export interface Storage {
  /** Stores a file privately under `pathname` (made unique); returns where it is. */
  put(pathname: string, body: Uint8Array | Blob | ReadableStream, contentType: string): Promise<{ pathname: string }>;
  /** A link to read the file that stops working after 15 minutes. */
  link(pathname: string): Promise<string>;
  remove(pathname: string): Promise<void>;
}

/** How long a media link works. */
export const linkLifetimeMs = 15 * 60_000;

/** The stand-in storage: files kept in memory. Its links name a path under /__check/media. */
export class MemoryStorage implements Storage {
  private files = new Map<string, { body: unknown; contentType: string }>();
  private counter = 0;

  constructor(private readonly now: () => Date = () => new Date()) {}

  async put(pathname: string, body: Uint8Array | Blob | ReadableStream, contentType: string) {
    const dot = pathname.lastIndexOf(".");
    const unique = dot > 0 ? `${pathname.slice(0, dot)}-${++this.counter}${pathname.slice(dot)}` : `${pathname}-${++this.counter}`;
    this.files.set(unique, { body, contentType });
    return { pathname: unique };
  }

  async link(pathname: string) {
    const until = this.now().getTime() + linkLifetimeMs;
    return `/__check/media/${pathname}?until=${until}`;
  }

  async remove(pathname: string) {
    this.files.delete(pathname);
  }

  /** The stored file, for whatever serves stand-in links in check mode. */
  file(pathname: string) {
    return this.files.get(pathname);
  }
}
