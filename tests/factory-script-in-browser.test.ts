import { expect, it } from "vitest";
import { FACTORY_SCRIPT_SRC, factoryScriptIsServed } from "@/factory/overlay-script";

const answering = (status: number) => {
  const asked: { url: string; method?: string }[] = [];
  const fetcher = async (url: string, init?: { method?: string }) => {
    asked.push({ url, method: init?.method });
    return { ok: status >= 200 && status < 300 };
  };
  return { asked, fetcher };
};

it("inside the factory, where the app serves the factory's script, a page the browser renders alone loads it", async () => {
  const { asked, fetcher } = answering(200);
  expect(await factoryScriptIsServed(fetcher)).toBe(true);
  // It asks only whether the script is there: the page loads it afterwards, once.
  expect(asked).toEqual([{ url: FACTORY_SCRIPT_SRC, method: "HEAD" }]);
});

it("outside the factory, where that path answers 404, the page does not load it", async () => {
  expect(await factoryScriptIsServed(answering(404).fetcher)).toBe(false);
});

it("when the app cannot be reached at all, the page does not load it", async () => {
  const down = async () => {
    throw new Error("network is down");
  };
  expect(await factoryScriptIsServed(down)).toBe(false);
});
