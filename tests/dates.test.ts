import { describe, expect, it } from "vitest";
import { fmtAgo, fmtDuration } from "@/lib/dates";

const MIN = 60_000;

describe("fmtDuration", () => {
  it("shows minutes, hours and days in Indonesian", () => {
    expect(fmtDuration(0)).toBe("0 menit");
    expect(fmtDuration(45 * MIN + 30_000)).toBe("45 menit");
    expect(fmtDuration(5 * 60 * MIN)).toBe("5 jam");
    expect(fmtDuration((5 * 60 + 12) * MIN)).toBe("5 jam 12 menit");
    expect(fmtDuration((26 * 60 + 5) * MIN)).toBe("1 hari 2 jam");
  });
  it("says baru saja under a minute", () => {
    expect(fmtAgo(30_000)).toBe("baru saja");
    expect(fmtAgo(12 * MIN)).toBe("12 menit lalu");
  });
});
