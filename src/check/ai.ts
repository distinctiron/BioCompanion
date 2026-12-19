import { app, jsonBody, notFound } from "../app-context";

/**
 * GET /__check/ai: what the stand-in AI has been sent. The prompts that reached the main model, the
 * Guard's anonymous block counts and the server log lines, so a test can check what left the app.
 * POST /__check/ai {"main": "down"|"up", "guard": "down"|"up"} switches the stand-in AI services off and on.
 * Check mode only.
 */
export async function checkAi(req: Request): Promise<Response> {
  const { settings, services } = await app().catch(() => ({ settings: { checkMode: false }, services: undefined }));
  const check = services?.guarded.check;
  if (!settings.checkMode || !check) return notFound();
  if (req.method === "POST") {
    const body = await jsonBody(req);
    if (body.main === "down") check.ai.mainModelIsDown();
    if (body.main === "up") check.ai.mainModelIsUp();
    if (body.guard === "down") check.ai.guardIsDown();
    if (body.guard === "up") check.ai.guardIsUp();
    return Response.json({ ok: true });
  }
  return Response.json({ mainModelPrompts: check.ai.promptsToMainModel(), guardBlockCounts: await services!.guarded.guardBlockCounts(), logLines: check.logLines() });
}
