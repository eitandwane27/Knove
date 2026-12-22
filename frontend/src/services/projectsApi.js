async function request(path, options) {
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

function sendJson(path, method, data) {
  return request(path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
}

export function authenticate(mode, credentials) {
  return sendJson("/auth/" + mode, "POST", credentials);
}

export function signOut() {
  return sendJson("/auth/logout", "POST", {});
}

export function saveProject({ source, brief, conceptId, directionId, deliveredMode }) {
  return sendJson("/projects", "POST", { source, brief, ...(deliveredMode && { conceptId, directionId, deliveredMode }) });
}

export function listProjects(signal) {
  return request("/projects", { signal });
}

export function updateProjectStatus(id, status) {
  return sendJson("/projects/" + encodeURIComponent(id), "PATCH", { status });
}
