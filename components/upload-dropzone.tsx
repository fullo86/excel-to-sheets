import { useId } from "react";
export function UploadDropzone({
  onFile,
  max,
}: {
  onFile: (f: File) => void;
  max: number;
}) {
  const id = useId();
  return (
    <div
      className="drop"
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (e.dataTransfer.files[0]) onFile(e.dataTransfer.files[0]);
      }}
    >
      <label htmlFor={id}>
        <strong>Tarik file ke sini</strong>
        <span>atau pilih dari perangkat</span>
      </label>
      <input
        id={id}
        aria-label="Pilih file Excel atau CSV"
        type="file"
        accept=".xlsx,.xlsm,.xls,.csv"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = "";
        }}
      />
      <small>XLSX, XLSM, XLS, CSV · Maks. {max} MB</small>
    </div>
  );
}
