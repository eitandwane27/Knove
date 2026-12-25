import test from "node:test";
import assert from "node:assert/strict";
import { answersMatch, historyFor, rememberResult, restoreSession } from "../src/quizSession.js";
import { CHECKLIST, IDEA, PREFERENCES, resolveScreen, skillRoute, TIME } from "../src/routes.js";

import { assessmentSteps, capabilityFor, chooseCapability, firstMissingStep } from "../src/quizOptions.js";

const profile = { assessmentVersion: 2, level: "beginner", interest: "fitness", framework: "vue",
  timeBudget: "weekend", skills: { buildWebPage: "new", addInteractivity: "new", updateData: "new" } };
const result = (conceptId, directionId, title) => ({ conceptId, directionId,
  brief: { title, firstVersion: "HTML and CSS — Layout" } });
const empty = { recentIdeas: [], seen: [], usedFormats: [] };
const reload = s => restoreSession(JSON.parse(JSON.stringify(s)), true);

test("migrate old tabs without sending previous briefs or losing the save state", () => {
  for (const level of ["beginner", "advanced", "intermediate", undefined]) {
    const old = level ? { ...profile, interest: "sports", level }
      : { interest: "sports", framework: "vue", timeBudget: "weekend" };
    const recommendation = result("league", "conflict", "Old");
    const s = reload(reload({ profile: old, recommendation, recommendationSaved: !!level,
      quizRoute: PREFERENCES, recentIdeas: ["Old"], seen: [recommendation], usedFormats: [recommendation] }));
    assert.deepEqual(s.recommendation, recommendation);
    assert.deepEqual(s.recommendationProfile, old);
    assert.equal(s.recommendationSaved, !!level);
    assert.equal(s.profile.interest, "sports");
    assert.equal(reload({ profile: { ...old, interest: "retired-interest" } }).profile.interest, "");
    assert.equal(s.profile.framework, "vue");
    assert.equal(s.profile.timeBudget, "weekend");
    assert.deepEqual(historyFor(s), empty);
    assert.equal(resolveScreen(IDEA, s).route, IDEA);
    assert.equal(resolveScreen(PREFERENCES, s).route, level === "beginner" ? PREFERENCES : CHECKLIST);
    assert.equal(resolveScreen("/profile/projects/123", s).projectId, "123");
  }
});

test("only deliveries update history, including fallback, across topics and budgets", () => {
  const before = reload({ profile });
  const snapshot = structuredClone(before);
  const deliver = (s, rec) => rememberResult(s, rec, historyFor(s).recentIdeas);
  let s = deliver(before, result("gym", "guided", "Gym"));
  assert.deepEqual(before, snapshot);
  assert.deepEqual(s.usedFormats, []);
  assert.deepEqual(s.seen, [{ conceptId: "gym", directionId: "guided" }]);
  s = reload({ ...s, profile: { ...profile, interest: "personal-finance" } });
  assert.deepEqual(historyFor(s).recentIdeas, []);
  s = deliver(s, result("budget", "guided", "Payday"));
  s = reload({ ...s, profile: { ...profile, timeBudget: "few-weeks" } });
  assert.deepEqual(historyFor(s).recentIdeas, ["Gym\nHTML and CSS — Layout"]);
  for (const title of ["Two", "Three", "Two", "Four"]) s = deliver(s, result("schedule", "guided", title));
  assert.deepEqual(historyFor(reload(s)).recentIdeas, ["Four", "Two", "Three", "Gym"].map(t => t + "\nHTML and CSS — Layout"));
});

test("12 distinct original slots survive a full pilot history and reload until restart", () => {
  let s = reload({ profile });
  for (const interest of ["fitness", "personal-finance"]) {
    s = { ...s, profile: { ...profile, interest } };
    for (const kind of ["interactive", "visual"]) for (let i = 1; i <= 3; i++) {
      s = rememberResult(s, result("inspired-" + interest, kind + "-" + i, "Original"), []);
    }
  }
  for (let i = 0; i < 233; i++) s = rememberResult(s, result("budget", "guided", "Budget"), []);
  assert.equal(s.seen.length, 13); // repeated deliveries share an identity
  assert.equal(reload(s).usedFormats.length, 12);
  assert.deepEqual(historyFor(restoreSession(null, true)), empty);
});

test("every curated identity survives a reload across both interests and all rows", async () => {
  const { readFile } = await import("node:fs/promises");
  let session = reload({ profile });
  for (const file of ["approvedBeginner", "beginnerExpansion"]) {
    const catalog = JSON.parse(await readFile(new URL("../../backend/test-support/" + file + ".json", import.meta.url)));
    for (const { interest, row, id, title } of catalog) {
      session = rememberResult(session, result("beginner-" + interest + "-" + id, row, title), []);
    }
  }
  assert.equal(session.seen.length, 200);
  assert.deepEqual(reload(session).seen, session.seen);
});

test("ignore malformed pairs, foreign slots and unversioned history", () => {
  const bad = [null, result("gym","click"), result("inspired-sports","visual-1"),
    result("inspired-fitness","challenge"), result("inspired-fitness","visual-4")];
  const input = { profile, recentByInterest: { fitness: ["stale"] }, seen: bad, usedFormats: bad };
  assert.deepEqual(historyFor(reload(input)), empty);
  assert.deepEqual(historyFor(reload({ ...input, pilotVersion: 1, recentByInterest: { fitness: [false] } })), empty);
});

test("pilot remembers the situation and sample across a reload", () => {
  const rec = result("creative-fitness","heat","Heat");
  Object.assign(rec.brief,{realLifeExample:"A swimmer finds their lane.",demoTarget:"Lane 4",portfolioProof:"Build a race poster."});
  const session = rememberResult(reload({profile}),rec,[]);
  assert.deepEqual(historyFor(reload(session)).recentIdeas,["Heat\nHTML and CSS — Layout\nA swimmer finds their lane.\nLane 4\nBuild a race poster."]);
});

test("reviewed, personalized and original results survive reload with delivered identity", () => {
  let session = reload({ profile });
  for (const [conceptId, directionId, deliveredMode] of [
    ["beginner-fitness-01", "guided", "personalized"],
    ["beginner-personal-finance-39", "update", "curated"],
    ["creative-fitness-click", "wall-finder", "original"],
  ]) {
    const recommendation = { ...result(conceptId, directionId, conceptId), deliveredMode };
    session.profile.interest = conceptId.includes("personal-finance") ? "personal-finance" : "fitness";
    session = reload(rememberResult(session, recommendation, []));
    assert.deepEqual(session.recommendation, recommendation);
    assert.deepEqual(historyFor(session).seen[0], { conceptId, directionId });
  }
  assert.equal(session.seen.length, 3);
});

test("pilot routes require a level and one confirmed capability", () => {
  const empty = restoreSession(null, true);
  const pending = reload({ profile: { ...profile, skills: {} } });
  const complete = reload({ profile: chooseCapability(profile, "page") });
  assert.equal(assessmentSteps(true), 2);
  assert.equal(assessmentSteps(false), 4);
  for (const path of [PREFERENCES, TIME, skillRoute(2), skillRoute(3), "/quiz/guided/interests"]) {
    assert.equal(resolveScreen(path, empty, true).route, CHECKLIST);
    assert.equal(resolveScreen(path, pending, true).route, skillRoute(1));
    assert.equal(resolveScreen(path, complete, true).route, PREFERENCES);
  }
  assert.equal(resolveScreen(skillRoute(1), complete, true).skillIndex, 1);
  assert.equal(resolveScreen("", { ...complete, quizRoute: TIME }, true).route, PREFERENCES);
});

test("old mixed answers keep the idea until reconfirmation", () => {
  const pair = { conceptId: "gym", directionId: "guided" };
  const recommendation = result("gym", "guided", "Gym");
  const partial = { buildWebPage: "independent", addInteractivity: "with-help" };
  for (const skills of [partial, { ...partial, updateData: "independent" }]) {
    const old = { ...profile, skills };
    const s = reload(reload({ profile: old, pilotVersion: 1, recommendation, savedBy: "owner",
      recommendationSaved: true, seen: [pair], recentByInterest: { fitness: ["Gym"] } }));
    assert.equal(firstMissingStep(s.profile, true), 1);
    assert.equal(resolveScreen(IDEA, s, true).route, IDEA);
    assert.deepEqual(s.recommendation, recommendation);
    assert.deepEqual(s.recommendationProfile, old);
    assert.equal(s.savedBy, "owner");
    assert.ok(s.recommendationSaved);
    assert.equal(s.profile.interest, "fitness");
    assert.deepEqual(historyFor(s), { ...empty, seen: [pair], recentIdeas: ["Gym"] });
  }
  for (const row of ["guided", "page", "click", "update"]) {
    const s = reload({ profile: chooseCapability(profile, row) });
    assert.equal(capabilityFor(s.profile.skills), row);
    assert.equal(firstMissingStep(s.profile, true), -1);
  }
});

test("hidden time does not change prior idea identity", () => {
  const previous = { ...profile, timeBudget: "few-weeks" };
  const s = reload({ profile: previous, recommendation: result("gym", "guided", "Gym") });
  assert.equal(s.profile.timeBudget, "weekend");
  assert.equal(s.recommendationProfile.timeBudget, "few-weeks");
  assert.ok(answersMatch(s.profile, previous, true));
  assert.ok(!answersMatch(s.profile, previous, false));
  assert.ok(!answersMatch(chooseCapability(s.profile, "page"), previous, true));
  assert.ok(!answersMatch({ ...s.profile, interest: "gaming" }, previous, true));
});
