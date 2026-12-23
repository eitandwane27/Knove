import { useState } from "react";
import { useSignIn, useSignUp } from "@clerk/react";
import { useAccount } from "../Account.jsx";
import { submitAuth, sendCode } from "../services/authFlow.js";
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

const steps = {
  verify: ["Verify your email", "Enter the code we sent to your email to finish signing up.", "Verify email"],
  device: ["Confirm it’s you", "Enter the code we emailed you to sign in on this device.", "Sign in"],
  forgot: ["Forgot password?", "Enter your account email to get a reset code.", "Send code"],
  recover: ["Check your email", "Enter the code we sent to reset your password.", "Verify code"],
  reset: ["Choose a password", "Create a new password for your account.", "Reset password"],
};

function Field({ label, name, ...props }) {
  return (
    <label className="auth-field">
      <span>{label}</span>
      <input name={name} required {...props} />
    </label>
  );
}

export default function AuthDialog(props) {
  const { clerk } = useAccount();
  if (!clerk) return <AccountForm {...props} />;
  return <ClerkDialog {...props} />;
}

function ClerkDialog(props) {
  const { signIn } = useSignIn();
  const { signUp } = useSignUp();
  return <AccountForm {...props} signIn={signIn} signUp={signUp} />;
}

function AccountForm({ initialMode, description, onSuccess, onDismiss, signIn, signUp }) {
  const configured = !!signIn && !!signUp;
  const [mode, setMode] = useState(initialMode);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const signingUp = mode === "signup";
  const entry = signingUp || mode === "login";
  const codeStep = ["verify", "device", "recover"].includes(mode);
  const newPassword = signingUp || mode === "reset";
  const step = steps[mode];

  function change(next) {
    setMode(next);
    setError("");
    setNotice("");
  }

  async function submit(event) {
    event.preventDefault();
    if (submitting || !configured) return;
    const dialog = event.currentTarget.closest("dialog");
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setSubmitting(true);
    setError("");
    setNotice("");
    try {
      if (event.nativeEvent.submitter?.name === "resend") {
        await sendCode(mode, { signIn, signUp });
        setNotice("We sent a new code.");
        return;
      }
      const next = await submitAuth(mode, fields, { signIn, signUp });
      if (next === "complete") await closeDialog(dialog, "success");
      else change(next);
    } catch (err) {
      setError(err.errors?.[0]?.longMessage || err.message || "Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <FlowDialog
      className="auth-dialog"
      mascotCue={mode === initialMode ? undefined : mode}
      busy={submitting}
      aria-labelledby="account-dialog-title"
      aria-describedby="account-dialog-description"
      onClose={event => event.currentTarget.returnValue === "success" ? onSuccess() : onDismiss()}
    >
      <header>
        <h2 id="account-dialog-title" aria-live="polite" aria-atomic="true">
          {step?.[0] ?? <ModeLabel signingUp={signingUp} login="Sign in" signup="Create an account" />}
        </h2>
        <p id="account-dialog-description">
          {step?.[1] ?? description ?? <ModeLabel signingUp={signingUp}
            login="Open your saved projects." signup="Keep your project briefs in one place." />}
        </p>
      </header>
      <form onSubmit={submit}>
        <fieldset key={mode} disabled={submitting || !configured}>
          {entry && <Field label="Username" name="username" autoComplete="username" />}
          {(signingUp || mode === "forgot") && <Field label="Email" name="email" type="email" autoComplete="email" />}
          {(entry || newPassword) && <Field label={mode === "reset" ? "New password" : "Password"}
            name="password" type="password" autoComplete={newPassword ? "new-password" : "current-password"} />}
          {newPassword && <Field label="Confirm password" name="confirm" type="password" autoComplete="new-password" />}
          {codeStep && <Field label="Verification code" name="code" inputMode="numeric" autoComplete="one-time-code" />}
        </fieldset>
        {mode === "login" && <FlowButton type="button" className="auth-switch" disabled={submitting}
          onClick={() => change("forgot")}><strong>Forgot password?</strong></FlowButton>}
        {signingUp && <div id="clerk-captcha" />}
        {error && <p role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        {!configured && <p role="status">Sign-in isn’t configured yet. You can still explore project ideas.</p>}
        <FlowButton className="btn btn--primary" type="submit" disabled={submitting || !configured}>
          {submitting ? <span role="status">Please wait…</span>
            : step?.[2] ?? <ModeLabel signingUp={signingUp} login="Sign in" signup="Create account" />}
        </FlowButton>
        {codeStep && <FlowButton type="submit" name="resend" formNoValidate className="auth-switch"
          disabled={submitting}><strong>Resend code</strong></FlowButton>}
      </form>
      <FlowButton className="auth-switch" type="button" disabled={submitting}
        onClick={() => change(mode === "login" || mode === "verify" ? "signup" : "login")}>
        {entry ? <ModeLabel signingUp={signingUp}
          login={<>New to Knove? <strong>Create an account</strong></>}
          signup={<>Already have an account? <strong>Sign in</strong></>} />
          : <strong>{mode === "verify" ? "Back to signup" : "Back to sign in"}</strong>}
      </FlowButton>
    </FlowDialog>
  );
}
