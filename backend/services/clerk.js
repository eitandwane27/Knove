const { createRemoteJWKSet, jwtVerify, errors } = require("jose");

function unavailable() {
  return Object.assign(new Error("Sign-in verification is unavailable. Try again later."), { status: 503 });
}

function createVerifier({ CLERK_ISSUER, CLERK_AUTHORIZED_PARTIES }, keys) {
  const issuer = CLERK_ISSUER?.trim().replace(/\/$/, "");
  const origins = CLERK_AUTHORIZED_PARTIES?.split(",").map(value => value.trim()).filter(Boolean);
  if (!issuer?.startsWith("https://") || !origins?.length) throw unavailable();
  // Only the configured Clerk instance can supply signing keys.
  const resolveKey = keys ?? createRemoteJWKSet(new URL("/.well-known/jwks.json", issuer));
  return async token => {
    try {
      const { payload } = await jwtVerify(token, resolveKey, {
        algorithms: ["RS256"], issuer, requiredClaims: ["sub", "sid", "azp", "exp", "iat", "nbf"],
      });
      if (!origins.includes(payload.azp) || typeof payload.sub !== "string" || !/^user_[a-zA-Z0-9]+$/.test(payload.sub) ||
          typeof payload.sid !== "string" || !payload.sid.startsWith("sess_") ||
          (payload.sts !== undefined && payload.sts !== "active")) return null;
      return { _id: issuer + "/" + payload.sub };
    } catch (error) {
      if (error instanceof errors.JOSEError && !(error instanceof errors.JWKSTimeout) &&
          error.code !== "ERR_JOSE_GENERIC") return null;
      throw unavailable();
    }
  };
}

let verify;
async function getAccount(request) {
  const token = request.get("Authorization")?.match(/^Bearer ([^\s]+)$/i)?.[1];
  if (!token) return null;
  verify ??= createVerifier(process.env);
  return verify(token);
}

module.exports = { getAccount, createVerifier };
