import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useIsPresent } from "motion/react";
import { useMotionTokens } from "@animate-ui/react/utils/motion";
import { DotsThree } from "@phosphor-icons/react/dist/csr/DotsThree";
import { useMotionAllowed } from "../landingMotion.js";
import { ArrowRight } from "@phosphor-icons/react/dist/csr/ArrowRight";
import { FolderSimple } from "@phosphor-icons/react/dist/csr/FolderSimple";
import { MagnifyingGlass } from "@phosphor-icons/react/dist/csr/MagnifyingGlass";
import { PushPin } from "@phosphor-icons/react/dist/csr/PushPin";
import { PROFILE } from "../routes.js";
import interests from "../beginner.generated.js";
import { readableText, splitVersion } from "../briefText.js";
import { defaultFilters, projectTitle, selectLibrary, statuses } from "../focusLibrary.js";
import ProjectChecklist, { SaveError } from "./ProjectChecklist.jsx";
import FlowDialog, { closeDialog } from "./FlowDialog.jsx";
import { FlowButton } from "./FlowMotion.jsx";
import "../focusDashboard.css";

const art = new Map(interests.map(item => [item.interest, item.art]));
const href = project => "#" + PROFILE + "/projects/" + encodeURIComponent(project._id);
const filtersList = Object.entries({ all: "All", ...statuses });

function ProjectIcon({ interest, id }) {
  const [failed, setFailed] = useState(false);
  const name = art.get(interest);
  const tone = Array.from(id).reduce((sum, char) => sum + char.codePointAt(0), 0) % 3;
  return <span className="focus-icon" data-tone={tone} aria-hidden="true">
    {name && !failed ? <img src={"/assets/interests/" + name + ".webp"} alt="" onError={() => setFailed(true)} />
      : <FolderSimple size={24} weight="duotone" />}
  </span>;
}

function Status({ project, pending, onStatus }) {
  return <label className="focus-status" data-value={project.status}>
    <select aria-label={"Status for " + projectTitle(project)} disabled={!!pending}
      value={project.status} onChange={event => onStatus(project._id, event.target.value)}>
      {Object.entries(statuses).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select>
  </label>;
}

function ProjectRow({ ref, moving, removing, children }) {
  const present = useIsPresent();
  const { spring, transition } = useMotionTokens();
  return <motion.li ref={ref} inert={!present} initial={false}
    layout={moving ? "position" : false}
    animate={{ opacity: moving && removing ? 0.65 : 1 }}
    exit={{ opacity: 0, transition: moving && removing ? transition.fade : transition.instant }}
    transition={{ layout: spring.reflow, opacity: moving ? transition.fade : transition.instant }}>
    {children}
  </motion.li>;
}

export default function FocusDashboard({ library, filters = defaultFilters, onFilters, pending = {}, errors = {},
  onPin, onStatus, onStep, onUnsave }) {
  const [confirm, setConfirm] = useState(null);
  const moving = useMotionAllowed();
  const { spring, transition } = useMotionTokens();
  const actions = useRef(null);
  const [searching, setSearching] = useState(false);
  const pinLocked = Boolean(pending.pin || Object.values(pending).some(change => change.unsave));
  const { counts, featured, rows } = selectLibrary(library, filters);
  const hiddenErrors = library.projects.filter(project =>
    errors[project._id] && project !== featured && !rows.includes(project));
  const search = useRef(null);
  const restore = useRef(null);
  function change(patch) {
    setSearching("query" in patch);
    onFilters({ ...filters, ...patch });
  }

  function closeActions() {
    actions.current?.hidePopover();
    document.getElementById("pin-" + featured._id)?.focus({ preventScroll: true });
  }

  // Follow a moved pin or filtered row unless the learner has already moved focus.
  useEffect(() => {
    const target = restore.current;
    if (!target || pending[target.lock]) return;
    restore.current = null;
    if (document.activeElement === document.body) {
      (document.getElementById(target.id) ?? search.current)?.focus();
    }
  }, [pending]);

  function pin(id) {
    if (id === null && featured) closeActions();
    setSearching(false);
    restore.current = { lock: "pin", id: "pin-" + (id ?? featured?._id) };
    onPin(id);
  }

  function unsave(project) {
    const id = project._id;
    return <button type="button" id={"unsave-" + id} className="focus-unsave"
      aria-label={"Unsave " + projectTitle(project)} disabled={!!pending[id] || pinLocked}
      onClick={() => {
        if (project === featured) closeActions();
        setSearching(false);
        setConfirm(project);
      }}>Unsave</button>;
  }

  function status(project) {
    return <Status project={project} pending={pending[project._id]} onStatus={(id, value) => {
      setSearching(false);
      restore.current = { lock: id, id: "project-" + id };
      onStatus(id, value);
    }} />;
  }

  function feedback(id) {
    const error = errors[id];
    return <>
      {pending[id]?.status && <span className="visually-hidden" role="status">Saving…</span>}
      {pending[id]?.unsave && <span className="visually-hidden" role="status">Unsaving…</span>}
      {error?.unsave && <span className="focus-error" role="alert">{error.message}</span>}
      {error?.status && <SaveError error={error} retry={() => onStatus(id, error.status)} />}
      {id !== featured?._id && error?.key &&
        <SaveError error={error} retry={() => onStep(id, error.key, error.completed)} />}
    </>;
  }

  return (
    <>
    {confirm && <FlowDialog className="restart-dialog unsave-dialog" aria-labelledby="unsave-title"
      onKeyDown={event => {
        // Native dialog cancellation can be non-cancelable after a programmatic open.
        if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
        event.preventDefault();
        closeDialog(event.currentTarget);
      }}
      aria-describedby="unsave-description" onClose={event => {
        setConfirm(null);
        if (event.currentTarget.returnValue !== "unsave") return;
        restore.current = { lock: confirm._id, id: (confirm === featured ? "pin-" : "unsave-") + confirm._id };
        onUnsave(confirm);
      }}>
      <h2 id="unsave-title">Unsave “{projectTitle(confirm)}”?</h2>
      <p id="unsave-description">This removes the project from your saved projects.
        {Boolean(confirm.completedStepKeys?.length || confirm.status !== "not-started") &&
          " Your status and checklist progress will be lost."}</p>
      <div className="restart-actions">
        <FlowButton type="button" className="btn btn--secondary"
          onClick={event => closeDialog(event.currentTarget.closest("dialog"))}>Cancel</FlowButton>
        <FlowButton type="button" className="btn btn--primary"
          onClick={event => closeDialog(event.currentTarget.closest("dialog"), "unsave")}>Unsave</FlowButton>
      </div>
    </FlowDialog>}
    <div className="focus-dashboard">
      <label className="focus-search">
        <MagnifyingGlass aria-hidden="true" size={20} />
        <input type="search" ref={search} aria-label="Search projects" placeholder="Search projects"
          value={filters.query} onChange={event => change({ query: event.target.value })} />
      </label>
      <div className="focus-tools">
        <div role="group" aria-label="Filter by status">
          {filtersList.map(([key, label]) => <button key={key} type="button"
            aria-pressed={filters.status === key} onClick={() => change({ status: key })}>
            {filters.status === key && (moving
              ? <motion.span className="focus-selection" aria-hidden="true" layoutId="saved-filter" transition={spring.selection} />
              : <span className="focus-selection" aria-hidden="true" />)}
            {label} <span className="focus-count">{counts[key]}</span>
          </button>)}
        </div>
        <select aria-label="Filter by status" value={filters.status} onChange={event => change({ status: event.target.value })}>
          {filtersList.map(([key, label]) => <option key={key} value={key}>
            {key === "all" ? "All projects" : label} ({counts[key]})
          </option>)}
        </select>
        <select aria-label="Sort projects" value={filters.sort} onChange={event => change({ sort: event.target.value })}>
          <option value="recent">Recently saved</option>
          <option value="title">Title A–Z</option>
        </select>
      </div>
      {pending.pin && <span className="visually-hidden" role="status">Saving pin…</span>}
      <SaveError error={errors.pin} retry={() => pin(errors.pin.pinnedProjectId)} />
      {hiddenErrors.map(project => <div key={project._id}>
        <strong>{projectTitle(project)}</strong>
        {feedback(project._id)}
      </div>)}
      {featured && <motion.section className="focus-panel"
        initial={false}
        animate={{ opacity: moving && pending[featured._id]?.unsave ? 0.75 : 1 }}
        transition={moving ? transition.fade : transition.instant}>
        <div>
          <div className="focus-pinned">
            <PushPin weight="fill" aria-hidden="true" size={18} /> {pending.pin ? "Saving pin…" : "Pinned project"}
            <FlowButton type="button" className="focus-more" id={"pin-" + featured._id}
              aria-label={"Actions for " + projectTitle(featured)} popoverTarget="pinned-actions">
              <DotsThree size={26} weight="bold" aria-hidden="true" />
            </FlowButton>
            <div ref={actions} id="pinned-actions" popover="auto" className="focus-menu">
              <button type="button" aria-label={"Unpin " + projectTitle(featured)}
                disabled={pinLocked} onClick={() => pin(null)}>Unpin</button>
              {unsave(featured)}
            </div>
          </div>
          <div className="focus-summary">
            <AnimatePresence initial={false} mode="popLayout">
              <motion.div key={featured._id} initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                transition={moving ? transition.fade : transition.instant}
                exit={{ opacity: 0, transition: moving ? transition.fade : transition.instant }}>
                <h2>{projectTitle(featured)}</h2>
                <p>{readableText(featured.brief?.realLifeExample).trim() || splitVersion(featured.brief?.firstVersion).action}</p>
              </motion.div>
            </AnimatePresence>
          </div>
          <div className="focus-actions">
            <FlowButton asChild><a id={"project-" + featured._id} href={href(featured)}>Open project <ArrowRight aria-hidden="true" /></a></FlowButton>
            {status(featured)}
          </div>
          {feedback(featured._id)}
        </div>
        <ProjectChecklist key={featured._id} project={featured} pending={pending[featured._id]} error={errors[featured._id]} onStep={onStep} />
      </motion.section>}
      {rows.length > 0 && <>
        {featured && <h2>Other projects</h2>}
        <ul className="focus-rows" role="list">
          <AnimatePresence mode="popLayout" initial={false}>
          {rows.map(project => <ProjectRow key={project._id} moving={moving && !searching}
            removing={pending[project._id]?.unsave}>
            <a id={"project-" + project._id} href={href(project)}>
              <ProjectIcon interest={project.interest} id={project._id} />
              {projectTitle(project)}
            </a>
            {status(project)}
            <FlowButton type="button" className="focus-pin" id={"pin-" + project._id} aria-label={"Pin " + projectTitle(project)}
              disabled={pinLocked} onClick={() => pin(project._id)}>
              <PushPin size={21} weight={pending.pin?.pinnedProjectId === project._id ? "fill" : "regular"} aria-hidden="true" />
            </FlowButton>
            {unsave(project)}
            {feedback(project._id)}
          </ProjectRow>)}
          </AnimatePresence>
        </ul>
      </>}
      {!featured && !rows.length && <div className="profile-empty">
        <p>No matching projects.</p>
        <button type="button" onClick={() => { change(defaultFilters); search.current.focus(); }}>Clear filters</button>
      </div>}
    </div>
    </>
  );
}
