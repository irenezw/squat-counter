import { useState, type FormEvent } from "react";
import type { CloudAccountApi } from "../hooks/useCloudAccount";

interface Props {
  account: CloudAccountApi;
}

type Stage = "closed" | "email" | "sent";

/** Signing in (an emailed link that comes back to this page) and signing out of sync. */
export function SyncRow({ account }: Props) {
  const [stage, setStage] = useState<Stage>("closed");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  if (!account.configured || !account.ready) return null;

  if (account.user) {
    return (
      <div className="store">
        <p className="where">Synced to your account — {account.user.email}. Counts are also kept in this browser.</p>
        <button
          className="link"
          type="button"
          onClick={() => {
            account.signOut();
            setStage("closed");
            setEmail("");
            setError("");
          }}
        >
          Sign out
        </button>
      </div>
    );
  }

  const send = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    if (busy || email.length === 0) return;
    setBusy(true);
    setError("");
    const problem = await account.sendLink(email);
    setBusy(false);
    if (problem) setError(problem);
    else setStage("sent");
  };

  return (
    <div className="store">
      {stage === "closed" && (
        <>
          <p className="where">Counts can sync across your devices with an email sign-in.</p>
          <button className="action" type="button" onClick={() => setStage("email")}>
            Sign in to sync
          </button>
        </>
      )}
      {stage === "email" && (
        <form className="sync-form" onSubmit={(event) => void send(event)}>
          <input
            className="sync-input"
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            aria-label="Email for sign-in"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <button className="action" type="submit" disabled={busy}>
            {busy ? "Sending…" : "Email me a sign-in link"}
          </button>
          <button className="link" type="button" onClick={() => setStage("closed")}>
            Cancel
          </button>
        </form>
      )}
      {stage === "sent" && (
        <>
          <p className="where">
            A sign-in link is on its way to {email}. Open it in this browser and you'll come back here signed in.
          </p>
          <span className="sync-form">
            <button className="link" type="button" disabled={busy} onClick={(event) => void send(event)}>
              Send it again
            </button>
            <button className="link" type="button" onClick={() => setStage("email")}>
              Different email
            </button>
          </span>
        </>
      )}
      {error.length > 0 && <p className="sync-error">{error}</p>}
    </div>
  );
}
