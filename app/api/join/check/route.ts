import { app, jsonBody } from "@/app-context";
import { joining, requestAddress } from "@/joining";

/** POST /api/join/check: whether a typed Join code lets someone join. Wrong codes count against the address. */
export async function POST(req: Request) {
  const { code } = await jsonBody(req);
  const result = await joining((await app()).db).check(typeof code === "string" ? code : "", requestAddress(req.headers));
  return Response.json(result);
}
