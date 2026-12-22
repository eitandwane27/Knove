const { validateBrief } = require("../models/projectBrief");
const { digest } = require("../services/accountService");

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
  const id = ownerId.toHexString() + ":" + digest(JSON.stringify({ brief, source, ...identity }));
  const project = await db.collection("projects").findOneAndUpdate(
    { _id: id },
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
  return response.json({ username: account.username, projects: projects.map(withStatus) });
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

module.exports = { saveProject, listProjects, updateProjectStatus };
