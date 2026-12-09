import { describe, expect, it } from "vitest";

import { calcTotal } from "@/lib/catalog";

describe("order total", () => {
  it("sums catalog price times quantity for every line", () => {
    // Мотыль 290 × 2 + Малёк 380 × 1
    expect(calcTotal([{ id: "motyl-25", qty: 2 }, { id: "malek-40", qty: 1 }])).toBe(960);
  });

  it("rejects products that are not in the catalog", () => {
    expect(() => calcTotal([{ id: "nope", qty: 1 }])).toThrow();
  });
});
