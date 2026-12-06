import { it, expect, vi, afterEach } from "vitest";
import { upload, CHUNK } from "../../lib/upload/resumable";
afterEach(() => vi.unstubAllGlobals());
it("melanjutkan 40 MiB dari posisi yang dilaporkan Drive setelah respons PUT hilang", async () => {
  vi.stubGlobal("navigator", { onLine: true });
  let saved = 0,
    interrupted = false;
  const size = 40 * 1024 ** 2;
  const mock = vi.fn(async (_url: string, init: RequestInit) => {
    const range = (init.headers as Record<string, string>)["Content-Range"];
    if (range.startsWith("bytes */"))
      return new Response(null, {
        status: 308,
        headers: saved ? { Range: "bytes=0-" + (saved - 1) } : {},
      });
    const match = range.match(/bytes (\d+)-(\d+)/)!;
    expect(Number(match[1])).toBe(saved);
    if (!interrupted && saved === CHUNK) {
      saved += 256 * 1024;
      interrupted = true;
      throw new TypeError("offline");
    }
    saved = Number(match[2]) + 1;
    return saved === size
      ? Response.json({ id: "done" })
      : new Response(null, {
          status: 308,
          headers: { Range: "bytes=0-" + (saved - 1) },
        });
  });
  vi.stubGlobal("fetch", mock);
  const file = new File([new Uint8Array(size)], "besar.xlsx");
  expect(
    await upload(
      "https://www.googleapis.com/upload/mock",
      file,
      "application/octet-stream",
      () => {},
    ),
  ).toBe("done");
  expect(interrupted).toBe(true);
});
