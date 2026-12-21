const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const net = require("node:net");
const test = require("node:test");

test("local API refuses to start when another server owns Vite's IPv4 target", async t => {
  const stale = net.createServer().listen(0, "127.0.0.1");
  t.after(() => stale.close());
  await once(stale, "listening");

  const api = spawn(process.execPath, [require.resolve("../server")], {
    env: { ...process.env, NODE_ENV: "development", PORT: String(stale.address().port) },
    timeout: 10000,
  });
  let error = "";
  api.stderr.on("data", chunk => { error += chunk; });
  api.stdout.once("data", () => api.kill());
  const [code] = await once(api, "close");
  assert.match(error, /EADDRINUSE/, "API must report the occupied proxy address at startup");
  assert.equal(code, 1);
});
