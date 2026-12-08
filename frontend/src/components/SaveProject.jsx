import { useState } from "react";
import { PROFILE } from "../routes.js";
import { saveProject } from "../services/projectsApi.js";
import AuthDialog from "./AuthDialog.jsx";

export default function SaveProject({ recommendation, saved, onSaved, onStartOver, editHref }) {
  const [showSignup, setShowSignup] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      await saveProject(recommendation);
      onSaved(recommendation);
    } catch (err) {
      if (err.status === 401) setShowSignup(true);
      else setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      {saved && <p className="action-message" role="status">Project saved.</p>}
      {error && <p className="action-message" role="alert">{error}</p>}
      <a className="btn btn--secondary" href={editHref}>Edit preferences</a>
      <button className="btn btn--quiet" type="button" disabled={saving} onClick={onStartOver}>Start over</button>
      {saved ? (
        <a className="btn btn--primary" href={`#${PROFILE}`}>View saved projects</a>
      ) : (
        <button className="btn btn--primary" type="button" disabled={saving} onClick={save}>
          {saving ? "Saving project…" : "Save project"}
        </button>
      )}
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
