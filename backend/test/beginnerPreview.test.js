const test = require("node:test");
const assert = require("node:assert/strict");
const { fixture, reviewedCopy, mockAttempts } = require("../test-support/beginner");
const { entries, entryKey } = require("../models/beginnerCatalog");
const { coverage, targets, runSequence, preview } = require("../scripts/previewBeginner");
const { withCallLimit, track } = require("../scripts/previewCalls");

test("reviewed sequences require coverage and skip all held targets", async t => {
  const statuses = entries.map(e => e.status);
  t.after(() => entries.forEach((e, i) => { e.status = statuses[i]; }));
  const output = [];
  const run = () => preview(["--reviewed-sequences"], r => output.push(r));
  for (const e of entries) e.status = "preview";
  await assert.rejects(run(), /coverage/i);
  for (const e of entries) if (!e.directionId.endsWith("-3")) e.status = "reviewed";
  output.length = 0;
  await run();
  const keys = new Set(targets(entries).map(entryKey));
  assert.equal(output.length, 25);
  assert.equal(output[0].coverage.ready, true);
  assert.ok(output.slice(1).every(r => r.stage === "sequence" && keys.has(r.attemptedKey)));
  await assert.rejects(preview(["--reviewed-sequences", "--only=x"]), /cannot combine/i);
});

test("coverage counts reviewed variants independently", () => {
  const all = reviewedCopy();
  assert.equal(targets(all).length, 40);
  const minimum = all.filter(e => !e.original || !e.directionId.endsWith("-3"));
  assert.equal(coverage(minimum).ready, true);
  assert.equal(coverage(minimum.slice(1)).ready, false);
  const short = minimum.filter(e => !(e.original && e.row === "page" && e.directionId === "visual-2"));
  assert.equal(coverage([...short, ...short]).ready, false);
});

test("offline preview lists separate coverage, targets and sequences without touching fetch or source", async t => {
  const original = structuredClone(entries);
  const send = t.mock.method(global, "fetch", () => { throw Error("unexpected network"); });
  const output = [];
  await preview([], row => output.push(row));
  assert.deepEqual(output[0].coverage, coverage(original));
  assert.equal(new Set(output.filter(r => r.stage === "target").map(r => r.attemptedKey)).size, 40);
  assert.equal(output.filter(r => r.stage === "sequence").length, 24);
  assert.equal(send.mock.callCount(), 0);
  assert.deepEqual(entries, original);
  await assert.rejects(preview(["--live"]), /limit/);
});

test("a delivered fallback leaves the requested slot available and updates recent text newest first", async () => {
  const history = [];
  const rows = await runSequence(fixture("fitness", "update"), reviewedCopy(), async (_, recent, pick) => {
    history.push(recent.slice());
    const entry = pick.fallback ?? pick.entry;
    return { ...entry, brief: { title: entry.title ?? "Original", firstVersion: "Layout" } };
  });
  assert.notEqual(rows[1].attemptedKey, rows[1].deliveredKey);
  assert.match(rows[2].attemptedKey, /inspired-fitness/);
  assert.deepEqual(history[2], [rows[1], rows[0]].map(r => r.brief.title + "\nLayout"));
});

test("failed requests do not consume the only approved click or add recent text", async () => {
  const rows = await runSequence(fixture("fitness", "click"), reviewedCopy(), async (_, recent, pick) => {
    if (!recent.length) throw Error("failed");
    return pick.entry;
  });
  assert.equal(rows.length, 3);
  assert.ok(rows.every(r => r.error === "failed" && !r.deliveredKey && r.attemptedKey === rows[0].attemptedKey));
});

test("only targets one original with references, retries the same entry and captures rejection", async t => {
  const calls = mockAttempts(t, ["wrong-id", "wrong-id"]);
  const key = entryKey(entries.find(e => e.original && e.row === "page"));
  const output = [];
  await preview(["--live", "--limit=4", "--only=" + key], row => output.push(row));
  assert.equal(calls.length, 3);
  assert.ok(calls.every(call => call.data.references?.length && call.conceptId === "inspired-fitness"));
  assert.equal(output.length, 2);
  assert.equal(output[1].deliveredKey, key);
  assert.match(output[1].attempts[1].retry, /directionId/);
});

test("call budget blocks excess sends and restores transport even on error", async t => {
  const send = t.mock.method(global, "fetch", async () => Response.json({ usage: { total_tokens: 21 } }));
  for (const n of [0, 1.5, 101]) await assert.rejects(withCallLimit(n, async () => {}), /limit/);
  const attempts = [];
  const body = JSON.stringify({ messages: [{ content: "Previous attempt failed validation: scope" }] });
  await assert.rejects(withCallLimit(1, () => track(attempts, async () => {
    await fetch("stub", { body });
    await fetch("stub", { body });
  })), /cap/);
  assert.equal(send.mock.callCount(), 1);
  assert.equal(global.fetch, send);
  assert.equal(attempts[0].usage.total_tokens, 21);
  assert.equal(attempts[0].retry, "scope");
  assert.ok(attempts[0].ms >= 0);
});

test("rejects malformed targeting options before starting the matrix", async () => {
  await assert.rejects(preview(["--onyl=wrong"], () => {}), /option/i);
  await assert.rejects(preview(["--only=wrong"], () => {}), /entry key/);
});
