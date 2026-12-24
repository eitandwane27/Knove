const { validateBrief } = require("../models/projectBrief");
const { createHash } = require("node:crypto");

const DEFAULT_STATUS = "not-started";
const PROJECT_STATUSES = [DEFAULT_STATUS, "ongoing", "done", "discarded"];

function withStatus(project) {
  return { ...project, status: project.status ?? DEFAULT_STATUS };
}

async function saveProject(request, response) {
  const brief = validateBrief(request.body?.brief);
  const source = request.body?.source;
  const { conceptId, directionId, deliveredMode } = request.body ?? {};
  const identity = deliveredMode ? { conceptId, directionId, deliveredMode } : {};
  const validPilot = deliveredMode === "original"
    ? /^creative-(fitness|personal-finance)-(page|click|update)$/.test(conceptId) &&
      typeof directionId === "string" && /^[\p{L}\p{N}-]{1,40}$/u.test(directionId)
    : ["curated", "personalized"].includes(deliveredMode) &&
      require("../models/beginnerCatalog").approved.some(item => item.conceptId === conceptId && item.directionId === directionId);
  if (!brief || !["sample", "deepseek", "curated"].includes(source) ||
      (deliveredMode !== undefined && !validPilot) || (source === "curated") !== (deliveredMode === "curated")) {
    return response.status(400).json({ error: "Provide a complete project recommendation." });
  }

  const { db, account } = response.locals;
  const ownerId = account._id;
  const id = createHash("sha256").update(JSON.stringify({ ownerId, brief, source, ...identity })).digest("hex");
  const project = await db.collection("projects").findOneAndUpdate(
    { _id: id, ownerId },
    { $setOnInsert: { ownerId, brief, source, ...identity, savedAt: new Date(), status: DEFAULT_STATUS } },
    { upsert: true, returnDocument: "after", projection: { ownerId: 0 } },
  );
  return response.json({ project: withStatus(project) });
}

async function listProjects(_request, response) {
  const { db, account } = response.locals;
  const projects = await db.collection("projects").find(
    { ownerId: account._id },
    { projection: { ownerId: 0 } },
  ).sort({ savedAt: -1 }).toArray();
  const profile = await db.collection("profiles").findOne({ _id: account._id });
  const pinnedProjectId = projects.some(p => p._id === profile?.pinnedProjectId)
    ? profile.pinnedProjectId : null;
  return response.json({ projects: projects.map(withStatus), pinnedProjectId });
}

async function setPinnedProject(request, response) {
  const { pinnedProjectId } = request.body ?? {};
  if ((pinnedProjectId !== null && (typeof pinnedProjectId !== "string" || !pinnedProjectId.trim())) ||
      Object.keys(request.body).length !== 1) {
    return response.status(400).json({ error: "Choose a saved project or clear the pin." });
  }
  const { db, account } = response.locals;
  if (pinnedProjectId !== null && !await db.collection("projects").findOne(
    { _id: pinnedProjectId, ownerId: account._id }, { projection: { _id: 1 } },
  )) {
    return response.status(404).json({ error: "This saved project could not be found." });
  }
  await db.collection("profiles").updateOne(
    { _id: account._id }, { $set: { pinnedProjectId } }, { upsert: true },
  );
  return response.json({ pinnedProjectId });
}

async function updateProjectStatus(request, response) {
  const status = request.body?.status;
  if (!PROJECT_STATUSES.includes(status)) {
    return response.status(400).json({ error: "Choose a valid project status." });
  }

  const { db, account } = response.locals;
  const project = await db.collection("projects").findOneAndUpdate(
    { _id: request.params.id, ownerId: account._id },
    { $set: { status } },
    { returnDocument: "after", projection: { ownerId: 0 } },
  );
  if (!project) return response.status(404).json({ error: "This saved project could not be found." });
  return response.json({ project });
}

module.exports = { setPinnedProject, saveProject, listProjects, updateProjectStatus };
