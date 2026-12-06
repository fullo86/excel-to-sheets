export const CHUNK = 5 * 1024 * 1024;
export function chunkEnd(start: number, total: number) {
  return Math.min(start + CHUNK, total);
}
export class CorsUnavailable extends Error {}
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function online() {
  if (!navigator.onLine)
    await new Promise<void>((r) =>
      window.addEventListener("online", () => r(), { once: true }),
    );
}
export async function upload(
  url: string,
  file: File,
  mime: string,
  progress: (n: number) => void,
) {
  let offset = 0,
    probe = true,
    first = true,
    failures = 0;
  for (;;) {
    await online();
    const end = chunkEnd(offset, file.size);
    let response: Response;
    try {
      response = await fetch(url, {
        method: "PUT",
        credentials: "omit",
        referrerPolicy: "no-referrer",
        headers: {
          "Content-Type": mime,
          "Content-Range": probe
            ? "bytes */" + file.size
            : `bytes ${offset}-${end - 1}/${file.size}`,
        },
        body: probe ? null : file.slice(offset, end),
        signal: AbortSignal.timeout(120000),
      });
    } catch {
      if (!navigator.onLine) {
        probe = true;
        continue;
      }
      if (first && failures >= 2) throw new CorsUnavailable();
      if (++failures > 5)
        throw new Error("Koneksi ke Drive terputus. Coba lagi.");
      await pause((2 ** failures + Math.random()) * 250);
      probe = true;
      continue;
    }
    first = false;
    if (response.ok) {
      const data = await response.json();
      if (typeof data.id !== "string")
        throw new Error("ID hasil konversi tidak tersedia.");
      progress(100);
      return data.id as string;
    }
    if (response.status === 308) {
      const range = response.headers.get("Range");
      const match = range?.match(/^bytes=0-(\d+)$/);
      const next = match ? Number(match[1]) + 1 : 0;
      if (next < offset || next > file.size || (!probe && next === offset)) {
        if (!range && !offset)
          throw new Error(
            "Drive tidak menampilkan posisi byte. Unggahan dihentikan agar data tidak dikirim ulang.",
          );
        if (++failures > 5) throw new Error("Posisi unggahan tidak valid.");
        probe = true;
        await pause(500);
        continue;
      }
      if (next > offset) failures = 0;
      offset = next;
      progress(Math.floor((100 * offset) / file.size));
      probe = offset === file.size;
      if (probe && ++failures > 5)
        throw new Error("Drive belum menyelesaikan konversi.");
      continue;
    }
    if (
      (response.status === 429 || response.status >= 500) &&
      ++failures <= 5
    ) {
      await pause((2 ** failures + Math.random()) * 250);
      probe = true;
      continue;
    }
    const b = await response.json().catch(() => ({}));
    throw new Error(
      b.error?.errors?.[0]?.reason === "storageQuotaExceeded"
        ? "Penyimpanan Google Drive penuh."
        : response.status === 404
          ? "Sesi unggahan kedaluwarsa. Pilih file kembali."
          : "Drive menolak unggahan. Periksa izin dan format file.",
    );
  }
}
