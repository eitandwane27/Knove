const express = require("express");
const { createRecommendation } = require("../controllers/recommendationController");

const { PILOT_TOPICS } = require("../models/recommendationProfile");
const router = express.Router();

// Allow 200 curated identities, original ideas and recent brief excerpts.
router.post("/recommend", express.json({ limit: "32kb" }), (request, response) => {
  const { level, interest } = request.body ?? {};
  if (level !== "beginner" || typeof interest !== "string" || !Object.hasOwn(PILOT_TOPICS, interest)) {
    return response.status(400).json({ error: "Choose Beginner and either Fitness or Personal Finance." });
  }
  return createRecommendation(request, response);
});

router.use((error, _request, response, next) => {
  if (error.status >= 400 && error.status < 500) {
    const message = error.status === 413 ? "The request is too large." : "Send a valid JSON profile.";
    return response.status(error.status).json({ error: message });
  }
  return next(error);
});

module.exports = router;
