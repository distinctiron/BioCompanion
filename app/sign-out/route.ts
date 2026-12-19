import { signOutResponse } from "@/app-context";

export async function POST(req: Request) {
  return signOutResponse(req);
}
