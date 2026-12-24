const { validateBrief } = require("../models/projectBrief");
const { createHash } = require("node:crypto");

const DEFAULT_STATUS = "not-started";
const PROJECT_STATUSES = [DEFAULT_STATUS, "ongoing", "done", "discarded"];

const artworkKey = ({ conceptId, directionId }) => JSON.stringify([conceptId, directionId]);
const interests = new Map(require("../models/beginnerCatalog").approved.map(item => [artworkKey(item), item.interest]));
const afterUpdate = { returnDocument: "after", projection: { ownerId: 0 } };

function stepKeysFor(brief) {
  const available = key => typeof brief?.[key] === "string" && brief[key].trim();
  return [available("firstTask") ? "firstTask" : "firstVersion", "portfolioProof", "demoTarget"].filter(available);
}

function withStatus(project) {
  const stepKeys = stepKeysFor(project.brief);
  const completed = new Set(Array.isArray(project.completedStepKeys) ? project.completedStepKeys : []);
  return {
    ...project,
    status: project.status ?? DEFAULT_STATUS,
    interest: interests.get(artworkKey(project)),
    stepKeys,
    completedStepKeys: stepKeys.filter(key => completed.has(key)),
  };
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
    { upsert: true, ...afterUpdate },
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
  const pinnedProjectId = profile?.pinnedProjectId && projects.some(p => p._id === profile.pinnedProjectId)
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
    afterUpdate,
  );
  if (!project) return response.status(404).json({ error: "This saved project could not be found." });
  return response.json({ project: withStatus(project) });
}

async function updateProjectStep(request, response) {
  const { key, completed } = request.body ?? {};
  if (typeof key !== "string" || typeof completed !== "boolean" || Object.keys(request.body).length !== 2) {
    return response.status(400).json({ error: "Provide a checklist key and completion flag." });
  }
  const { db, account } = response.locals;
  const projects = db.collection("projects");
  const filter = { _id: request.params.id, ownerId: account._id };
  const current = await projects.findOne(filter, { projection: { brief: 1 } });
  if (!current) return response.status(404).json({ error: "This saved project could not be found." });
  if (!stepKeysFor(current.brief).includes(key)) {
    return response.status(400).json({ error: "Choose an available checklist step." });
  }
  const project = await projects.findOneAndUpdate(filter, {
    [completed ? "$addToSet" : "$pull"]: { completedStepKeys: key },
  }, afterUpdate);
  if (!project) return response.status(404).json({ error: "This saved project could not be found." });
  return response.json({ project: withStatus(project) });
}

module.exports = { updateProjectStep, setPinnedProject, saveProject, listProjects, updateProjectStatus };
