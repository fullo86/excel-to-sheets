import type { Result } from "./result-card";
export function HistoryList({
  items,
  clear,
}: {
  items: Result[];
  clear: () => void;
}) {
  if (!items.length) return null;
  return (
    <section className="panel">
      <div className="bar">
        <h2>Riwayat terakhir</h2>
        <button onClick={clear}>Hapus riwayat</button>
      </div>
      <ul>
        {items.map((i) => (
          <li key={i.id}>
            <a href={i.webViewLink} target="_blank" rel="noreferrer">
              {i.name} ↗
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
