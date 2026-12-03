import { usePwaInstall } from "../hooks/usePwaInstall";

/** Offers to keep the app on the device: a button where the browser allows it, a tip on iOS. */
export function InstallHint() {
  const install = usePwaInstall();
  if (install.kind === "none") return null;
  return (
    <div className="store">
      {install.kind === "prompt" ? (
        <>
          <p className="where">Installing keeps the app on this device, working offline.</p>
          <button className="action" type="button" onClick={install.install}>
            Install the app
          </button>
        </>
      ) : (
        <p className="where">To keep this app on your phone: Share, then “Add to Home Screen”. It works offline.</p>
      )}
    </div>
  );
}
