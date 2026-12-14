import { describe, expect, it } from "vitest";
import { parsePhoto, photoUrl, PHOTO_MAX_BYTES } from "@/lib/photo";

describe("foto produk", () => {
  it("decodes a JPEG data URL", () => {
    const p = parsePhoto("data:image/jpeg;base64," + Buffer.from("halo").toString("base64"));
    expect(p?.mime).toBe("image/jpeg");
    expect(Buffer.from(p!.data).toString()).toBe("halo");
  });
  it("ignores empty values and rejects non-images or huge files", () => {
    expect(parsePhoto("")).toBeNull();
    expect(() => parsePhoto("data:text/html;base64,PGI+")).toThrow();
    expect(() => parsePhoto("data:image/jpeg;base64," + Buffer.alloc(PHOTO_MAX_BYTES + 1).toString("base64"))).toThrow(/terlalu besar/);
  });
  it("versions the photo url", () => {
    expect(photoUrl("abc", 5)).toBe("/foto/abc?v=5");
  });
});
