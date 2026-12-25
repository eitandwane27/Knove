import { createContext, useContext, useEffect, useRef, useState } from "react";
import { AuthenticateWithRedirectCallback, ClerkProvider, useClerk, useUser } from "@clerk/react";
import { loadProfile } from "./services/projectsApi.js";
import { consumeSignInReturn } from "./services/authFlow.js";
import { AnimatePresence, motion, useIsPresent } from "motion/react";
import { ReducedMotionConfig, useMotionTokens } from "@animate-ui/react/utils/motion";
import { CircleNotch } from "@phosphor-icons/react/dist/csr/CircleNotch";
import { FlowButton, FlowLabel } from "./components/FlowMotion.jsx";
import { useMotionAllowed } from "./landingMotion.js";
import { X } from "@phosphor-icons/react/dist/csr/X";
import { CodingBot } from "./components/HeroArt.jsx";
import AuthDialog from "./components/AuthDialog.jsx";

export const Account = createContext({ ready: true, user: null, clerk: null });
export const useAccount = () => useContext(Account);

export function NameDialog({ name, ...props }) {
  return <AuthDialog {...props} profile={{ editing: true, name }} />;
}

export function SuccessToast({ name, projectSaved, onUndo, removing, failure, onDismiss }) {
  const moving = useMotionAllowed();
  const present = useIsPresent();
  const { spring, transition, scale, shift } = useMotionTokens();
  const duplicate = projectSaved?.duplicate;
  const unsaved = projectSaved?.unsaved;
  const message = unsaved ? "Project unsaved." : projectSaved?.restored ? "Project restored."
    : duplicate ? "Already saved." : "Project saved.";
  const shake = shift.shake;
  return (
    <motion.div className="success-toast" inert={!present}
      initial={moving ? { opacity: 0, y: duplicate ? shift.tabs : "100%", scale: duplicate ? 1 : scale.toast } : false}
      animate={{ opacity: 1, y: 0, scale: 1, x: moving && failure ? [0, -shake, shake, -shake / 2, 0] : 0 }}
      transition={moving ? { ...(duplicate ? transition.reveal : spring.toast), x: transition.shake } : transition.instant}
      exit={{ opacity: 0, scale: moving ? scale.toast : 1, transition: moving ? transition.dismiss : transition.instant }}>
      {!failure && (removing
        ? <CircleNotch className="toast-spinner" size={26} weight="bold" aria-hidden="true" />
        : <motion.svg key={projectSaved ? message : "login"} width="26" height="26" viewBox="0 0 26 26" aria-hidden="true"
            initial={moving && !duplicate ? { scale: scale.icon } : false}
            animate={{ scale: 1 }} transition={moving ? spring.pop : transition.instant}>
            <circle cx="13" cy="13" r="11.375" fill="currentColor" />
            <motion.path d="M7.8 13.2 11.3 16.6 18.3 9.6" fill="none" stroke="white" strokeWidth="2"
              strokeLinecap="round" strokeLinejoin="round" initial={moving && !duplicate ? { pathLength: 0 } : false}
              animate={{ pathLength: 1 }} transition={moving ? transition.check : transition.instant} />
          </motion.svg>)}
      <div role="status">
        {failure || (projectSaved && <motion.strong
          initial={moving && name ? { height: 0, opacity: 0 } : false}
          animate={{ height: "auto", opacity: 1 }} transition={moving ? transition.disclosure : transition.instant}>
          {message}
        </motion.strong>)}
        {name && <>You're now signed in as <strong>{name}</strong></>}
      </div>
      {onUndo && <FlowButton type="button" className="toast-undo" disabled={removing} onClick={onUndo}>
        <FlowLabel>{removing ? (unsaved ? "Restoring…" : "Unsaving…") : "Undo"}</FlowLabel>
      </FlowButton>}
      <FlowButton type="button" aria-label="Dismiss notification" onClick={onDismiss}>
        <X size={18} aria-hidden="true" />
      </FlowButton>
    </motion.div>
  );
}

function Profile({ session, children, account }) {
  const [request, setRequest] = useState(null);
  const [retry, setRetry] = useState(0);
  const userId = session?.user.id;
  const [profile, setProfile] = useState({ userId });
  // Reset account-specific state without remounting the app and replaying its intro.
  if (profile.userId !== userId) setProfile({ userId, notify: Boolean(userId && request) });
  const { name, editing, error, closing } = profile;
  function updateProfile(changes) {
    setProfile(current => current.userId === userId ? { ...current, ...changes } : current);
  }
  useEffect(() => {
    if (account.ready && consumeSignInReturn() && userId) updateProfile({ notify: true });
  }, [account.ready, userId]);

  const dialogOpen = request || (editing && !profile.dismissed);
  const { saveNotice, removing, failure } = profile;
  const showToast = (profile.notify || saveNotice || failure) && !dialogOpen && Boolean(name || error || profile.dismissed);
  function dismissToast() {
    updateProfile({ notify: false, saveNotice: null, failure: null });
  }
  async function undoSave(action) {
    if (removing) return;
    updateProfile({ removing: true, failure: null });
    try {
      await action();
      if (saveNotice?.unsaved && action === saveNotice.undo) {
        updateProfile({ saveNotice: { restored: true }, notify: false });
      }
    } catch (err) {
      updateProfile({ failure: err.message, saveNotice: null, notify: false });
    } finally {
      updateProfile({ removing: false });
    }
  }
  useEffect(() => {
    if (!showToast || removing || failure) return;
    const timer = setTimeout(dismissToast, saveNotice?.undo ? 8000 : 4000);
    return () => clearTimeout(timer);
  }, [showToast, userId, saveNotice, removing, failure]);

  useEffect(() => {
    if (!session) return;
    const controller = new AbortController();
    loadProfile(controller.signal, session).then(({ displayName }) => {
      if (controller.signal.aborted) return;
      updateProfile({ name: displayName, editing: !displayName, error: "" });
    }).catch(err => {
      if (!controller.signal.aborted) updateProfile({ error: err.message });
    });
    return () => controller.abort();
  }, [session, retry]);

  function openAuth(initialMode = "email", savingIdea = false) {
    setRequest({ initialMode, savingIdea });
  }

  function dismiss() {
    setRequest(null);
    updateProfile({ editing: false, closing: false, dismissed: true });
  }

  const value = { ...account, openAuth, displayName: name || session?.user.firstName || "Knove user",
    notifyProjectSaved: (undo, duplicate) => updateProfile({ saveNotice: { undo, duplicate }, failure: null }),
    notifyProjectUnsaved: undo => updateProfile({ saveNotice: { unsaved: true, undo }, notify: false, failure: null }),
    undoSave, removing, dismissToast,
    profileError: error, editName: () => updateProfile({ editing: true, dismissed: false, notify: false, saveNotice: null }) };
  return (
    <Account.Provider value={value}>
      {children}
      <ReducedMotionConfig>
        <AnimatePresence key={userId}>
          {showToast && <SuccessToast name={profile.notify && value.displayName}
            projectSaved={saveNotice} onDismiss={dismissToast} failure={failure} removing={removing}
            onUndo={saveNotice?.undo && (() => undoSave(saveNotice.undo))} />}
        </AnimatePresence>
      </ReducedMotionConfig>
      {dialogOpen && (
        <AuthDialog {...request} session={session} profile={session ? profile : null}
          closing={closing || Boolean(request && name && !editing)}
          onDismiss={dismiss}
          onRetry={() => { updateProfile({ error: "" }); setRetry(n => n + 1); }}
          onSaved={value => updateProfile({ name: value, closing: true, error: "" })} />
      )}
    </Account.Provider>
  );
}

function Session({ children }) {
  const clerk = useClerk();
  const { isLoaded, user } = useUser();
  const pendingSave = useRef(false);
  const account = { ready: isLoaded, user, clerk, pendingSave };
  return <Profile session={user ? clerk.session : null} account={account}>{children}</Profile>;
}

export default function AccountProvider({ children }) {
  const key = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;
  if (!key) return <Profile account={{ ready: true, user: null, clerk: null }}>{children}</Profile>;
  return (
    <ClerkProvider publishableKey={key}>
      {window.location.pathname === "/sso-callback"
        ? <>
          <div className="auth-return">
            <div className="auth-dialog" role="status">
              <div aria-hidden="true"><CodingBot /></div>
              <h2>Finishing sign-in…</h2>
            </div>
          </div>
          <AuthenticateWithRedirectCallback signInUrl="/#/profile" signUpUrl="/#/profile" />
        </>
        : <Session>{children}</Session>}
    </ClerkProvider>
  );
}
