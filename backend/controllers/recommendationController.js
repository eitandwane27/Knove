const { validateProfile } = require("../models/recommendationProfile");
const { recommendProject } = require("../services/recommendationService");

async function createRecommendation(request, response) {
  const { error, profile, recentIdeas } = validateProfile(request.body);
  if (error) {
    return response.status(400).json({ error });
  }

  try {
    const recommendation = await recommendProject(profile, recentIdeas);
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
