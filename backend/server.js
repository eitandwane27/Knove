const path = require("node:path");
const { loadEnvFile } = require("node:process");
const express = require("express");
const { getDatabase } = require("./config/database");
const { createAccountRoutes } = require("./routes/accountRoutes");
const recommendationRoutes = require("./routes/recommendationRoutes");

function createApp() {
  const app = express();
  app.get("/api/health", (_request, response) => {
    response.json({ status: "ok" });
  });

  app.use("/api", recommendationRoutes);
  app.use("/api", createAccountRoutes(getDatabase));
  return app;
}

if (require.main === module) {
  try {
    loadEnvFile(path.join(__dirname, ".env"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  const port = Number(process.env.PORT || 3001);
  createApp().listen(port, (error) => {
    if (error) throw error;
    console.log(`Knove API listening on port ${port}`);
  });
}

module.exports = { createApp };
