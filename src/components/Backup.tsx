import { useRef, useState } from "react";
import type { DayKey } from "../lib/dates";
import { parseImport, serializeExport, type SquatLog } from "../lib/log";

interface Props {
  today: DayKey;
  log: SquatLog;
  /** Merges a backup in; returns how many days changed. */
  onImport(imported: SquatLog): number;
}

/** Downloads the counts as a JSON file, or merges such a file back in. */
export function Backup({ today, log, onImport }: Props) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");

  const exportFile = (): void => {
    const url = URL.createObjectURL(new Blob([serializeExport(log)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `squats-${today}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setMessage("");
  };

  const importFile = async (file: File | undefined): Promise<void> => {
    if (!file) return;
    const imported = parseImport(await file.text().catch(() => "unreadable"));
    if (imported === null) {
      setMessage("That file couldn't be read.");
    } else if (Object.keys(imported).length === 0) {
      setMessage("No day counts in that file.");
    } else {
      const changed = onImport(imported);
      setMessage(changed === 0 ? "Already up to date." : `Imported: ${changed} ${changed === 1 ? "day" : "days"} updated.`);
    }
  };

  return (
    <div className="row">
      <span>
        <button className="link" type="button" onClick={exportFile}>
          Export counts
        </button>
        {" · "}
        <button className="link" type="button" onClick={() => fileInput.current?.click()}>
          Import
        </button>
      </span>
      <span className="status" aria-live="polite">
        {message}
      </span>
      <input
        ref={fileInput}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={(event) => {
          void importFile(event.target.files?.[0]);
          // Cleared so picking the same file again still fires a change event.
          event.target.value = "";
        }}
      />
    </div>
  );
}
