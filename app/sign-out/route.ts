import { signOutResponse } from "@/app-context";

// The menu's Sign out posts here; opening the address itself does the same and leads to Login.
export async function POST(req: Request) {
  return signOutResponse(req);
}

export async function GET(req: Request) {
  return signOutResponse(req);
}
