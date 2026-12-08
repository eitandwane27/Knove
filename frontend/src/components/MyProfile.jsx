import { useEffect, useRef, useState } from "react";
import { listProjects, signOut, updateProjectStatus } from "../services/projectsApi.js";
import { PROFILE } from "../routes.js";
import AuthDialog from "./AuthDialog.jsx";
import ProjectBrief from "./ProjectBrief.jsx";

const STATUS_LABELS = {
  "not-started": "Not started",
  ongoing: "Ongoing",
  done: "Done",
  discarded: "Discarded",
};

function ProjectRow({ project, onUpdate }) {
  const [pendingStatus, setPendingStatus] = useState(null);
  const [error, setError] = useState("");

  async function changeStatus(event) {
    const status = event.target.value;
    setPendingStatus(status);
    setError("");
    try {
      const { project: updatedProject } = await updateProjectStatus(project._id, status);
      onUpdate(updatedProject);
    } catch (err) {
      setError(err.message);
    } finally {
      setPendingStatus(null);
    }
  }

  return (
    <li className="profile-project">
      <a className="profile-project-link" href={`#${PROFILE}/projects/${encodeURIComponent(project._id)}`}>
        {project.brief.title}
      </a>
      <label className="profile-project-status">
        <span>{pendingStatus ? "Saving…" : "Status"}</span>
        <select
          aria-label={`Status for ${project.brief.title}`}
          value={pendingStatus ?? project.status}
          onChange={changeStatus}
          disabled={pendingStatus !== null}
        >
          {Object.entries(STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </label>
      {error && <p className="profile-project-error" role="alert">{error}</p>}
    </li>
  );
}

export default function MyProfile({ projectId }) {
  const [library, setLibrary] = useState(null);
  const [error, setError] = useState(null);
  const [showLogin, setShowLogin] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [loadVersion, setLoadVersion] = useState(0);
  const briefHeading = useRef(null);
  const selected = library?.projects.find(project => project._id === projectId);

  useEffect(() => {
    briefHeading.current?.focus({ preventScroll: true });
  }, [selected]);

  useEffect(() => {
    const controller = new AbortController();
    listProjects(controller.signal)
      .then(setLibrary)
      .catch(err => {
        if (!controller.signal.aborted) setError(err);
      });
    return () => controller.abort();
  }, [loadVersion]);

  function refresh() {
    setError(null);
    setLibrary(null);
    setLoadVersion(version => version + 1);
  }

  async function logout() {
    setSigningOut(true);
    setError(null);
    try {
      await signOut();
      refresh();
    } catch (err) {
      setError(err);
    } finally {
      setSigningOut(false);
    }
  }

  function replaceProject(updatedProject) {
    setLibrary(current => current && {
      ...current,
      projects: current.projects.map(project => project._id === updatedProject._id ? updatedProject : project),
    });
  }

  if (selected) {
    return (
      <ProjectBrief recommendation={selected} saved headingRef={briefHeading}>
        <a className="btn btn--secondary" href={`#${PROFILE}`}>Back to saved projects</a>
      </ProjectBrief>
    );
  }

  return (
    <section aria-labelledby="profile-title" className="wrap profile">
      <header className="profile-overview">
        {library && <span className="profile-avatar" aria-hidden="true">{library.username.slice(0, 2)}</span>}
        <div>
          <h1 id="profile-title" tabIndex={-1}>My profile</h1>
          {library && <p>{library.username}</p>}
        </div>
        {library && <button className="btn btn--secondary" type="button" disabled={signingOut} onClick={logout}>{signingOut ? "Signing out…" : "Sign out"}</button>}
      </header>
      {library && projectId ? (
        <>
          <p className="profile-empty">This project isn’t in your saved projects.</p>
          <a className="btn btn--secondary" href={`#${PROFILE}`}>Back to saved projects</a>
        </>
      ) : library ? (
        <>
          <h2 className="profile-projects-heading">Saved projects</h2>
          {library.projects.length ? (
            <>
              <ul className="project-counts" role="list" aria-label="Projects by status">
                {Object.entries(STATUS_LABELS).map(([status, label]) => (
                  <li key={status}>
                    <strong>{library.projects.filter(project => project.status === status).length}</strong>
                    <span>{label}</span>
                  </li>
                ))}
              </ul>
              <ul className="saved-projects" role="list">
                {library.projects.map(project => (
                  <ProjectRow
                    key={project._id}
                    project={project}
                    onUpdate={replaceProject}
                  />
                ))}
              </ul>
            </>
          ) : <p className="profile-empty">When you save a project brief, it’ll appear here.</p>}
          {error && <p role="alert">{error.message}</p>}
        </>
      ) : error?.status === 401 ? (
        <div className="profile-guest">
          <div>
            <h2>Saved projects</h2>
            <p>Sign in to reopen your briefs and update your project status.</p>
            <button className="btn btn--primary" type="button" onClick={() => setShowLogin(true)}>Sign in</button>
          </div>
          <img src="/assets/robot.png" width="220" height="149" alt="" />
        </div>
      ) : error ? (
        <>
          <p role="alert">{error.message}</p>
          <button className="btn btn--secondary" type="button" onClick={refresh}>Try again</button>
        </>
      ) : <p role="status">Loading saved projects…</p>}
      {showLogin && (
        <AuthDialog
          initialMode="login"
          description="Open your saved projects."
          onSuccess={() => {
            setShowLogin(false);
            refresh();
          }}
          onDismiss={() => setShowLogin(false)}
        />
      )}
    </section>
  );
}
