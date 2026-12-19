"use client";
import { useState, type FormEvent } from "react";
import type { StartResult, UploadResult } from "@/media";

type Labels = { title: string; file: string; accepted: string; noSimulations: string; upload: string; uploading: string; titlePlaceholder: string };

const postJson = async <T,>(url: string, body: unknown): Promise<T> =>
  (await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })).json();

/**
 * MediaUpload's form. The file goes from the browser straight to the media store (Vercel Blob,
 * or the app itself in check mode), never through a request to the app's functions, so it may be up to 200 MB.
 */
export function UploadForm({ labels }: { labels: Labels }) {
  const [busy, setBusy] = useState(false);
  const go = (query: string) => window.location.assign(`/teacher/media?${query}`);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const file = form.get("file");
    if (!(file instanceof File) || file.size === 0) return go("problem=file");
    setBusy(true);
    try {
      const started = await postJson<StartResult>("/api/media", { title: form.get("title"), filename: file.name, size: file.size });
      if (!started.ok) return go(`problem=${started.problem}`);
      if (started.target.via === "blob") {
        const { put } = await import("@vercel/blob/client");
        await put(started.pathname, file, { access: "private", token: started.target.clientToken, contentType: started.contentType, multipart: file.size > 20 * 1024 * 1024 });
      } else {
        const sent = await fetch("/api/media/file", { method: "PUT", headers: { "x-upload-ticket": started.ticket }, body: file });
        if (!sent.ok) return go("problem=failed");
      }
      const done = await postJson<UploadResult>("/api/media/done", { ticket: started.ticket });
      go(done.ok ? "uploaded=1" : `problem=${done.problem === "file" ? "failed" : done.problem}`);
    } catch {
      go("problem=failed");
    }
  }

  return (
    <form className="form panel" onSubmit={submit} aria-label={labels.file} aria-busy={busy}>
      <h2>{labels.file}</h2>
      <label className="field">{labels.title}<input name="title" required placeholder={labels.titlePlaceholder} /></label>
      <label className="field">{labels.file}<input name="file" type="file" accept=".glb,.png,.jpg,.jpeg,.mp4" required /></label>
      <p className="muted">{labels.accepted}</p>
      <p className="muted">{labels.noSimulations}</p>
      <div><button type="submit" className="btn primary" disabled={busy}>{busy ? labels.uploading : labels.upload}</button></div>
    </form>
  );
}
