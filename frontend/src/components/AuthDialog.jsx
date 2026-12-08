import { useEffect, useRef, useState } from "react";
import { authenticate } from "../services/projectsApi.js";

export default function AuthDialog({ initialMode, description, onSuccess, onDismiss }) {
  const [mode, setMode] = useState(initialMode);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const dialog = useRef(null);
  const signingUp = mode === "signup";

  useEffect(() => {
    if (!dialog.current.open) dialog.current.showModal();
  }, []);

  function dismiss() {
    dialog.current.close();
    onDismiss();
  }

  async function submit(event) {
    event.preventDefault();
    if (submitting) return;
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

    if (dialog.current) {
      dialog.current.close();
      onSuccess();
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby="account-dialog-title"
      aria-describedby="account-dialog-description"
      onCancel={event => {
        event.preventDefault();
        if (!submitting) dismiss();
      }}
    >
      <h2 id="account-dialog-title">{signingUp ? "Create an account" : "Sign in"}</h2>
      <p id="account-dialog-description">{description}</p>
      <form onSubmit={submit}>
        <fieldset disabled={submitting}>
          <label className="field">
            <span>Username</span>
            <input name="username" autoComplete="username" required minLength={3} maxLength={24} />
          </label>
          <label className="field" key={mode}>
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
        <div className="quiz-actions">
          <button className="btn btn--secondary" type="button" disabled={submitting} onClick={dismiss}>Cancel</button>
          <button className="btn btn--primary" type="submit" disabled={submitting}>
            {signingUp ? "Create account" : "Sign in"}
          </button>
        </div>
        {submitting && <p role="status">{signingUp ? "Creating your account…" : "Signing in…"}</p>}
        {error && <p role="alert">{error}</p>}
      </form>
      <button
        className="auth-switch"
        type="button"
        disabled={submitting}
        onClick={() => {
          setMode(signingUp ? "login" : "signup");
          setError("");
        }}
      >
        {signingUp ? "Already have an account? Sign in" : "New to Knove? Create an account"}
      </button>
    </dialog>
  );
}
