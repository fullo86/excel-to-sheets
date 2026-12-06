import { useState } from "react";
import type { Preview } from "@/lib/excel/inspect";
export function SheetPreview({ data }: { data: Preview }) {
  const [index, set] = useState(0);
  const s = data.sheets[index];
  return (
    <section>
      <h2>Pratinjau file</h2>
      <label>
        Lembar kerja
        <select value={index} onChange={(e) => set(Number(e.target.value))}>
          {data.sheets.map((v, i) => (
            <option key={v.name} value={i}>
              {v.name} · {v.rows} baris × {v.cols} kolom
            </option>
          ))}
        </select>
      </label>
      <div className="scroll">
        <table>
          <caption>20 baris pertama · {s.name}</caption>
          <tbody>
            {s.sample.map((row, i) => (
              <tr key={i}>
                <th scope="row">{i + 1}</th>
                {row.map((cell, j) => (
                  <td key={j}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data.warnings.map((x) => (
        <p role="status" key={x}>
          {x}
        </p>
      ))}
    </section>
  );
}
