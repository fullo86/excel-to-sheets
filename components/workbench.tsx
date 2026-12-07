
"use client";

import { useEffect, useState, useRef } from "react";

import { inspect, type Preview } from "@/lib/excel/inspect";
import { inspectMeta, types, clean } from "@/lib/validation";
import { upload, CorsUnavailable } from "@/lib/upload/resumable";
import { Stepper } from "./stepper";
import { HistoryList } from "./history-list";
import { ResultCard, type Result } from "./result-card";
import { UploadDropzone } from "./upload-dropzone";
import { OptionsForm } from "./options-form";
import { SheetPreview } from "./sheet-preview";
import { Button } from "./ui/button";

async function api(path: string, options: RequestInit) {
  const r = await fetch("/api/upload/" + path, {
    ...options,
    method: "POST",
    mode: "same-origin",
    referrerPolicy: "same-origin",
  });

  const b = await r.json();

  if (!r.ok) {
    throw new Error(
      b.error?.message || "Permintaan gagal."
    );
  }

  return b;
}

const post = (value: unknown) => ({
  headers: {
    "Content-Type": "application/json",
  },
  body: JSON.stringify(value),
});

export function Workbench({ max }: { max: number }) {
  const key = "sheets.public.history.v1";

  const [history, setHistory] = useState<Result[]>([]),
    [file, setFile] = useState<File>(),
    [preview, setPreview] = useState<Preview>(),
    [name, setName] = useState(""),
    [result, setResult] = useState<Result>(),
    [message, notify] = useState(""),
    [busy, setBusy] = useState(false),
    [reading, setReading] = useState(false),
    [pct, setPct] = useState(0);

  const pending = useRef("");
  const receipt = useRef("");
  const lock = useRef(false);

  useEffect(() => {
    try {
      const items: Result[] = JSON.parse(
        localStorage.getItem(key) || "[]"
      );

      setHistory(
        items
          .filter(
            (i) =>
              typeof i.name === "string" &&
              /^[\w-]+$/.test(i.id) &&
              i.webViewLink ===
                "https://docs.google.com/spreadsheets/d/" +
                i.id +
                "/edit"
          )
          .slice(0, 10)
      );
    } catch {}
  }, [key]);

  useEffect(() => {
    if (!busy) return;

    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };

    window.addEventListener("beforeunload", warn);

    return () =>
      window.removeEventListener("beforeunload", warn);
  }, [busy]);

  function save(items: Result[]) {
    setHistory(items);

    try {
      localStorage.setItem(
        key,
        JSON.stringify(items)
      );
    } catch {
      notify(
        "Riwayat tidak dapat disimpan di perangkat ini."
      );
    }
  }

  function reset() {
    setFile(undefined);
    setPreview(undefined);
    setResult(undefined);

    pending.current = "";
    notify("");
  }

  async function select(f: File) {
    if (lock.current) return;

    lock.current = true;
    setReading(true);
    notify("");

    try {
      inspectMeta(
        {
          fileName: f.name,
          mimeType: f.type,
          size: f.size,
        },
        max
      );

      if (!f.size) {
        throw new Error("File kosong.");
      }

      const data = await inspect(f);

      setFile(f);
      setPreview(data);
      setName(
        clean(f.name.replace(/\.[^.]+$/, ""))
      );
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setReading(false);
      lock.current = false;
    }
  }

  async function submit() {
    if (
      !file ||
      !preview ||
      preview.over ||
      lock.current
    ) {
      return;
    }

    lock.current = true;
    setBusy(true);
    setPct(0);
    notify("");

    try {
      const meta = {
        fileName: file.name,
        mimeType: file.type,
        size: file.size,
        name,
      };

      if (!pending.current) {
        const mime = types[inspectMeta(meta, max)];

        const session = await api(
          "init",
          post(meta)
        );

        const { uploadUrl } = session;

        receipt.current = session.receipt;

        try {
          pending.current = await upload(
            uploadUrl,
            file,
            mime,
            setPct
          );
        } catch (e) {
          if (!(e instanceof CorsUnavailable)) {
            throw e;
          }

          if (file.size > 4 * 1024 ** 2) {
            throw new Error(
              "Upload langsung ke Drive tidak tersedia. Batas jalur cadangan adalah 4 MB."
            );
          }

          const b = await api("fallback", {
            headers: {
              "X-Upload-Meta": encodeURIComponent(
                JSON.stringify(meta)
              ),
            },
            body: file,
          });

          pending.current = b.id;
          receipt.current = b.receipt;
        }
      }

      const item: Result = await api(
        "finalize",
        post({
          fileId: pending.current,
          receipt: receipt.current,
        })
      );

      setResult(item);

      save(
        [
          item,
          ...history.filter((i) => i.id !== item.id),
        ].slice(0, 10)
      );

    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }

  return (
    <>
      <Stepper step={result ? 2 : preview ? 1 : 0} />

      <div className="panel">
        {result ? (
          <ResultCard
            item={result}
            reset={reset}
            notify={notify}
          />
        ) : reading ? (
          <div className="skeleton" role="status">
            Membaca lembar kerja…
          </div>
        ) : preview && file ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <fieldset disabled={busy}>
              <SheetPreview data={preview} />

              <OptionsForm {...{ name, setName }} />

              <div className="actions">
                <Button disabled={busy || preview.over}>
                  {busy
                    ? "Mengunggah…"
                    : "Buat spreadsheet"}
                </Button>

                <Button
                  variant="outline"
                  type="button"
                  onClick={reset}
                >
                  Ganti file
                </Button>
              </div>
            </fieldset>

            {busy && (
              <div role="status" aria-live="polite">
                <progress
                  aria-label="Progres upload"
                  max={100}
                  value={pct}
                />{" "}
                {pct}%
              </div>
            )}
          </form>
        ) : (
          <UploadDropzone onFile={select} max={max} />
        )}
      </div>

      {message && (
        <div className="toast" role="alert">
          {message}{" "}
          <button
            aria-label="Tutup pesan"
            onClick={() => notify("")}
          >
            ×
          </button>
        </div>
      )}

      <HistoryList
        items={history}
        clear={() => save([])}
      />
    </>
  );
}
