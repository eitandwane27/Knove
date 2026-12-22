const { validateProfile, PILOT_TOPICS } = require("../models/recommendationProfile");
const { approved } = require("../models/beginnerCatalog");
const { recommendGuidedProject } = require("../services/recommendationService");

async function createRecommendation(request, response) {
  const { error, profile, recentIdeas, usedFormats } = validateProfile(request.body);
  if (error) {
    return response.status(400).json({ error });
  }

  try {
    // Untrusted tab history can only exclude exact pairs from eligible results.
    const limit = Object.hasOwn(PILOT_TOPICS, profile.interest) ? approved.length + 32 : 32;
    const seen = Array.isArray(request.body.seen) ? request.body.seen.slice(0, limit)
      .filter(pair => typeof pair?.conceptId === "string" && typeof pair.directionId === "string") : [];
    const recommendation = await recommendGuidedProject(profile, recentIdeas, seen, usedFormats);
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
