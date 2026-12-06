export interface Sheet {
  name: string;
  rows: number;
  cols: number;
  sample: string[][];
}
export interface Preview {
  sheets: Sheet[];
  warnings: string[];
  over: boolean;
}
export async function inspect(file: File): Promise<Preview> {
  const worker = new Worker(new URL("./parse.worker.ts", import.meta.url));
  return new Promise((resolve, reject) => {
    const finish = () => {
      clearTimeout(timer);
      worker.terminate();
    };
    const timer = setTimeout(() => {
      finish();
      reject(new Error("File terlalu kompleks untuk dipratinjau."));
    }, 90000);
    worker.onmessage = ({ data }) => {
      finish();
      if (data.error) reject(new Error(data.error));
      else resolve(data);
    };
    worker.onerror = () => {
      finish();
      reject(new Error("Pratinjau gagal dibaca."));
    };
    worker.postMessage(file);
  });
}
