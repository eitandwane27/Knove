const test = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const { generateKeyPair, exportJWK, SignJWT } = require("jose");
const { createApp } = require("../server");

test("project reads and updates belong to the verified session, even with a known project ID", async t => {
  const issuer = "https://knove.example";
  const origin = "http://localhost:5173";
  process.env.CLERK_ISSUER = issuer;
  process.env.CLERK_AUTHORIZED_PARTIES = origin;
  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const key = await exportJWK(publicKey);
  const request = globalThis.fetch;
  t.mock.method(globalThis, "fetch", async url => {
    assert.equal(String(url), issuer + "/.well-known/jwks.json");
    return Response.json({ keys: [{ ...key, kid: "test" }] });
  });
  const project = { _id: "known", status: "ongoing" };
  const belongs = query => query.ownerId === issuer + "/user_A";
  const collection = {
    find: query => ({ sort: () => ({ toArray: () => belongs(query) ? [project] : [] }) }),
    findOneAndUpdate: query => belongs(query) && query._id === project._id ? project : null,
  };
  const names = new Map();
  const profiles = {
    findOne: ({ _id }) => names.get(_id),
    updateOne: ({ _id }, update, options) => {
      assert.ok(options.upsert);
      names.set(_id, update.$set);
    },
  };
  let connections = 0;
  const server = createApp({ database: async () => {
    connections++;
    return { collection: name => name === "profiles" ? profiles : collection };
  } }).listen(0, "127.0.0.1");
  t.after(() => server.close());
  await once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port + "/api/projects";
  const call = async (user, edit = false, profile = false, displayName) => {
    const token = await new SignJWT({ azp: origin, sid: "sess_123" }).setProtectedHeader({ alg: "RS256", kid: "test" })
      .setIssuer(issuer).setSubject(user).setIssuedAt().setNotBefore(0).setExpirationTime("1m").sign(privateKey);
    return request(profile ? url.replace("/projects", "/profile") : url + (edit ? "/known" : ""), {
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      ...(displayName !== undefined && { method: "PUT", body: JSON.stringify({ displayName, _id: "other" }) }),
      ...(edit && { method: "PATCH", body: JSON.stringify({ ownerId: issuer + "/user_A", status: "ongoing" }) }),
    });
  };
  assert.equal((await call("invalid")).status, 401);
  assert.equal(connections, 0);
  const profile = (user, name) => call(user, false, true, name);
  assert.equal((await profile("invalid", "Alex")).status, 401);
  assert.deepEqual(await (await profile("user_A")).json(), { displayName: null });
  for (const bad of ["  ", "x".repeat(41), {}, null]) {
    assert.equal((await profile("user_A", bad)).status, 400);
  }
  assert.equal((await profile("user_A", " Alex ")).status, 200);
  assert.deepEqual(await (await profile("user_A")).json(), { displayName: "Alex" });
  assert.deepEqual(await (await profile("user_B")).json(), { displayName: null });
  await profile("user_B", "Alex");
  await profile("user_A", "June");
  assert.deepEqual(await (await profile("user_A")).json(), { displayName: "June" });
  assert.deepEqual(await (await profile("user_B")).json(), { displayName: "Alex" });
  assert.deepEqual(await (await call("user_A")).json(), { projects: [project] });
  assert.deepEqual(await (await call("user_B")).json(), { projects: [] });
  assert.equal((await call("user_B", true)).status, 404);
  assert.equal((await call("user_A", true)).status, 200);
});
