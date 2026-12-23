const express = require("express");
const { getAccount } = require("../services/clerk");
const { saveProject, listProjects, updateProjectStatus } = require("../controllers/projectController");

function requireJson(request, response, next) {
  if (!request.is("application/json")) {
    return response.status(415).json({ error: "Send the request as JSON." });
  }
  return next();
}

function createAccountRoutes(getDatabase) {
  const router = express.Router();
  const json = [requireJson, express.json({ limit: "8kb" })];

  async function requireAccount(request, response, next) {
    response.set("Cache-Control", "no-store");
    const account = await getAccount(request);
    if (!account) return response.status(401).json({ error: "Sign in to access saved projects." });
    response.locals.account = account;
    response.locals.db = await getDatabase(response);
    next();
  }

  router.post("/projects", json, requireAccount, saveProject);
  router.get("/projects", requireAccount, listProjects);
  router.patch("/projects/:id", json, requireAccount, updateProjectStatus);

  router.use((error, _request, response, next) => {
    if (response.headersSent) return next(error);
    if (error.status === 503) return response.status(503).json({ error: error.message });
    if (error.status === 413) return response.status(413).json({ error: "The request is too large." });
    if (error.status >= 400 && error.status < 500) {
      return response.status(error.status).json({ error: "Send a valid JSON request." });
    }
    console.error("Account or projects request failed:", error.name);
    return response.status(500).json({ error: "Something went wrong. Try again." });
  });

  return router;
}

module.exports = { createAccountRoutes };
