import "./style.css";
export const metadata = {
  title: "Excel → Google Sheets",
  description: "Konversi workbook Excel menjadi spreadsheet Google Drive.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
