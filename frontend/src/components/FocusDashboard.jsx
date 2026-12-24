import { useEffect, useRef, useState } from "react";
import { ArrowRight } from "@phosphor-icons/react/dist/csr/ArrowRight";
import { FolderSimple } from "@phosphor-icons/react/dist/csr/FolderSimple";
import { MagnifyingGlass } from "@phosphor-icons/react/dist/csr/MagnifyingGlass";
import { PushPin } from "@phosphor-icons/react/dist/csr/PushPin";
import { PROFILE } from "../routes.js";
import interests from "../beginner.generated.js";
import { readableText, splitVersion } from "../briefText.js";
import { defaultFilters, projectTitle, selectLibrary, statuses } from "../focusLibrary.js";
import ProjectChecklist, { SaveError } from "./ProjectChecklist.jsx";
import "../focusDashboard.css";

const art = new Map(interests.map(item => [item.interest, item.art]));
const href = project => "#" + PROFILE + "/projects/" + encodeURIComponent(project._id);
const filtersList = Object.entries({ all: "All", ...statuses });

function ProjectIcon({ interest }) {
  const [failed, setFailed] = useState(false);
  const name = art.get(interest);
  return <span className="focus-icon" aria-hidden="true">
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

export default function FocusDashboard({ library, filters = defaultFilters, onFilters, pending = {}, errors = {},
  onPin, onStatus, onStep }) {
  const { counts, featured, rows } = selectLibrary(library, filters);
  const hiddenErrors = library.projects.filter(project =>
    errors[project._id] && project !== featured && !rows.includes(project));
  const search = useRef(null);
  const restore = useRef(null);
  const change = patch => onFilters({ ...filters, ...patch });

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
    restore.current = { lock: "pin", id: "pin-" + (id ?? featured?._id) };
    onPin(id);
  }

  function status(project) {
    return <Status project={project} pending={pending[project._id]} onStatus={(id, value) => {
      restore.current = { lock: id, id: "project-" + id };
      onStatus(id, value);
    }} />;
  }

  function feedback(id) {
    const error = errors[id];
    return <>
      {pending[id]?.status && <span role="status">Saving…</span>}
      {error?.status && <SaveError error={error} retry={() => onStatus(id, error.status)} />}
      {id !== featured?._id && error?.key &&
        <SaveError error={error} retry={() => onStep(id, error.key, error.completed)} />}
    </>;
  }

  return (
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
            {label} <span>{counts[key]}</span>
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
      {pending.pin && <span role="status">Saving pin…</span>}
      <SaveError error={errors.pin} retry={() => pin(errors.pin.pinnedProjectId)} />
      {hiddenErrors.map(project => <div key={project._id}>
        <strong>{projectTitle(project)}</strong>
        {feedback(project._id)}
      </div>)}
      {featured && <section className="focus-panel">
        <div>
          <div className="focus-pinned">
            <PushPin weight="fill" aria-hidden="true" size={18} /> Pinned project
            <button type="button" id={"pin-" + featured._id} aria-label={"Unpin " + projectTitle(featured)}
              disabled={!!pending.pin} onClick={() => pin(null)}>Unpin</button>
          </div>
          <h2>{projectTitle(featured)}</h2>
          <p>{readableText(featured.brief?.realLifeExample).trim() || splitVersion(featured.brief?.firstVersion).action}</p>
          <div className="focus-actions">
            <a id={"project-" + featured._id} href={href(featured)}>Open project <ArrowRight aria-hidden="true" /></a>
            {status(featured)}
          </div>
          {feedback(featured._id)}
        </div>
        <ProjectChecklist project={featured} pending={pending[featured._id]} error={errors[featured._id]} onStep={onStep} />
      </section>}
      {rows.length > 0 && <>
        {featured && <h2>Other projects</h2>}
        <ul className="focus-rows" role="list">
          {rows.map(project => <li key={project._id}>
            <a id={"project-" + project._id} href={href(project)}>
              <ProjectIcon interest={project.interest} />
              {projectTitle(project)}
            </a>
            {status(project)}
            <button type="button" id={"pin-" + project._id} aria-label={"Pin " + projectTitle(project)}
              disabled={!!pending.pin} onClick={() => pin(project._id)}>
              <PushPin size={21} aria-hidden="true" />
            </button>
            {feedback(project._id)}
          </li>)}
        </ul>
      </>}
      {!featured && !rows.length && <div className="profile-empty">
        <p>No matching projects.</p>
        <button type="button" onClick={() => { onFilters(defaultFilters); search.current.focus(); }}>Clear filters</button>
      </div>}
    </div>
  );
}
