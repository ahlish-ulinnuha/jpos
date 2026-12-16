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
  it("keeps the email-login flag only for owners", async () => {
    const owner = await signSession({ userId: "u1", outletId: "o1", name: "Owner", role: "OWNER", via: "email" });
    expect((await verifySession(owner))?.via).toBe("email");
    const kasir = await signSession({ userId: "u2", outletId: "o1", name: "K", role: "KASIR", via: "email" });
    expect((await verifySession(kasir))?.via).toBeUndefined();
  });
  it("rejects tampered or missing tokens", async () => {
    const token = await signSession({ userId: "u1", outletId: "o1", name: "Kasir 1", role: "KASIR" });
    expect(await verifySession(token.slice(0, -2) + "xx")).toBeNull();
    expect(await verifySession(undefined)).toBeNull();
  });
});

describe("outlet login (device)", () => {
  it("round-trips a device token and checks the outlet password version", async () => {
    const { signDevice, verifyDevice, deviceAllowed } = await import("@/lib/session");
    const device = await verifyDevice(await signDevice({ outletId: "o1", v: 2 }));
    expect(device).toEqual({ outletId: "o1", v: 2 });
    expect(deviceAllowed({ id: "o1", loginPasswordHash: null, loginVersion: 0 }, null)).toBe(true);
    expect(deviceAllowed({ id: "o1", loginPasswordHash: "h", loginVersion: 2 }, device)).toBe(true);
    expect(deviceAllowed({ id: "o1", loginPasswordHash: "h", loginVersion: 3 }, device)).toBe(false);
    expect(deviceAllowed({ id: "o2", loginPasswordHash: "h", loginVersion: 2 }, device)).toBe(false);
    expect(deviceAllowed({ id: "o1", loginPasswordHash: "h", loginVersion: 2 }, null)).toBe(false);
    expect(await verifyDevice("rusak")).toBeNull();
  });
});
