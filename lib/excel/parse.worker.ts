import * as XLSX from "xlsx";
import { magic, types } from "../validation";
import type { Sheet } from "./inspect";
self.onmessage = async ({ data: file }: { data: File }) => {
  try {
    const ext = file.name.split(".").pop()!.toLowerCase() as keyof typeof types;
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!magic(ext, bytes.subarray(0, 512))) {
      if ((ext === "xlsx" || ext === "xlsm") && magic("xls", bytes))
        throw new Error(
          "File mungkin diproteksi password. Buka proteksinya di Excel.",
        );
      throw new Error("Isi file tidak sesuai ekstensi atau file korup.");
    }
    const book = XLSX.read(bytes, {
      type: "array",
      sheetRows: ext === "csv" ? 0 : 20,
      cellHTML: false,
      bookVBA: false,
    });
    if (!book.SheetNames.length) throw new Error("Workbook kosong atau korup.");
    const sheets: Sheet[] = book.SheetNames.map((name) => {
      const s = book.Sheets[name];
      const ref = s["!fullref"] || s["!ref"];
      const end = ref ? XLSX.utils.decode_range(ref).e : { r: -1, c: -1 };
      const rows = end.r + 1,
        cols = end.c + 1;
      const sample = Array.from({ length: Math.min(20, rows) }, (_, r) =>
        Array.from({ length: Math.min(64, cols) }, (_, c) => {
          const cell = s[XLSX.utils.encode_cell({ r, c })];
          return cell
            ? String(cell.w ?? cell.v ?? (cell.f ? "=" + cell.f : "")).slice(
                0,
                2048,
              )
            : "";
        }),
      );
      return { name, rows, cols, sample };
    });
    const over =
      sheets.some((s) => s.cols > 18278) ||
      sheets.reduce((sum, s) => sum + s.rows * s.cols, 0) > 10000000;
    const warnings = [
      ...(ext === "xlsm" ? ["Macro VBA tidak ikut terkonversi."] : []),
      ...(over
        ? ["File melebihi batas 10 juta sel atau 18.278 kolom Google Sheets."]
        : []),
      ...(sheets.some((s) => s.cols > 64)
        ? ["Pratinjau menampilkan 64 kolom pertama. Semua kolom tetap dikirim."]
        : []),
    ];
    self.postMessage({ sheets, warnings, over });
  } catch (e) {
    const message = e instanceof Error ? e.message : "";
    self.postMessage({
      error: /password|encrypt/i.test(message)
        ? "File diproteksi password. Hapus password di Excel lalu coba lagi."
        : message.startsWith("Isi file")
          ? message
          : "File korup atau tidak dapat dibaca. Simpan ulang di Excel.",
    });
  }
};
