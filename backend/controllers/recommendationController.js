const { validateProfile } = require("../models/recommendationProfile");
const { projectsByInterest } = require("../models/beginnerCatalog");
const { recommendGuidedProject } = require("../services/recommendationService");
const clerk = require("../services/clerk");

async function createRecommendation(request, response) {
  const { error, profile, recentIdeas, usedFormats } = validateProfile(request.body);
  if (error) {
    return response.status(400).json({ error });
  }

  try {
    // Untrusted tab history can only exclude exact pairs from eligible results.
    const pool = profile.level === "beginner" ? projectsByInterest.get(profile.interest) : undefined;
    const allowed = new Set(pool?.map(p => p.conceptId));
    const seen = Array.isArray(request.body.seen) ? request.body.seen
      .filter(pair => typeof pair?.conceptId === "string" && typeof pair.directionId === "string" &&
        (!pool || allowed.has(pair.conceptId) || pair.conceptId.startsWith("creative-" + profile.interest + "-")))
      .slice(0, (pool?.length ?? 0) + 32) : [];
    const excludedTitles = [...(recentIdeas ?? [])];
    if (request.get?.("Authorization")) {
      const account = await clerk.getAccount(request);
      if (!account) return response.status(401).json({ error: "Sign in again to check your saved projects." });
      const db = await request.app.locals.database(response);
      const saved = await db.collection("projects").find(
        { ownerId: account._id, undoUntil: null },
        { projection: { _id: 0, conceptId: 1, directionId: 1, "brief.title": 1 } },
      ).toArray();
      // Account history must survive the limits applied to browser history above.
      for (const project of saved) {
        if (allowed.has(project.conceptId)) seen.push(project);
        if (project.brief?.title) excludedTitles.push(project.brief.title);
      }
    }
    const recommendation = await recommendGuidedProject(profile, excludedTitles, seen, usedFormats);
    if (recommendation.code) {
      return response.status(recommendation.code === "NO_FIT" ? 422 : 409).json(recommendation);
    }
    return response.set("Cache-Control", "no-store").json(recommendation);
  } catch (error) {
    console.error("Recommendation failed:", error.message);
    if (error.status === 503) {
      return response.status(503).json({ error: "Project suggestions are temporarily unavailable. Try again later." });
    }
    if (error.name === "TimeoutError") {
      return response.status(504).json({ error: "The recommendation took too long. Try again." });
    }
    return response.status(502).json({ error: "Could not generate a project idea. Try again." });
  }
}

module.exports = { createRecommendation };
