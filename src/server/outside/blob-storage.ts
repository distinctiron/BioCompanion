import { del, issueSignedToken, presignUrl, put } from "@vercel/blob";
import { linkLifetimeMs, type Storage } from "./storage";

/** The real file storage adapter: private Vercel Blob, read through presigned links. */
export class BlobStorage implements Storage {
  constructor(
    private readonly token: string,
    private readonly lifetimeMs = linkLifetimeMs,
  ) {}

  async put(pathname: string, body: Uint8Array | Blob | ReadableStream, contentType: string) {
    const data = body instanceof Uint8Array ? Buffer.from(body) : body;
    const blob = await put(pathname, data, { access: "private", contentType, addRandomSuffix: true, token: this.token });
    return { pathname: blob.pathname };
  }

  async link(pathname: string) {
    const validUntil = Date.now() + this.lifetimeMs;
    const signed = await issueSignedToken({ token: this.token, pathname, operations: ["get"], validUntil });
    const { presignedUrl } = await presignUrl(signed, { operation: "get", pathname, validUntil, access: "private" });
    return presignedUrl;
  }

  async remove(pathname: string) {
    await del(pathname, { token: this.token });
  }
}
