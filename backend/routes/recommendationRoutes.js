const express = require("express");
const { createRecommendation } = require("../controllers/recommendationController");

const router = express.Router();

router.post("/recommend", express.json({ limit: "8kb" }), createRecommendation);

router.use((error, _request, response, next) => {
  if (error.status >= 400 && error.status < 500) {
    const message = error.status === 413 ? "The request is too large." : "Send a valid JSON profile.";
    return response.status(error.status).json({ error: message });
  }
  return next(error);
});

module.exports = router;
