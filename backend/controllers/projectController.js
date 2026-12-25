const { validateBrief } = require("../models/projectBrief");
const { createHash, randomUUID } = require("node:crypto");

const { approved } = require("../models/beginnerCatalog");
const originalIds = new Set(approved.filter(p => p.row !== "guided").map(p => "creative-" + p.interest + "-" + p.row));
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
    ? originalIds.has(conceptId) &&
      typeof directionId === "string" && /^[\p{L}\p{N}-]{1,40}$/u.test(directionId)
    : ["curated", "personalized"].includes(deliveredMode) &&
      approved.some(item => item.conceptId === conceptId && item.directionId === directionId);
  if (!brief || !["sample", "deepseek", "curated"].includes(source) ||
      (deliveredMode !== undefined && !validPilot) || (source === "curated") !== (deliveredMode === "curated")) {
    return response.status(400).json({ error: "Provide a complete project recommendation." });
  }

  const { db, account } = response.locals;
  const ownerId = account._id;
  const id = createHash("sha256").update(JSON.stringify({ ownerId, brief, source, ...identity })).digest("hex");
  const projects = db.collection("projects");
  const fields = { ownerId, brief, source, ...identity, savedAt: new Date(), status: DEFAULT_STATUS };
  const result = await projects.findOneAndUpdate(
    { _id: id, ownerId },
    { $setOnInsert: fields },
    { upsert: true, includeResultMetadata: true, ...afterUpdate },
  );
  // A fresh save supersedes only the removal we saw, never a concurrent restore.
  if (result.value.undoId) {
    const fresh = await projects.findOneAndUpdate(
      { _id: id, ownerId, undoId: result.value.undoId },
      { $set: fields, $unset: { undoUntil: "", undoId: "", completedStepKeys: "" } }, afterUpdate,
    );
    if (!fresh) return response.status(409).json({ error: "This project changed. Try saving again." });
    return response.json({ project: withStatus(fresh), created: true });
  }
  return response.json({ project: withStatus(result.value), created: Boolean(result.lastErrorObject?.upserted) });
}

// The project write has committed. A pin failure must not suppress Undo.
async function reconcilePin(db, filter, update) {
  try {
    await db.collection("profiles").updateOne(filter, update);
  } catch (error) {
    console.warn("Project pin update failed:", error.name);
  }
}

async function unsaveProject(request, response) {
  const { db, account } = response.locals;
  const id = request.params.id;
  const { savedAt } = request.body ?? {};
  if (typeof savedAt !== "string" || !Number.isFinite(Date.parse(savedAt))) {
    return response.status(400).json({ error: "Choose a saved project." });
  }
  const projects = db.collection("projects");
  const owner = { _id: id, ownerId: account._id, undoUntil: null };
  // Quick undo only accepts untouched saves. The library confirms a specific progress snapshot.
  const progress = request.body.progress ?? { status: DEFAULT_STATUS, completedStepKeys: [] };
  const { status, completedStepKeys } = progress;
  if (!PROJECT_STATUSES.includes(status) || !Array.isArray(completedStepKeys) ||
      !completedStepKeys.every(key => typeof key === "string")) {
    return response.status(400).json({ error: "Invalid project progress." });
  }
  const undoId = randomUUID();
  // Allow for network latency around the eight-second Undo prompt.
  const undoUntil = new Date(Date.now() + 30000);
  const { modifiedCount } = await projects.updateOne({
    ...owner, savedAt: new Date(savedAt), status: status === DEFAULT_STATUS ? { $in: [DEFAULT_STATUS, null] } : status,
    ...(completedStepKeys.length
      ? { completedStepKeys: { $all: completedStepKeys, $size: completedStepKeys.length } }
      : { "completedStepKeys.0": { $exists: false } }),
  }, { $set: { undoId, undoUntil } });
  if (!modifiedCount && await projects.findOne(owner, { projection: { _id: 1 } })) {
    return response.status(409).json({ error: "This project has changed. Refresh to see its latest progress." });
  }
  if (modifiedCount) {
    await reconcilePin(db,
      { _id: account._id, pinnedProjectId: id }, { $set: { pinnedProjectId: null, undoPin: undoId } },
    );
  }
  return response.json({ removed: true, undoId: modifiedCount ? undoId : null });
}

async function restoreProject(request, response) {
  const { db, account } = response.locals;
  const { undoId } = request.body ?? {};
  if (typeof undoId !== "string" || !undoId) return response.status(400).json({ error: "Choose a project to restore." });
  const project = await db.collection("projects").findOneAndUpdate(
    { _id: request.params.id, ownerId: account._id, undoId, undoUntil: { $gt: new Date() } },
    { $unset: { undoId: "", undoUntil: "" } }, afterUpdate,
  );
  if (!project) return response.status(409).json({ error: "Undo is no longer available. Check your saved projects." });
  await reconcilePin(db,
    { _id: account._id, pinnedProjectId: null, undoPin: undoId },
    { $set: { pinnedProjectId: project._id }, $unset: { undoPin: "" } },
  );
  return response.json({ project: withStatus(project) });
}

async function listProjects(_request, response) {
  const { db, account } = response.locals;
  const projects = await db.collection("projects").find(
    { ownerId: account._id, undoUntil: null },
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
    { _id: pinnedProjectId, ownerId: account._id, undoUntil: null }, { projection: { _id: 1 } },
  )) {
    return response.status(404).json({ error: "This saved project could not be found." });
  }
  await db.collection("profiles").updateOne(
    { _id: account._id }, { $set: { pinnedProjectId }, $unset: { undoPin: "" } }, { upsert: true },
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
    { _id: request.params.id, ownerId: account._id, undoUntil: null },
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
  const filter = { _id: request.params.id, ownerId: account._id, undoUntil: null };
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

module.exports = { updateProjectStep, setPinnedProject, saveProject, unsaveProject, restoreProject, listProjects, updateProjectStatus };
