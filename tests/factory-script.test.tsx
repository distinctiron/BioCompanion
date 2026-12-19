import { afterEach, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { FactoryScript } from "@/ui/FactoryScript";

afterEach(() => {
  delete process.env.FACTORY_CHECK;
  delete process.env.FACTORY_PASS_KEY;
});

it("in check mode every page loads the factory's script", () => {
  process.env.FACTORY_CHECK = "1";
  expect(renderToStaticMarkup(<FactoryScript />)).toBe('<script src="/__factory/overlay.js" defer=""></script>');
});

it("outside check mode and without a pass key no page loads it", () => {
  expect(renderToStaticMarkup(<FactoryScript />)).toBe("");
});
