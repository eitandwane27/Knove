import { useState } from "react";
import { CaretDown } from "@phosphor-icons/react/dist/csr/CaretDown";
import { useAccount } from "../Account.jsx";
import { PROFILE } from "../routes.js";
import { FlowButton } from "./FlowMotion.jsx";

function SignInButton() {
  const { openAuth } = useAccount();
  return (
    <FlowButton className="nav-button nav-profile" type="button" aria-haspopup="dialog" onClick={() => openAuth()}>
      Sign in
    </FlowButton>
  );
}

function validPhoto(value) {
  if (typeof value !== "string") return;
  try {
    const url = new URL(value);
    if (url.protocol === "https:") return url.href;
  } catch {
    return;
  }
}

function Avatar({ photo, name }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="nav-avatar" aria-hidden="true">
      {photo && !failed
        ? <img src={photo} alt="" onError={() => setFailed(true)} />
        : Array.from(name)[0].toUpperCase()}
    </span>
  );
}

function AccountMenu({ name, children }) {
  const { user, clerk, editName, profileError } = useAccount();
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState(null);

  async function logout() {
    setSigningOut(true);
    setError(null);
    try {
      // A same-hash redirect can leave Clerk waiting for a page navigation.
      await clerk.signOut(() => window.location.reload());
    } catch (err) {
      setError(err.message);
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <>
      <button type="button" className="nav-account" popoverTarget="account-panel" aria-label={`Account, ${name}`}>
        {children}
        <CaretDown aria-hidden="true" size={16} weight="bold" />
      </button>
      <div id="account-panel" popover="auto" className="account-panel">
        <strong>{name}</strong>
        <p>{user.primaryEmailAddress?.emailAddress}</p>
        <button type="button" popoverTarget="account-panel" popoverTargetAction="hide" onClick={editName}>Edit name</button>
        {profileError && <p role="alert">{profileError}</p>}
        <button type="button" disabled={signingOut} onClick={logout}>
          {signingOut ? "Signing out…" : "Sign out"}
        </button>
        {error && <p role="alert">{error}</p>}
      </div>
    </>
  );
}

export default function AccountNav({ current }) {
  const { ready, user, displayName } = useAccount();
  if (!ready) return <span className="nav-placeholder" aria-hidden="true" />;
  if (!user) return <SignInButton />;

  const name = displayName?.trim() || user.firstName?.trim() || "Knove user";
  const photo = (user.hasImage && validPhoto(user.imageUrl)) ||
    user.externalAccounts?.filter(account => account.provider === "google")
      .map(account => validPhoto(account.imageUrl)).find(Boolean);
  const avatar = <Avatar key={photo} photo={photo} name={name} />;
  return (
    <div className="nav-identity" key={user.id}>
      {current === "page" ? <AccountMenu name={name}>{avatar}</AccountMenu> : (
        <FlowButton asChild>
          <a className="nav-member" href={`#${PROFILE}`}
            aria-current={current} aria-label={`My profile, ${name}`}>
            {avatar}
            <span className="avatar-hint" aria-hidden="true">My profile</span>
          </a>
        </FlowButton>
      )}
    </div>
  );
}
