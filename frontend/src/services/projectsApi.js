async function request(path, options, session) {
  const token = await session?.getToken();
  if (token) options.headers = { ...options.headers, Authorization: "Bearer " + token };
  let response;
  try {
    response = await fetch("/api" + path, options);
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new Error("Could not reach the server. Try again.");
  }

  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    throw Object.assign(new Error(result?.error || "The server could not complete the request."), {
      status: response.status,
    });
  }
  return result;
}

function sendJson(path, method, data, session) {
  return request(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  }, session);
}

export function saveProject({ source, brief, conceptId, directionId, deliveredMode }, session) {
  return sendJson("/projects", "POST", { source, brief, ...(deliveredMode && { conceptId, directionId, deliveredMode }) }, session);
}

export function unsaveProject({ id, savedAt }, session, progress) {
  return sendJson("/projects/" + encodeURIComponent(id), "DELETE", { savedAt, progress }, session);
}

export function restoreProject(id, undoId, session) {
  return sendJson("/projects/" + encodeURIComponent(id) + "/restore", "POST", { undoId }, session);
}

export function listProjects(signal, session) {
  return request("/projects", { signal }, session);
}

export function updateProjectStatus(id, status, session) {
  return sendJson("/projects/" + encodeURIComponent(id), "PATCH", { status }, session);
}

export function loadProfile(signal, session) {
  return request("/profile", { signal }, session);
}

export function saveName(displayName, session) {
  return sendJson("/profile", "PUT", { displayName }, session);
}

export function setPinnedProject(pinnedProjectId, session) {
  return sendJson("/profile/pin", "PUT", { pinnedProjectId }, session);
}

export function updateProjectStep(id, key, completed, session) {
  return sendJson("/projects/" + encodeURIComponent(id) + "/checklist", "PATCH", { key, completed }, session);
}
