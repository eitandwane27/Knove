const express = require("express");
const { authenticate, signOut } = require("../controllers/accountController");
const { saveProject, listProjects, updateProjectStatus } = require("../controllers/projectController");
const { findAccount, sessionKey } = require("../services/accountService");

function requireJson(request, response, next) {
  if (!request.is("application/json")) {
    return response.status(415).json({ error: "Send the request as JSON." });
  }
  return next();
}

function createAccountRoutes(getDatabase) {
  const router = express.Router();
  const json = [requireJson, express.json({ limit: "8kb" })];

  async function loadDatabase(_request, response, next) {
    response.set("Cache-Control", "no-store");
    response.locals.db = await getDatabase(response);
    next();
  }

  async function requireAccount(request, response, next) {
    response.set("Cache-Control", "no-store");
    const key = sessionKey(request);
    if (key) {
      response.locals.db = await getDatabase(response);
      response.locals.account = await findAccount(response.locals.db, key);
      if (response.locals.account) return next();
    }
    return response.status(401).json({ error: "Sign in to access saved projects." });
  }

  router.post("/auth/signup", json, loadDatabase, authenticate(true));
  router.post("/auth/login", json, loadDatabase, authenticate(false));
  router.post("/auth/logout", json, loadDatabase, signOut);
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
