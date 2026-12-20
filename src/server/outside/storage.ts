/** The media store port: private Vercel Blob on the target, memory in tests and check mode. */

/**
 * Where the browser sends a file: straight to Blob with a client token (so no request body
 * passes through a Vercel Function, whose limit is 4.5 MB), or to this app (the stand-in).
 */
export type UploadTarget = { via: "blob"; clientToken: string } | { via: "app" };

export interface MediaStore {
  /** Lets the browser store one file of this type and at most `maxBytes` under `key`, until `validUntil` (ms). */
  uploadTarget(key: string, contentType: string, maxBytes: number, validUntil?: number): Promise<UploadTarget>;
  /** Stores a file under exactly `key`. */
  put(key: string, data: Uint8Array, contentType: string): Promise<{ key: string }>;
  /** A stored file's size and its first `bytes` bytes, without reading the rest. */
  head(key: string, bytes: number): Promise<{ size: number; start: Uint8Array } | undefined>;
  read(key: string): Promise<Uint8Array | undefined>;
  remove(key: string): Promise<void>;
}

/** The stand-in media store: files kept in memory; the browser uploads to the app. */
export function memoryMedia(): MediaStore {
  const files = new Map<string, Uint8Array>();
  return {
    async uploadTarget() {
      return { via: "app" };
    },
    async put(key, data) {
      files.set(key, data);
      return { key };
    },
    async head(key, bytes) {
      const f = files.get(key);
      return f && { size: f.length, start: f.subarray(0, bytes) };
    },
    async read(key) {
      return files.get(key);
    },
    async remove(key) {
      files.delete(key);
    },
  };
}
