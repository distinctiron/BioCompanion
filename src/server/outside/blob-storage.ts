import type { MediaStore } from "./storage";

/** The real media store adapter: private Vercel Blob. */
export function blobMedia(token: string): MediaStore {
  return {
    async uploadTarget(key, contentType, maxBytes, validUntil = Date.now() + 60 * 60_000) {
      const { generateClientTokenFromReadWriteToken } = await import("@vercel/blob/client");
      const clientToken = await generateClientTokenFromReadWriteToken({
        token, pathname: key, allowedContentTypes: [contentType], maximumSizeInBytes: maxBytes, validUntil, addRandomSuffix: false, allowOverwrite: false,
      });
      return { via: "blob", clientToken };
    },
    async put(key, data, contentType) {
      const { put } = await import("@vercel/blob");
      const blob = await put(key, Buffer.from(data), { access: "private", contentType, token, addRandomSuffix: false });
      return { key: blob.pathname };
    },
    async head(key, bytes) {
      const { get } = await import("@vercel/blob");
      const found = await get(key, { access: "private", token });
      if (!found || !found.stream) return undefined;
      const reader = found.stream.getReader();
      const parts: Uint8Array[] = [];
      let have = 0;
      while (have < bytes) {
        const { done, value } = await reader.read();
        if (done) break;
        parts.push(value);
        have += value.length;
      }
      await reader.cancel();
      const start = new Uint8Array(Buffer.concat(parts).subarray(0, bytes));
      return { size: found.blob.size ?? have, start };
    },
    async read(key) {
      const { get } = await import("@vercel/blob");
      const found = await get(key, { access: "private", token });
      if (!found) return undefined;
      return new Uint8Array(await new Response(found.stream).arrayBuffer());
    },
    async remove(key) {
      const { del } = await import("@vercel/blob");
      await del(key, { token });
    },
  };
}
