const { createHash, randomBytes, scrypt, timingSafeEqual } = require("node:crypto");
const { promisify } = require("node:util");

const deriveKey = promisify(scrypt);
const KEY_BYTES = 64;
const SCRYPT_OPTIONS = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const SESSION_MS = 7 * 24 * 60 * 60 * 1000;
const ATTEMPT_WINDOW_MS = 15 * 60 * 1000;
const COOKIE_NAME = "knove_session";

function digest(value) {
  return createHash("sha256").update(value).digest("hex");
}

async function hashPassword(password) {
  const salt = randomBytes(16);
  const hash = await deriveKey(password, salt, KEY_BYTES, SCRYPT_OPTIONS);
  return salt.toString("hex") + "." + hash.toString("hex");
}

async function checkPassword(password, storedHash) {
  const [salt, hash] = storedHash?.split(".") ?? ["00".repeat(16), "00".repeat(KEY_BYTES)];
  const actual = await deriveKey(password, Buffer.from(salt, "hex"), KEY_BYTES, SCRYPT_OPTIONS);
  return timingSafeEqual(actual, Buffer.from(hash, "hex")) && Boolean(storedHash);
}

async function countAttempt(db, scope, identifier) {
  const bucket = Math.floor(Date.now() / ATTEMPT_WINDOW_MS);
  const expiresAt = new Date((bucket + 1) * ATTEMPT_WINDOW_MS);
  const { attempts } = await db.collection("authAttempts").findOneAndUpdate(
    { _id: scope + ":" + digest(identifier) + ":" + bucket },
    { $inc: { attempts: 1 }, $setOnInsert: { expiresAt } },
    { upsert: true, returnDocument: "after" },
  );
  return attempts;
}

function cookieOptions() {
  return { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/api" };
}

function sessionKey(request) {
  const token = request.headers.cookie?.match(/(?:^|;\s*)knove_session=([0-9a-f]{64})(?:;|$)/)?.[1];
  return token ? digest(token) : null;
}

async function startSession(db, ownerId, response) {
  const token = randomBytes(32).toString("hex");
  await db.collection("sessions").insertOne({
    _id: digest(token),
    ownerId,
    expiresAt: new Date(Date.now() + SESSION_MS),
  });
  response.cookie(COOKIE_NAME, token, { ...cookieOptions(), maxAge: SESSION_MS });
}

async function endSession(db, request, response) {
  const key = sessionKey(request);
  if (key) await db.collection("sessions").deleteOne({ _id: key });
  response.clearCookie(COOKIE_NAME, cookieOptions());
}

async function findAccount(db, key) {
  const session = await db.collection("sessions").findOne({ _id: key, expiresAt: { $gt: new Date() } });
  return session && db.collection("users").findOne({ _id: session.ownerId }, { projection: { username: 1 } });
}

module.exports = { hashPassword, checkPassword, countAttempt, sessionKey, startSession, endSession, findAccount, digest };
