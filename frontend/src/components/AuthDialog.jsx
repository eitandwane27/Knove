import { useState } from "react";
import { useAccount } from "../Account.jsx";
import { continueWithGoogle } from "../services/authFlow.js";
import FlowDialog from "./FlowDialog.jsx";
import { FlowButton } from "./FlowMotion.jsx";

export default function AuthDialog({ savingIdea, onDismiss }) {
  const { clerk, ready } = useAccount();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function connect() {
    setBusy(true);
    setError("");
    try {
      await continueWithGoogle(clerk, savingIdea);
    } catch {
      setError("Couldn’t connect to Google. Please try again.");
      setBusy(false);
    }
  }

  return (
    <FlowDialog className="auth-dialog" busy={busy} onClose={onDismiss} aria-labelledby="account-title">
      <header>
        <h2 id="account-title">Welcome to Knove</h2>
        <p>{savingIdea ? "Save this idea and find it later in My profile." : "Keep your project briefs in one place."}</p>
      </header>
      <FlowButton className="btn btn--secondary google-button" type="button"
        disabled={busy || !ready || !clerk} onClick={connect}>
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.57c2.09-1.92 3.27-4.74 3.27-8.09Z"/>
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.76c-.98.66-2.23 1.05-3.71 1.05-2.86 0-5.29-1.93-6.16-4.53H2.15v2.84A11 11 0 0 0 12 23Z"/>
          <path fill="#FBBC05" d="M5.84 14.1a6.63 6.63 0 0 1 0-4.2V7.06H2.15a11 11 0 0 0 0 9.88Z"/>
          <path fill="#EA4335" d="M12 5.37c1.62 0 3.08.56 4.23 1.65l3.15-3.15A10.56 10.56 0 0 0 12 1a11 11 0 0 0-9.85 6.06L5.84 9.9C6.71 7.3 9.14 5.37 12 5.37Z"/>
        </svg>
        {busy ? "Connecting…" : "Continue with Google"}
      </FlowButton>
      {!clerk && <p role="status">Sign-in isn’t configured yet.</p>}
      {error && <p role="alert">{error}</p>}
      <FlowButton className="auth-switch" type="button" disabled={busy} onClick={onDismiss}>Continue as guest</FlowButton>
    </FlowDialog>
  );
}
