const assert = require("node:assert/strict");
const test = require("node:test");
const { generateKeyPair, SignJWT } = require("jose");
const { getAccount, createVerifier } = require("../services/clerk");

const config = { CLERK_ISSUER: "https://knove.example", CLERK_AUTHORIZED_PARTIES: "http://localhost:5173" };

test("only Clerk sessions from our instance and frontend can access projects", async () => {
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const verify = createVerifier(config, publicKey);
  const now = Math.floor(Date.now() / 1000);
  const sign = (values, key = privateKey) => new SignJWT({
    iss: config.CLERK_ISSUER, azp: config.CLERK_AUTHORIZED_PARTIES, sub: "user_123",
    sid: "sess_123", exp: now + 60, iat: now, nbf: now - 5, ...values,
  }).setProtectedHeader({ alg: "RS256" }).sign(key);
  assert.deepEqual(await verify(await sign({})), { _id: "https://knove.example/user_123" });
  for (const claims of [
    { iss: "https://other.example" }, { azp: "https://other.example" }, { azp: undefined },
    { sts: "pending" }, { exp: now - 1 }, { nbf: now + 120 }, { sid: undefined }, { sub: "other" },
  ]) assert.equal(await verify(await sign(claims)), null);
  const other = await generateKeyPair("RS256");
  assert.equal(await verify(await sign({}, other.privateKey)), null);
  assert.equal(await verify("invalid"), null);
});

test("no legacy cookie fallback or implicit trust without configuration", async () => {
  assert.equal(await getAccount({ get: name => name === "Cookie" ? "knove_session=" + "a".repeat(64) : undefined }), null);
  assert.throws(() => createVerifier({}), { status: 503 });
  assert.throws(() => createVerifier({ CLERK_ISSUER: config.CLERK_ISSUER }), { status: 503 });
});
