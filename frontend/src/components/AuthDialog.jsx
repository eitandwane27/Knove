import { useState } from "react";
import { authenticate } from "../services/projectsApi.js";
import FlowDialog, { closeDialog } from "./FlowDialog.jsx";
import { FlowButton } from "./FlowMotion.jsx";

function ModeLabel({ signingUp, login, signup }) {
  return (
    <span className="mode-label" data-signup={signingUp}>
      <span aria-hidden={signingUp}>{login}</span>
      <span aria-hidden={!signingUp}>{signup}</span>
    </span>
  );
}

export default function AuthDialog({ initialMode, description, onSuccess, onDismiss }) {
  const [mode, setMode] = useState(initialMode);
  const [switched, setSwitched] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const signingUp = mode === "signup";

  function switchMode() {
    setSwitched(true);
    setMode(signingUp ? "login" : "signup");
    setError("");
  }

  async function submit(event) {
    event.preventDefault();
    if (submitting) return;
    const dialog = event.currentTarget.closest("dialog");
    const fields = new FormData(event.currentTarget);
    setSubmitting(true);
    setError("");

    try {
      await authenticate(mode, {
        username: fields.get("username"),
        password: fields.get("password"),
      });
    } catch (err) {
      setError(err.message);
      setSubmitting(false);
      return;
    }

    closeDialog(dialog, "success");
  }

  return (
    <FlowDialog
      className="auth-dialog"
      mascotCue={switched ? mode : undefined}
      busy={submitting}
      aria-labelledby="account-dialog-title"
      aria-describedby="account-dialog-description"
      onClose={event => event.currentTarget.returnValue === "success" ? onSuccess() : onDismiss()}
    >
      <header>
        <h2 id="account-dialog-title" aria-live="polite" aria-atomic="true">
          <ModeLabel signingUp={signingUp} login="Sign in" signup="Create an account" />
        </h2>
        <p id="account-dialog-description">
          {description ?? <ModeLabel signingUp={signingUp}
            login="Open your saved projects." signup="Keep your project briefs in one place." />}
        </p>
      </header>
      <form onSubmit={submit}>
        <fieldset disabled={submitting}>
          <label className="auth-field">
            <span>Username</span>
            <input name="username" autoComplete="username" required minLength={3} maxLength={24} />
          </label>
          <label className="auth-field" key={mode}>
            <span>Password</span>
            <input
              name="password"
              type="password"
              autoComplete={signingUp ? "new-password" : "current-password"}
              required
              maxLength={128}
            />
          </label>
        </fieldset>
        {error && <p role="alert">{error}</p>}
        <FlowButton className="btn btn--primary" type="submit" disabled={submitting}>
          {submitting
            ? <span role="status">{signingUp ? "Creating your account…" : "Signing in…"}</span>
            : <ModeLabel signingUp={signingUp} login="Sign in" signup="Create account" />}
        </FlowButton>
      </form>
      <FlowButton
        className="auth-switch"
        type="button"
        disabled={submitting}
        onClick={switchMode}
      >
        <ModeLabel signingUp={signingUp}
          login={<>New to Knove? <strong>Create an account</strong></>}
          signup={<>Already have an account? <strong>Sign in</strong></>} />
      </FlowButton>
    </FlowDialog>
  );
}
