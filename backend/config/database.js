const { MongoClient } = require("mongodb");

let connection;
let indexesReady = false;

async function connect(uri) {
  const client = new MongoClient(uri, { serverSelectionTimeoutMS: 5_000 });
  try {
    await client.connect();
    const db = client.db("knove");
    if (indexesReady) return db;
    await Promise.all([
      db.collection("users").createIndex({ usernameKey: 1 }, { unique: true }),
      db.collection("sessions").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      db.collection("authAttempts").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      db.collection("projects").createIndex({ ownerId: 1, savedAt: -1 }),
    ]);
    indexesReady = true;
    return db;
  } catch (error) {
    await client.close();
    throw error;
  }
}

async function openDatabase() {
  const uri = process.env.MONGODB_URI?.trim();
  if (!uri) {
    throw Object.assign(new Error("Project storage is not configured. Set MONGODB_URI in the backend."), { status: 503 });
  }

  return connect(uri).catch(() => {
    throw Object.assign(new Error("Project storage is temporarily unavailable. Try again."), { status: 503 });
  });
}

function getDatabase() {
  return connection ??= openDatabase().catch(error => {
    connection = undefined;
    throw error;
  });
}

module.exports = { getDatabase, openDatabase };
