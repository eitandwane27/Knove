import assert from "node:assert/strict";
import { historyFor, rememberResult, restoreSession } from "../src/quizSession.js";
import test from "node:test";
import { enableBeginnerPilot } from "../../backend/models/beginnerCatalog.js";
import { validateProfile } from "../../backend/models/recommendationProfile.js";
import { selectPilot } from "../../backend/services/beginnerMatcher.js";
import { capabilityFor, chooseCapability, pageOnly, PILOT_INTERESTS, restoreProfile } from "../src/quizOptions.js";

enableBeginnerPilot();
const N = "new", I = "independent";
const cases = { guided: [N,N,N], page: [I,N,N], click: [I,I,N], update: [I,I,I] };
const beginner = { assessmentVersion: 2, level: "beginner" };

test("each capability selects its reviewed row for every interest", () => {
  assert.equal(Object.keys(PILOT_INTERESTS).length, 10);
  for (const interest of Object.keys(PILOT_INTERESTS)) {
    for (const [row, [buildWebPage, addInteractivity, updateData]] of Object.entries(cases)) {
      const next = chooseCapability(restoreProfile({ ...beginner, interest }, true), row);
      assert.deepEqual(next.skills, { buildWebPage, addInteractivity, updateData });
      assert.equal(capabilityFor(next.skills), row);
      assert.equal(next.timeBudget, "weekend");
      assert.deepEqual(validateProfile(next).profile, next);
      const { pool } = selectPilot(next, [], [], () => 0);
      assert.equal(pool.length, 25);
      assert.equal(new Set(pool.map(p => p.conceptId)).size, 25);
      assert.ok(pool.every(p => p.interest === interest && p.row === row));
      assert.equal(pageOnly(next), ["guided","page"].includes(row));
    }
  }
});

test("changing capability fully replaces earlier ratings", () => {
  const base = restoreProfile(beginner, true);
  const original = structuredClone(base);
  const update = chooseCapability(base, "update");
  assert.deepEqual(chooseCapability(update, "guided").skills,
    { buildWebPage: N, addInteractivity: N, updateData: N });
  assert.deepEqual(base, original);
  assert.equal(update.skills.updateData, I);
  for (const skills of [{}, { buildWebPage: I, addInteractivity: I },
    { ...update.skills, updateData: "unknown" }, { ...update.skills, buildWebPage: N }])
    assert.equal(capabilityFor(skills), "");
  for (const key of ["constructor", "other", null]) assert.equal(chooseCapability(base, key), base);
});

test("a restored Update session exhausts without changing tiers", () => {
  const profile = chooseCapability({ ...beginner, interest: "fitness" }, "update");
  let session = restoreSession({ profile }, true);
  const ids = new Set();
  function draw() {
    const { seen, recentIdeas } = historyFor(session);
    return selectPilot(session.profile, seen, recentIdeas, () => 0);
  }
  for (let i = 0; i < 25; i++) {
    const { entry } = draw();
    assert.equal(entry.row, "update");
    ids.add(entry.conceptId);
    const result = { conceptId: entry.conceptId, directionId: entry.directionId,
      brief: { title: entry.title, firstVersion: "JavaScript — Track a value" } };
    session = rememberResult(session, result, historyFor(session).recentIdeas);
    session = restoreSession(JSON.parse(JSON.stringify(session)), true);
  }
  assert.equal(ids.size, 25);
  assert.equal(draw().reason, "EXHAUSTED");
  session.profile = chooseCapability(session.profile, "click");
  assert.equal(draw().entry.row, "click");
});
