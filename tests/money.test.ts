import { describe, expect, it } from "vitest";
import { num, rp } from "@/lib/money";

describe("rp", () => {
  it("formats rupiah with dot thousands and no decimals", () => {
    expect(rp(12500)).toBe("Rp 12.500");
    expect(rp(0)).toBe("Rp 0");
    expect(rp(1784056)).toBe("Rp 1.784.056");
  });
  it("handles negatives", () => {
    expect(rp(-3000)).toBe("-Rp 3.000");
  });
  it("num formats without prefix", () => {
    expect(num(5000)).toBe("5.000");
  });
});
