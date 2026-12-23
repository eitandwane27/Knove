import { createContext, useContext, useEffect, useRef, useState } from "react";
import { AuthenticateWithRedirectCallback, ClerkProvider, useClerk, useUser } from "@clerk/react";
import { loadProfile, saveName } from "./services/projectsApi.js";
import FlowDialog from "./components/FlowDialog.jsx";
import { FlowButton } from "./components/FlowMotion.jsx";

export const Account = createContext({ ready: true, user: null, clerk: null });
export const useAccount = () => useContext(Account);

export function NameDialog({ name, session, onDismiss, onSaved }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    const value = event.currentTarget.elements.displayName.value.trim();
    if (!value) return setError("Enter a name to continue.");
    setBusy(true);
    try {
      const profile = await saveName(value, session);
      onSaved(profile.displayName);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <FlowDialog className="auth-dialog" busy={busy} onClose={onDismiss} aria-labelledby="name-title">
      <header><h2 id="name-title">{name ? "Edit your name" : "Welcome aboard!"}</h2></header>
      <form onSubmit={submit}>
        <label className="auth-field">
          <span>What should we call you?</span>
          <input name="displayName" required autoFocus maxLength={40} autoComplete="nickname"
            disabled={busy} defaultValue={name || session.user.firstName?.slice(0, 40) || ""} />
        </label>
        {error && <p role="alert">{error}</p>}
        <FlowButton type="submit" className="btn btn--primary" disabled={busy}>
          {busy ? "Saving…" : name ? "Save changes" : "Let’s go!"}
        </FlowButton>
      </form>
    </FlowDialog>
  );
}

function Profile({ session, children, account }) {
  const [name, setName] = useState(null);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    loadProfile(controller.signal, session).then(({ displayName }) => {
      if (controller.signal.aborted) return;
      setName(displayName);
      setEditing(!displayName);
    }).catch(err => {
      if (!controller.signal.aborted) setError(err.message);
    });
    return () => controller.abort();
  }, [session]);

  return (
    <Account.Provider value={{ ...account, displayName: name || session.user.firstName || "Knove user",
      profileError: error, editName: () => setEditing(true) }}>
      {children}
      {editing && <NameDialog name={name} session={session} onDismiss={() => setEditing(false)}
        onSaved={value => { setName(value); setEditing(false); setError(""); }} />}
    </Account.Provider>
  );
}

function Session({ children }) {
  const clerk = useClerk();
  const { isLoaded, user } = useUser();
  const pendingSave = useRef(false);
  const account = { ready: isLoaded, user, clerk, pendingSave };
  if (user && clerk.session) {
    return <Profile key={user.id} session={clerk.session} account={account}>{children}</Profile>;
  }
  return <Account.Provider value={account}>{children}</Account.Provider>;
}

export default function AccountProvider({ children }) {
  const key = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
  if (!key) return children;
  return (
    <ClerkProvider publishableKey={key}>
      {window.location.pathname === "/sso-callback"
        ? <><p role="status">Finishing sign-in…</p><AuthenticateWithRedirectCallback signInUrl="/#/profile" signUpUrl="/#/profile" /></>
        : <Session>{children}</Session>}
    </ClerkProvider>
  );
}
