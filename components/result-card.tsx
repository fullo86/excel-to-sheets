import { Button } from "./ui/button";
export interface Result {
  id: string;
  name: string;
  webViewLink: string;
}
export function ResultCard({
  item,
  reset,
  notify,
}: {
  item: Result;
  reset: () => void;
  notify: (s: string) => void;
}) {
  return (
    <section>
      <h2>Spreadsheet siap dibuka</h2>
      <p>{item.name}</p>
      <div className="actions">
        <a
          className="btn primary"
          href={item.webViewLink}
          target="_blank"
          rel="noreferrer"
        >
          Buka di Google Sheets ↗
        </a>
        <Button
          variant="outline"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(item.webViewLink);
              notify("Link disalin.");
            } catch {
              notify("Gagal menyalin. Gunakan menu salin pada tautan.");
            }
          }}
        >
          Salin link
        </Button>
        <Button variant="outline" onClick={reset}>
          Upload file lain
        </Button>
      </div>
    </section>
  );
}
