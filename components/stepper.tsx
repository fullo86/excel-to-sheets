export function Stepper({ step }: { step: number }) {
  return (
    <ol className="steps" aria-label="Tahapan konversi">
      {["Upload", "Preview & Opsi", "Selesai"].map((s, i) => (
        <li key={s} aria-current={step === i ? "step" : undefined}>
          <span>{i + 1}</span>
          {s}
        </li>
      ))}
    </ol>
  );
}
