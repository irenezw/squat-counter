import { useState, type FormEvent } from "react";
import type { CloudAccountApi } from "../hooks/useCloudAccount";

interface Props {
  account: CloudAccountApi;
}

type Stage = "closed" | "email" | "code";

/** Signing in (email, then the emailed 6-digit code) and signing out of sync. */
export function SyncRow({ account }: Props) {
  const [stage, setStage] = useState<Stage>("closed");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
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
            setCode("");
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
    const problem = await account.sendCode(email);
    setBusy(false);
    if (problem) setError(problem);
    else {
      setStage("code");
      setCode("");
    }
  };

  const verify = async (event: FormEvent): Promise<void> => {
    event.preventDefault();
    if (busy || code.length === 0) return;
    setBusy(true);
    setError("");
    const problem = await account.verifyCode(email, code);
    setBusy(false);
    if (problem) setError(problem);
    // On success the session arrives through the auth listener and this form unmounts.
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
            {busy ? "Sending…" : "Send code"}
          </button>
          <button className="link" type="button" onClick={() => setStage("closed")}>
            Cancel
          </button>
        </form>
      )}
      {stage === "code" && (
        <>
          <p className="where">Enter the 6-digit code sent to {email}.</p>
          <form className="sync-form" onSubmit={(event) => void verify(event)}>
            <input
              className="sync-input sync-code"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="123456"
              aria-label="Sign-in code from the email"
              value={code}
              onChange={(event) => setCode(event.target.value)}
            />
            <button className="action" type="submit" disabled={busy}>
              {busy ? "Checking…" : "Verify"}
            </button>
            <button className="link" type="button" onClick={(event) => void send(event)} disabled={busy}>
              Resend
            </button>
          </form>
        </>
      )}
      {error.length > 0 && <p className="sync-error">{error}</p>}
    </div>
  );
}
