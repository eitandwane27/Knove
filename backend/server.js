const path = require("node:path");
const { loadEnvFile } = require("node:process");
const express = require("express");
const { getDatabase } = require("./config/database");
const { createAccountRoutes } = require("./routes/accountRoutes");
const recommendationRoutes = require("./routes/recommendationRoutes");

function createApp({ database = getDatabase } = {}) {
  require("./models/beginnerCatalog").enableBeginnerPilot();
  const app = express();
  app.locals.database = database;
  app.get("/api/health", (_request, response) => {
    response.json({ status: "ok" });
  });

  app.use("/api", recommendationRoutes);
  app.use("/api", createAccountRoutes(database));
  return app;
}

if (require.main === module) {
  try {
    loadEnvFile(path.join(__dirname, ".env"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  const port = Number(process.env.PORT || 3001);
  // On Windows a wildcard listener can coexist with a stale server at Vite's IPv4 target.
  const host = process.env.NODE_ENV === "production" ? undefined : "127.0.0.1";

  createApp().listen(port, host, (error) => {
    if (error) throw error;
    console.log(host ? `Knove API listening on http://${host}:${port}` : `Knove API listening on port ${port}`);
  });
}

module.exports = { createApp };
