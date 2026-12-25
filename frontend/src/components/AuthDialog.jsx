import { useRef, useState } from "react";
import { useSignIn, useSignUp } from "@clerk/react";
import { useAccount } from "../Account.jsx";
import { continueWithGoogle, submitAuth, sendCode } from "../services/authFlow.js";
import { saveName } from "../services/projectsApi.js";
import { useMotionAllowed } from "../landingMotion.js";
import FlowDialog from "./FlowDialog.jsx";
import { FlowButton } from "./FlowMotion.jsx";

const steps = {
  email: ["Sign in to Knove", "Sign in"],
  signup: ["Create an account", "Sign up"],
  verify: ["Verify your email", "Verify email"],
  device: ["Confirm it’s you", "Sign in"],
  recover: ["Check your email", "Verify code"],
  reset: ["Choose a new password", "Reset password"],
};

export default function AuthDialog(props) {
  const { clerk } = useAccount();
  return clerk ? <Connected {...props} /> : <AuthForm {...props} />;
}

function Connected(props) {
  const { signIn } = useSignIn();
  const { signUp } = useSignUp();
  return <AuthForm {...props} signIn={signIn} signUp={signUp} />;
}

export function AuthForm({ savingIdea, onDismiss, signIn, signUp, initialMode = "email",
  profile, session, closing, onSaved, onRetry }) {
  const moving = useMotionAllowed();
  const content = useRef(null);
  const [finished, setFinished] = useState(false);
  const [back, setBack] = useState(false);
  const { clerk, ready, pendingSave } = useAccount();
  const configured = ready && !!signIn && !!signUp;
  const [mode, setMode] = useState(initialMode);
  const [email, setEmail] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const signup = mode === "signup";
  const entry = mode === "email" || signup;
  const code = ["verify", "recover", "device"].includes(mode);
  const create = mode === "signup" || mode === "reset";
  const [title, action] = steps[mode];

  async function change(next, reverse = false) {
    const switching = entry && (next === "email" || next === "signup");
    if (moving && !switching && content.current) {
      setBusy(true);
      const fade = content.current.animate([
        { opacity: 1 }, { opacity: 0, transform: "translateY(" + (reverse ? 7 : -7) + "px)" },
      ], { duration: 95, easing: "ease-in", fill: "forwards" });
      await fade.finished.catch(() => {});
      setBusy(false);
    }
    setBack(reverse);
    setError("");
    setNotice("");
    setMode(next);
  }

  async function submit(event) {
    event.preventDefault();
    if (busy || !configured) return;
    const form = event.currentTarget;
    const fields = { ...Object.fromEntries(new FormData(form)), email: email.trim() };
    const intent = event.nativeEvent.submitter?.name;
    if (intent === "forgot" && !form.elements.email.reportValidity()) return;
    const auth = {
      signIn, signUp,
      beforeFinalize() { pendingSave.current = !!savingIdea; },
      cancelFinalize() { pendingSave.current = false; },
    };
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (intent === "resend") {
        await sendCode(mode, auth);
        setNotice("We sent a new code.");
      } else {
        const next = await submitAuth(intent === "forgot" ? "forgot" : mode, fields, auth);
        if (next === "complete") setFinished(true);
        else await change(next);
      }
    } catch (err) {
      setError(err.errors?.[0]?.longMessage || err.message || "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function connect() {
    setConnecting(true);
    setBusy(true);
    setError("");
    try {
      await continueWithGoogle(clerk, savingIdea);
    } catch {
      setConnecting(false);
      setError("Couldn’t connect to Google. Please try again.");
      setBusy(false);
    }
  }

  const editing = profile?.editing;
  const [editingExisting] = useState(Boolean(editing && profile.name));
  const step = editing ? (editingExisting ? "edit" : "welcome")
    : profile?.error ? "error" : profile || finished ? "pending" : mode;

  async function submitName(event) {
    event.preventDefault();
    if (busy) return;
    const value = event.currentTarget.elements.displayName.value.trim();
    if (!value) return setError("Enter a name to continue.");
    setBusy(true);
    setError("");
    try {
      const saved = await saveName(value, session);
      onSaved(saved.displayName);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <FlowDialog className="auth-dialog" busy={busy && !profile?.error} onClose={onDismiss}
      closing={closing} authStep={step} aria-labelledby="account-title">
      <div key={step} ref={content} className="auth-content" data-back={back}>
        {editing ? <>
          <header>
            <h2 id="account-title">{editingExisting ? "Edit your name" : "Welcome aboard!"}</h2>
            {!editingExisting && <p>Your account is ready.</p>}
          </header>
          <form onSubmit={submitName}>
            <label className="auth-field">
              <span>What should we call you?</span>
              <input name="displayName" required autoFocus maxLength={40} autoComplete="nickname"
                disabled={busy} defaultValue={profile.name || session.user.firstName?.slice(0, 40) || ""} />
            </label>
            {error && <p role="alert">{error}</p>}
            <FlowButton type="submit" className="btn btn--primary" disabled={busy}>
              {busy ? "Saving…" : editingExisting ? "Save changes" : "Let’s go!"}
            </FlowButton>
          </form>
        </> : step === "error" ? <>
          <h2 id="account-title">Couldn’t load your profile</h2>
          <p role="alert">{profile.error}</p>
          <FlowButton className="btn btn--primary" onClick={onRetry}>Try again</FlowButton>
        </> : step === "pending" ? (
          <h2 id="account-title" role="status">Finishing sign-in…</h2>
        ) : <>
          <header>
            <h2 id="account-title" aria-live="polite">{title}</h2>
            {entry ? <p className="auth-account-link">
              {signup ? "Already have an account? " : "New to Knove? "}
              <FlowButton type="button" disabled={busy} onClick={() => change(signup ? "email" : "signup")}>
                {signup ? "Sign in" : "Sign up"}
              </FlowButton>
            </p> : <p>{code ? "Enter the code we sent to " + email : email}</p>}
          </header>
          {entry && <>
            <FlowButton className="btn btn--secondary google-button" type="button"
              disabled={busy || !configured} onClick={connect}>
              <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.57c2.09-1.92 3.27-4.74 3.27-8.09Z"/>
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.76c-.98.66-2.23 1.05-3.71 1.05-2.86 0-5.29-1.93-6.16-4.53H2.15v2.84A11 11 0 0 0 12 23Z"/>
                <path fill="#FBBC05" d="M5.84 14.1a6.63 6.63 0 0 1 0-4.2V7.06H2.15a11 11 0 0 0 0 9.88Z"/>
                <path fill="#EA4335" d="M12 5.37c1.62 0 3.08.56 4.23 1.65l3.15-3.15A10.56 10.56 0 0 0 12 1a11 11 0 0 0-9.85 6.06L5.84 9.9C6.71 7.3 9.14 5.37 12 5.37Z"/>
              </svg>
              {connecting ? "Connecting…" : "Continue with Google"}
            </FlowButton>
            <div className="auth-divider">or</div>
          </>}
          <form onSubmit={submit}>
            {code ? (
              <label className="auth-field auth-code">Verification code
                <span className="code-boxes">
                  <span aria-hidden="true">{Array.from({ length: 6 }, (_, i) => <i key={i} />)}</span>
                  <input autoFocus name="code" inputMode="numeric" autoComplete="one-time-code"
                    maxLength={6} required disabled={busy} />
                </span>
              </label>
            ) : <>
              {entry ? <label className="auth-field">Email address
                <input name="email" type="email" autoComplete="username" required value={email}
                  onChange={event => setEmail(event.target.value)} disabled={busy} />
              </label> : <input type="hidden" name="email" autoComplete="username" value={email} />}
              <label className="auth-field">{mode === "reset" ? "New password" : "Password"}
                <input autoFocus={mode === "reset"} name="password" type="password" required disabled={busy}
                  autoComplete={create ? "new-password" : "current-password"} />
              </label>
              {create && <label className="auth-field">Confirm password
                <input name="confirm" type="password" required autoComplete="new-password" disabled={busy} />
              </label>}
            </>}
            {mode === "signup" && <div id="clerk-captcha" />}
            {!clerk && <p role="status">Sign-in isn’t configured yet.</p>}
            {error && <p role="alert">{error}</p>}
            {notice && <p role="status">{notice}</p>}
            <FlowButton type="submit" disabled={!configured || busy} className="btn btn--primary">
              {busy && !connecting ? "Please wait…" : action}
            </FlowButton>
            {(mode === "email" || code) && <FlowButton type="submit" formNoValidate
              name={code ? "resend" : "forgot"} className="auth-switch" disabled={busy}>
              {code ? "Resend code" : "Forgot password?"}
            </FlowButton>}
          </form>
          {!entry && <FlowButton className="auth-switch" type="button" disabled={busy}
            onClick={() => change(mode === "verify" ? "signup" : "email", true)}>
            {mode === "verify" ? "Back to sign up" : "Back to sign in"}
          </FlowButton>}
        </>}
      </div>
    </FlowDialog>
  );
}
