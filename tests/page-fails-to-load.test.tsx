import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { LANG_COOKIE, languageOf, langFromCookies } from "@/i18n/labels";
import GlobalError from "../app/global-error";

const ana = { id: "1", email: "ana@biology.example", name: "Ana", role: "Student" as const, language: "en" as const };

it("the signed-in person's language wins over the device's", async () => {
  expect(await languageOf(async () => ana, "da")).toBe("en");
});

it("when finding the signed-in person fails, the language picked on the device is kept", async () => {
  const failing = async () => {
    throw new Error("database is down");
  };
  expect(await languageOf(failing, "da")).toBe("da");
  expect(await languageOf(failing, undefined)).toBe("en");
});

it("the language picked on the device is read from the cookies", () => {
  expect(langFromCookies("theme=x; lang=da")).toBe("da");
  expect(langFromCookies("lang=xx")).toBeUndefined();
  expect(langFromCookies("")).toBeUndefined();
});

it("reads the same cookie the language picker sets", () => {
  expect(langFromCookies(`theme=x; ${LANG_COOKIE}=da`)).toBe("da");
  expect(langFromCookies(`x${LANG_COOKIE}=da`)).toBeUndefined();
});

it("a page whose layout fails to load shows the friendly message with Try again", () => {
  const html = renderToStaticMarkup(<GlobalError error={new Error("down")} reset={() => {}} />);
  expect(html).toContain('role="alert"');
  expect(html).toContain("Something went wrong");
  expect(html).toContain("Try again");
});

it("in check mode the page shown when the layout fails to load still loads the factory's script at the end of its body", () => {
  process.env.FACTORY_CHECK = "1";
  try {
    const html = renderToStaticMarkup(<GlobalError error={new Error("down")} reset={() => {}} />);
    expect(html).toMatch(/<script src="\/__factory\/overlay\.js" defer=""><\/script><\/body>/);
  } finally {
    delete process.env.FACTORY_CHECK;
  }
});
