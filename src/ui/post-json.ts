/** POSTs a JSON body to one of the app's own paths, as the client components call the server. */
export function postJson(path: string, body: unknown = {}): Promise<Response> {
  return fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
}
