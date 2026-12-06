import { z } from "zod";
import { Fault } from "./errors";
export const types = {
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  xlsm: "application/vnd.ms-excel.sheet.macroEnabled.12",
  xls: "application/vnd.ms-excel",
  csv: "text/csv",
};
export const id = z.string().regex(/^[\w-]{1,200}$/);
export const input = z
  .object({
    fileName: z.string().min(1).max(1024),
    mimeType: z.string().max(160),
    size: z.number().int().positive(),
    name: z.string().max(1024).optional(),
  })
  .strict();
export function clean(s: string) {
  return (
    Array.from(
      s
        .normalize("NFC")
        .replace(/[\p{Cc}\p{Cf}]/gu, " ")
        .replace(/\s+/g, " ")
        .trim(),
    )
      .slice(0, 255)
      .join("") || "Spreadsheet"
  );
}
export function inspectMeta(f: z.infer<typeof input>, max: number) {
  if (f.size > max * 1024 ** 2)
    throw new Fault("FILE_TOO_LARGE", `Ukuran maksimum ${max} MB.`);
  const ext = f.fileName.split(".").pop()?.toLowerCase() as keyof typeof types;
  if (!Object.hasOwn(types, ext) || !f.fileName.includes("."))
    throw new Fault(
      "UNSUPPORTED_TYPE",
      "Pilih file XLSX, XLSM, XLS, atau CSV.",
    );
  const allowed = [
    "",
    "application/octet-stream",
    types[ext].toLowerCase(),
    ...(ext === "csv" ? ["text/plain", "application/vnd.ms-excel"] : []),
  ];
  if (!allowed.includes(f.mimeType.toLowerCase()))
    throw new Fault("UNSUPPORTED_TYPE", "Tipe MIME tidak sesuai ekstensi.");
  return ext;
}
export function magic(ext: keyof typeof types, b: Uint8Array) {
  const prefix = (p: number[]) => p.every((v, i) => b[i] === v);
  if (ext === "csv") return b.length > 0 && !prefix([77, 90]) && !b.includes(0);
  return ext === "xls"
    ? prefix([208, 207, 17, 224, 161, 177, 26, 225])
    : prefix([80, 75, 3, 4]);
}
