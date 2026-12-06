import { expect, it, vi, afterEach } from "vitest";
import { clean, magic } from "../../lib/validation";
import { googleError } from "../../lib/errors";

afterEach(() => vi.unstubAllGlobals());
it("menolak executable dan menerima header ZIP", () => {
  expect(magic("xlsx", Uint8Array.of(77, 90))).toBe(false);
  expect(magic("xlsx", Uint8Array.of(80, 75, 3, 4))).toBe(true);
});
it("membersihkan nama Unicode", () =>
  expect(clean("  Biaya\n  Mei ")).toBe("Biaya Mei"));
it("memetakan kuota", () =>
  expect(googleError(403, "storageQuotaExceeded").code).toBe("QUOTA_EXCEEDED"));
