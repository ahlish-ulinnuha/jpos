import { beforeAll, describe, expect, it } from "vitest";
import { signSession, verifySession } from "@/lib/session";

beforeAll(() => {
  process.env.AUTH_SECRET = "test-secret-that-is-at-least-32-characters-long";
});

describe("session", () => {
  it("round-trips a signed session", async () => {
    const token = await signSession({ userId: "u1", outletId: "o1", name: "Kasir 1", role: "KASIR" });
    expect(await verifySession(token)).toEqual({ userId: "u1", outletId: "o1", name: "Kasir 1", role: "KASIR" });
  });
  it("rejects tampered or missing tokens", async () => {
    const token = await signSession({ userId: "u1", outletId: "o1", name: "Kasir 1", role: "KASIR" });
    expect(await verifySession(token.slice(0, -2) + "xx")).toBeNull();
    expect(await verifySession(undefined)).toBeNull();
  });
});
