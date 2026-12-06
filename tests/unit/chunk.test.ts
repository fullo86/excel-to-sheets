import { it, expect } from "vitest";
import { CHUNK, chunkEnd } from "../../lib/upload/resumable";
it("chunk selaras dan potongan terakhir tepat", () => {
  expect(CHUNK % (256 * 1024)).toBe(0);
  expect(chunkEnd(CHUNK, CHUNK + 7)).toBe(CHUNK + 7);
});
