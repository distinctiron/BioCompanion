import { deflateSync } from "node:zlib";
import { withFixedIds, type Database } from "../db/database";
import type { MediaStore } from "../services";
import { media } from "../media";

function crc32(buf: Buffer) {
  let c, crc = ~0;
  for (const b of buf) {
    c = (crc ^ b) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return ~crc >>> 0;
}
function chunk(type: string, data: Buffer) {
  const head = Buffer.alloc(4);
  head.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const tail = Buffer.alloc(4);
  tail.writeUInt32BE(crc32(body));
  return Buffer.concat([head, body, tail]);
}
/** A small solid-colour PNG, so check mode has a picture to show. */
function png(w: number, h: number, rgb: [number, number, number]) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr.set([8, 2, 0, 0, 0], 8);
  const row = Buffer.concat([Buffer.from([0]), Buffer.from(Array.from({ length: w }, () => rgb).flat())]);
  return new Uint8Array(Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(Buffer.concat(Array.from({ length: h }, () => row)))), chunk("IEND", Buffer.alloc(0))]));
}

/**
 * Check mode: one picture in the library, placed in the published Diffusion Lesson. Its id is
 * fixed (taken from far past the ids seed() uses), so its page has the same address on every
 * server instance.
 */
export function seedMedia(db: Database, store: MediaStore, secret: string) {
  return withFixedIds(() => seedPicture(db, store, secret), 0x1000);
}

async function seedPicture(db: Database, store: MediaStore, secret: string) {
  const md = media(db, store, secret);
  if ((await md.library()).length > 0) return;
  const up = await md.upload({ title: "Particles crossing a membrane", filename: "particles.png", data: png(320, 180, [46, 125, 91]) });
  const lesson = (await db.query<{ id: string }>("SELECT id FROM lessons WHERE title = 'Diffusion' LIMIT 1"))[0];
  if (up.ok && lesson) await md.place(lesson.id, up.id);
}
