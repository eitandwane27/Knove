import { CodingBot, LaunchIcon, Planet } from "./HeroArt.jsx";
import { FolderSimple } from "@phosphor-icons/react/dist/csr/FolderSimple";
import { CaretDown } from "@phosphor-icons/react/dist/csr/CaretDown";
import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { ReducedMotionConfig, useMotionTokens } from "@animate-ui/react/utils/motion";
import { useMotionAllowed } from "../landingMotion.js";
import { listProjects, updateProjectStatus } from "../services/projectsApi.js";
import { useAccount } from "../Account.jsx";
import { PROFILE } from "../routes.js";
import { readableText } from "../briefText.js";
import AuthDialog from "./AuthDialog.jsx";
import ProjectBrief from "./ProjectBrief.jsx";
import { FlowButton, FlowLabel, FlowNotice } from "./FlowMotion.jsx";

const STATUS_LABELS = {
  "not-started": "Not started",
  ongoing: "Ongoing",
  done: "Done",
  discarded: "Discarded",
};

function SavedProjectsSkeleton() {
  return (
    <>
      <span className="visually-hidden" role="status">Loading saved projects…</span>
      <div className="projects-skeleton" aria-hidden="true">
        <ul className="project-counts">
          {Object.keys(STATUS_LABELS).map(status => (
            <li key={status}><span className="skeleton-count" /><span className="skeleton-label" /></li>
          ))}
        </ul>
        <ul className="saved-projects">
          {["17rem", "12.5rem", "9.5rem"].map(width => (
            <li className="profile-project" key={width}>
              <span className="profile-project-link">
                <span className="skeleton-folder" />
                <span className="skeleton-title" style={{ width }} />
              </span>
              <span className="profile-project-status skeleton-status" />
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

function ProjectRow({ project, onUpdate }) {
  const { clerk } = useAccount();
  const title = readableText(project.brief.title);
  const [pendingStatus, setPendingStatus] = useState(null);
  const [error, setError] = useState("");

  async function changeStatus(event) {
    const status = event.target.value;
    setPendingStatus(status);
    setError("");
    try {
      const { project: updatedProject } = await updateProjectStatus(project._id, status, clerk.session);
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
        <FolderSimple size={26} weight="duotone" aria-hidden="true" />
        <span>{title}</span>
      </a>
      <label className="profile-project-status" data-status={pendingStatus ?? project.status}>
        {pendingStatus && <span role="status">Saving…</span>}
        <select
          aria-label={`Status for ${title}`}
          value={pendingStatus ?? project.status}
          onChange={changeStatus}
          disabled={pendingStatus !== null}
        >
          {Object.entries(STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <CaretDown size={16} weight="bold" aria-hidden="true" />
      </label>
      {error && <FlowNotice className="profile-project-error" role="alert">{error}</FlowNotice>}
    </li>
  );
}

export default function MyProfile({ projectId, finderRoute }) {
  const { clerk, ready, user, displayName, editName, profileError } = useAccount();
  const moving = useMotionAllowed();
  const { spring, transition } = useMotionTokens();
  const [library, setLibrary] = useState(null);
  const [error, setError] = useState(null);
  const [authMode, setAuthMode] = useState(null);
  const [signingOut, setSigningOut] = useState(false);
  const [loadVersion, setLoadVersion] = useState(0);
  const briefHeading = useRef(null);
  const selected = library?.projects.find(project => project._id === projectId);
  const guest = ready && !user;
  const hasProfile = user && displayName;

  function reveal(delay = 0, distance = 8) {
    return {
      initial: moving ? { opacity: 0.55, y: distance } : false,
      animate: { opacity: 1, y: 0 },
      transition: moving ? { ...spring.entrance, delay, opacity: { ...transition.reveal, delay } } : transition.instant,
    };
  }

  useEffect(() => {
    briefHeading.current?.focus({ preventScroll: true });
  }, [selected]);

  useEffect(() => {
    if (!ready || !user) return;
    const controller = new AbortController();
    listProjects(controller.signal, clerk.session)
      .then(setLibrary)
      .catch(err => {
        if (!controller.signal.aborted) setError(err);
      });
    return () => controller.abort();
  }, [loadVersion, ready, user, clerk]);

  function refresh() {
    setError(null);
    setLibrary(null);
    setLoadVersion(version => version + 1);
  }

  async function logout() {
    setSigningOut(true);
    setError(null);
    try {
      // A same-hash redirect can leave Clerk waiting for a page navigation.
      await clerk.signOut(() => window.location.reload());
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
        <FlowButton asChild><a className="btn btn--secondary" href={`#${PROFILE}`}>Back to saved projects</a></FlowButton>
      </ProjectBrief>
    );
  }

  return (
    <ReducedMotionConfig>
    <section aria-labelledby="profile-title" className={guest ? "wrap profile profile-guest" : "wrap profile"}>
      {guest && (
        <motion.div className="profile-art" aria-hidden="true" {...reveal(0, 16)}>
          <Planet />
          <CodingBot greeting />
          <LaunchIcon />
        </motion.div>
      )}
      <header className="profile-overview">
        {hasProfile && <motion.span className="profile-avatar" aria-hidden="true" {...reveal()}>{user.imageUrl ? <img src={user.imageUrl} alt="" /> : displayName.slice(0, 2)}</motion.span>}
        <div>
          <h1 id="profile-title" tabIndex={-1}>My profile</h1>
          {hasProfile && <>
            <p>{displayName} <button className="auth-switch edit-name" type="button" onClick={editName}>Edit name</button></p>
            <p>{user.primaryEmailAddress?.emailAddress}</p>
            {profileError && <p role="alert">{profileError}</p>}
          </>}
        </div>
        {user && <FlowButton className="btn btn--secondary" type="button" disabled={signingOut} onClick={logout}><FlowLabel>{signingOut ? "Signing out…" : "Sign out"}</FlowLabel></FlowButton>}
      </header>
      {library && error && <FlowNotice role="alert">{error.message}</FlowNotice>}
      {library && projectId ? (
        <motion.div className="profile-empty" {...reveal(0.08)}>
          <p>This project isn’t in your saved projects.</p>
          <FlowButton asChild><a className="btn btn--secondary" href={`#${PROFILE}`}>Back to saved projects</a></FlowButton>
        </motion.div>
      ) : !guest ? (
        <motion.div className="profile-library" {...reveal(0.08)}>
          <h2 className="profile-projects-heading">Saved projects</h2>
          {!library && !error ? (
            <SavedProjectsSkeleton />
          ) : !library ? (
            <div className="profile-empty">
              <FlowNotice role="alert">{error.message}</FlowNotice>
              <FlowButton className="btn btn--secondary" type="button" onClick={refresh}>Try again</FlowButton>
            </div>
          ) : library.projects.length ? (
            <>
              <ul className="project-counts" role="list" aria-label="Projects by status">
                {Object.entries(STATUS_LABELS).map(([status, label]) => (
                  <li key={status} data-status={status}>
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
          ) : (
            <div className="profile-empty">
              <div aria-hidden="true"><CodingBot /></div>
              <p>When you save a project brief, it’ll appear here.</p>
              <FlowButton asChild><a className="btn btn--primary" href={`#${finderRoute}`}>Find a project</a></FlowButton>
            </div>
          )}
        </motion.div>
      ) : (
        <>
          <motion.p {...reveal(0.04)}>Sign in to reopen your saved projects and update their status.</motion.p>
          <motion.div className="profile-access" {...reveal(0.12)}>
            <FlowButton className="btn btn--primary" type="button" onClick={() => setAuthMode("email")}>Sign in</FlowButton>
            <FlowButton className="btn btn--secondary" type="button" onClick={() => setAuthMode("signup")}>Sign up</FlowButton>
          </motion.div>
        </>
      )}
      {authMode && <AuthDialog initialMode={authMode} onDismiss={() => setAuthMode(null)} />}
    </section>
    </ReducedMotionConfig>
  );
}
