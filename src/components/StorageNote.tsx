import type { InstallOffer, StorageActions, StorageState } from "../hooks/useSquatLog";

interface Props {
  storage: StorageState;
  installOffer: InstallOffer;
  actions: StorageActions;
}

interface Note {
  text: string;
  button?: { label: string; onClick(): void };
  showFile?: boolean;
}

function describe({ storage, installOffer, actions }: Props): Note {
  switch (storage.kind) {
    case "starting":
      return { text: "" };
    case "browser":
      return {
        text: "Counts here are kept in this browser only. The desktop app saves them to a file on your computer.",
        button:
          installOffer === "none"
            ? undefined
            : {
                label: installOffer === "open" ? "Open the desktop app" : "Install as a desktop app",
                onClick: actions.installApp,
              },
      };
    case "cloud":
      // The sync row right below says everything about this state.
      return { text: "" };
    case "file":
      return {
        text: storage.recovered
          ? "squats.json couldn't be read, so a copy was kept beside it and a fresh one started in Documents › Squat Counter."
          : "Saved on this computer in Documents › Squat Counter › squats.json",
        showFile: true,
      };
    case "window":
      switch (storage.reason) {
        case "prompt":
          return {
            text: "Counts stay in this window until you turn on saving to a file.",
            button: { label: "Save to a file on this computer", onClick: actions.enableFileSaving },
          };
        case "denied":
          return {
            text: "File access is off, so counts stay in this window.",
            button: { label: "Allow file access…", onClick: actions.manageFileAccess },
          };
        case "unavailable":
          return { text: "Saving to a file isn't available right now. Counts stay in this window." };
        case "error":
          return { text: "Counts are kept in this window for now." };
      }
  }
}

/** Says where the counts are being kept, and offers the one action that would change that. */
export function StorageNote(props: Props) {
  const note = describe(props);
  if (note.text.length === 0 && !note.button) return null;
  return (
    <div className="store">
      <p className="where">{note.text}</p>
      {note.button && (
        <button className="action" type="button" onClick={note.button.onClick}>
          {note.button.label}
        </button>
      )}
      {note.showFile && (
        <button className="link" type="button" onClick={props.actions.revealFile}>
          Show the file
        </button>
      )}
    </div>
  );
}
