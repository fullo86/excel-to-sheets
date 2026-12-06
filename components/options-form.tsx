export function OptionsForm({
  name,
  setName,
}: {
  name: string;
  setName: (s: string) => void;
}) {
  return (
    <div className="options">
      <label>
        Nama spreadsheet
        <input
          required
          maxLength={255}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
    </div>
  );
}
