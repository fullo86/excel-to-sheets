import { env } from "@/lib/env";
import { Workbench } from "@/components/workbench";
export const dynamic = "force-dynamic";
export default function Home() {
  return (
    <main className="wrap">
      <h1>Excel → Google Sheets</h1>
      <p>
        Unggah tanpa akun. Hasil disimpan di folder sheetsupload milik
        pengelola. Siapa saja yang memiliki link dapat melihat dan mengedit
        spreadsheet.
      </p>
      <Workbench max={env().MAX_UPLOAD_MB} />
    </main>
  );
}
