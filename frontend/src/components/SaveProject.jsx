import { useState } from "react";
import { useAccount } from "../Account.jsx";
import { PROFILE } from "../routes.js";
import { saveProject } from "../services/projectsApi.js";
import AuthDialog from "./AuthDialog.jsx";
import { FlowButton, FlowLabel, FlowNotice } from "./FlowMotion.jsx";

export default function SaveProject({
  recommendation, saved, onSaved, onStartOver, editHref, onAnother, generating, generationError, incomplete, noMatches, remindToSave,
}) {
  const { clerk, ready } = useAccount();
  const [showSignup, setShowSignup] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    if (saving || !ready) return;
    if (!clerk?.session) return setShowSignup(true);
    setSaving(true);
    setError("");
    try {
      const session = clerk.session;
      await saveProject(recommendation, session);
      onSaved(recommendation, session.user.id);
    } catch (err) {
      if (err.status === 401 && !clerk.session) setShowSignup(true);
      else setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      {remindToSave && <p className="save-reminder">Save your previous idea before getting a new one if you’d like to keep it.</p>}
      <div className="brief-buttons">
        {saved ? (
          <FlowButton asChild><a className="btn btn--primary" href={`#${PROFILE}`}>View saved projects</a></FlowButton>
        ) : (
          <FlowButton className="btn btn--primary" type="button" disabled={!ready || saving || generating} onClick={save}>
            <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round">
              <path d="M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-5Z" />
            </svg>
            <FlowLabel>{saving ? "Saving…" : "Save this idea"}</FlowLabel>
          </FlowButton>
        )}
        {onAnother && (
          <FlowButton className="btn btn--secondary" type="button" disabled={saving || generating}
            onClick={event => { setError(""); onAnother(event); }}>
            <FlowLabel>{generating ? "Finding an idea…" : "Find another idea"}</FlowLabel>
          </FlowButton>
        )}
      </div>
      {saved && <FlowNotice role="status">Project saved.</FlowNotice>}
      {generating && <p className="visually-hidden" role="status">Finding another idea…</p>}
      {(error || generationError) && <FlowNotice role="alert">{error || generationError}</FlowNotice>}
      <div className="brief-links">
        <a href={editHref}>{incomplete ? "Continue assessment" : "Edit preferences"}</a>
        {noMatches && !saved && <a href={"#" + PROFILE}>View saved projects</a>}
        <FlowButton type="button" disabled={saving || generating} onClick={onStartOver}>Start over</FlowButton>
      </div>
      {showSignup && (
        <AuthDialog
          initialMode="signup"
          description="Save this project and find it later in My profile."
          onSuccess={() => {
            setShowSignup(false);
            save();
          }}
          onDismiss={() => setShowSignup(false)}
        />
      )}
    </>
  );
}
