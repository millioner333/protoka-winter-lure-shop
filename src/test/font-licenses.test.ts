import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("web font licenses", () => {
  it.each([
    ["Oswald", "Oswald-OFL.txt"],
    ["Golos Text", "Golos-Text-OFL.txt"],
  ])("keeps the commercial embedding license for %s", (family, filename) => {
    const license = readFileSync(resolve("public/fonts/licenses", filename), "utf8");

    expect(license).toContain(`The ${family} Project Authors`);
    expect(license).toContain("SIL OPEN FONT LICENSE Version 1.1");
    expect(license).toContain("embed, modify,");
    expect(license).toContain("redistribute, and sell modified and unmodified copies");
    expect(license).toContain("TERMINATION");
    expect(license).toContain("DISCLAIMER");
  });
});