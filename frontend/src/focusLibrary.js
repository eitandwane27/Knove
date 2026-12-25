import { readableText } from "./briefText.js";

export const statuses = {
  "not-started": "Not started",
  ongoing: "Ongoing",
  done: "Done",
  discarded: "Discarded",
};

export const defaultFilters = { query: "", status: "all", sort: "recent" };
export const projectTitle = project => readableText(project.brief?.title) || "Untitled project";

export function selectLibrary({ projects, pinnedProjectId }, { query = "", status = "all", sort } = {}) {
  const term = query.trim().toLowerCase();
  const counts = { all: 0, ...Object.fromEntries(Object.keys(statuses).map(key => [key, 0])) };
  let featured;
  const rows = [];
  for (const project of projects) {
    if (!projectTitle(project).toLowerCase().includes(term)) continue;
    counts.all++;
    counts[project.status]++;
    if (status !== "all" && status !== project.status) continue;
    if (project._id === pinnedProjectId) featured = project;
    else rows.push(project);
  }
  if (sort === "title") rows.sort((a, b) => projectTitle(a).localeCompare(projectTitle(b)));
  return { counts, featured, rows };
}

export function initialLibrary(account = null, generation = 0) {
  return { account, generation, library: null, pending: {}, errors: {}, loadError: null };
}

export function libraryReducer(state, action) {
  const { account, generation, type, lock, id, result } = action;
  if (type === "load" && generation > state.generation) return initialLibrary(account, generation);
  if (account !== state.account || generation !== state.generation) return state;
  if (!state.library) {
    if (type === "loaded") return { ...state, library: action.library };
    if (type === "loadFailed") return { ...state, loadError: action.message };
    return state;
  }
  const pending = { ...state.pending };
  const errors = { ...state.errors };
  if (type === "begin" && !pending[lock]) {
    pending[lock] = action;
    delete errors[lock];
    return { ...state, pending, errors };
  }
  const operation = pending[lock];
  if (!operation || operation.id !== id) return state;
  delete pending[lock];
  if (type === "failure") {
    errors[lock] = { ...operation, message: action.message };
    return { ...state, pending, errors };
  }
  if (type !== "success") return state;
  const library = { ...state.library };
  if (operation.unsave) {
    library.projects = library.projects.filter(project => project._id !== lock);
    if (library.pinnedProjectId === lock) library.pinnedProjectId = null;
  } else if (lock === "pin") library.pinnedProjectId = result.pinnedProjectId;
  else library.projects = library.projects.map(p => p._id === lock ? result.project : p);
  return { ...state, pending, library };
}
