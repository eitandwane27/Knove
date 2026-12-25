import { CodingBot, LaunchIcon, Planet } from "./HeroArt.jsx";
import { useEffect, useReducer, useRef, useState } from "react";
import { motion } from "motion/react";
import { ReducedMotionConfig, useMotionTokens } from "@animate-ui/react/utils/motion";
import { useMotionAllowed } from "../landingMotion.js";
import { listProjects, setPinnedProject, updateProjectStep, updateProjectStatus } from "../services/projectsApi.js";
import { useAccount } from "../Account.jsx";
import { PROFILE } from "../routes.js";
import { defaultFilters, initialLibrary, libraryReducer } from "../focusLibrary.js";
import FocusDashboard from "./FocusDashboard.jsx";
import ProjectChecklist, { SaveError } from "./ProjectChecklist.jsx";
import ProjectBrief from "./ProjectBrief.jsx";
import { FlowButton, FlowNotice } from "./FlowMotion.jsx";

function SavedProjectsSkeleton() {
  return (
    <>
      <span className="visually-hidden" role="status">Loading saved projects…</span>
      <div className="focus-dashboard focus-loading" aria-hidden="true">
        <div className="focus-search"><span /></div>
        <div className="focus-tools">
          <div><span /><span /><span /><span /><span /></div>
          <span className="loading-filter" />
          <span />
        </div>
        <div className="focus-panel">
          <div>
            <div className="focus-pinned"><span /></div>
            <span className="loading-title" />
            <span /><span />
            <div className="focus-actions"><span /><span /></div>
          </div>
          <div className="focus-checklist">
            <div><span /><span /></div>
            <span className="focus-progress" />
            {[72, 58, 82].map(width => (
              <div className="loading-step" key={width}><span style={{ width: width + "%" }} /></div>
            ))}
          </div>
        </div>
        <span className="loading-heading" />
        <ul className="focus-rows">
          {[48, 65, 39].map(width => (
            <li key={width}>
              <div className="loading-project"><span className="focus-icon" /><span style={{ width: width + "%" }} /></div>
              <span className="focus-status" /><span /><span />
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

export default function MyProfile(props) {
  const { ready, user, clerk } = useAccount();
  const account = ready ? user?.id : null;
  const session = clerk?.session;
  const [state, dispatch] = useReducer(libraryReducer, undefined, initialLibrary);
  const [filters, setFilters] = useState(defaultFilters);
  const [version, setVersion] = useState(0);
  const generation = useRef(0);
  const requests = useRef(new Map());
  const sequence = useRef(0);

  useEffect(() => {
    const scope = { account, generation: ++generation.current };
    dispatch({ ...scope, type: "load" });
    requests.current.clear();
    if (!account || !session || session.user.id !== account) return;
    const controller = new AbortController();
    listProjects(controller.signal, session).then(library => {
      if (!controller.signal.aborted) dispatch({ ...scope, type: "loaded", library });
    }).catch(error => {
      if (!controller.signal.aborted) dispatch({ ...scope, type: "loadFailed", message: error.message });
    });
    return () => controller.abort();
  }, [account, session, version, props.libraryVersion]);

  async function write(lock, change, send) {
    if (requests.current.has(lock) || session?.user.id !== account || state.account !== account) return;
    const id = ++sequence.current;
    requests.current.set(lock, id);
    const operation = { account, generation: state.generation, id, lock, ...change };
    dispatch({ ...operation, type: "begin" });
    try {
      const result = await send();
      if (result?.project && generation.current === operation.generation) props.onProgress(result.project);
      dispatch({ ...operation, type: "success", result });
    } catch (error) {
      dispatch({ ...operation, type: "failure", message: error.message });
    } finally {
      if (requests.current.get(lock) === id) requests.current.delete(lock);
    }
  }

  return <ProfileView {...props} {...(account && state.account === account ? state : initialLibrary())}
    filters={filters} onFilters={setFilters} refresh={() => setVersion(value => value + 1)}
    onUnsave={project => write(project._id, { unsave: true }, () => props.onRemove(project))}
    onPin={pinnedProjectId => write("pin", { pinnedProjectId }, () => setPinnedProject(pinnedProjectId, session))}
    onStatus={(id, status) => write(id, { status }, () => updateProjectStatus(id, status, session))}
    onStep={(id, key, completed) => write(id, { key, completed }, () => updateProjectStep(id, key, completed, session))} />;
}

export function ProfileView({ projectId, finderRoute, loadError, refresh, ...dashboard }) {
  const { library, pending, errors, onStep, onStatus } = dashboard;
  const { ready, user, openAuth } = useAccount();
  const moving = useMotionAllowed();
  const { spring, transition } = useMotionTokens();
  const briefHeading = useRef(null);
  const selected = library?.projects.find(project => project._id === projectId);
  const guest = ready && !user;

  function reveal(delay = 0, distance = 8) {
    return {
      initial: moving ? { opacity: 0.55, y: distance } : false,
      animate: { opacity: 1, y: 0 },
      transition: moving ? { ...spring.entrance, delay, opacity: { ...transition.reveal, delay } } : transition.instant,
    };
  }

  useEffect(() => {
    briefHeading.current?.focus({ preventScroll: true });
  }, [selected?._id]);

  if (selected?.brief) {
    const failed = errors[selected._id];
    return (
      <ProjectBrief recommendation={selected} saved headingRef={briefHeading}
        checklist={selected.stepKeys?.length ? <ProjectChecklist project={selected} pending={pending[selected._id]}
          error={failed} onStep={onStep} /> : null}>
        {failed?.status && <SaveError error={failed} retry={() => onStatus(selected._id, failed.status)} />}
        <FlowButton asChild><a className="btn btn--secondary" href={`#${PROFILE}`}>Back to saved projects</a></FlowButton>
      </ProjectBrief>
    );
  }

  return (
    <ReducedMotionConfig>
    <section aria-labelledby="profile-title" className={guest ? "wrap profile profile-guest" : "wrap profile focus-profile"}>
      {guest && (
        <motion.div className="profile-art" aria-hidden="true" {...reveal(0, 16)}>
          <Planet />
          <CodingBot greeting />
          <LaunchIcon />
        </motion.div>
      )}
      <header className="profile-overview">
        <h1 id="profile-title" tabIndex={-1}>{guest ? "My profile" : "Saved projects"}</h1>
      </header>
      {library && projectId ? (
        <motion.div className="profile-empty" {...reveal(0.08)}>
          <p>This project isn’t in your saved projects.</p>
          <FlowButton asChild><a className="btn btn--secondary" href={`#${PROFILE}`}>Back to saved projects</a></FlowButton>
        </motion.div>
      ) : !guest && !library && !loadError ? (
        <SavedProjectsSkeleton />
      ) : !guest ? (
        library?.projects.length ? <FocusDashboard {...dashboard} /> : (
        <div className="profile-library">
          {!library ? (
            <div className="profile-empty">
              <FlowNotice role="alert">{loadError}</FlowNotice>
              <FlowButton className="btn btn--secondary" type="button" onClick={refresh}>Try again</FlowButton>
            </div>
          ) : (
            <div className="profile-empty">
              <div aria-hidden="true"><CodingBot /></div>
              <p>When you save a project brief, it’ll appear here.</p>
              <FlowButton asChild><a className="btn btn--primary" href={`#${finderRoute}`}>Find a project</a></FlowButton>
            </div>
          )}
        </div>)
      ) : (
        <>
          <motion.p {...reveal(0.04)}>Sign in to reopen your saved projects and update their status.</motion.p>
          <motion.div className="profile-access" {...reveal(0.12)}>
            <FlowButton className="btn btn--primary" type="button" onClick={() => openAuth("email")}>Sign in</FlowButton>
            <FlowButton className="btn btn--secondary" type="button" onClick={() => openAuth("signup")}>Sign up</FlowButton>
          </motion.div>
        </>
      )}
    </section>
    </ReducedMotionConfig>
  );
}
