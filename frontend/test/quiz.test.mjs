import assert from "node:assert/strict";
import test from "node:test";
import * as quiz from "../src/quizOptions.js";
import { resolveScreen, skillRoute, PREFERENCES, TIME, IDEA } from "../src/routes.js";
import { BRANCHES, FORMAT_SLOTS, validateProfile } from "../../backend/models/recommendationProfile.js";

const prefs = { framework: "vue", interest: "sports", timeBudget: "weekend" };
const intermediate = { ...prefs, assessmentVersion: 2, level: "intermediate",
  skills: { manageState: "independent", useApi: "new", buildApi: "with-help" } };

test("four restorable decisions per branch use exactly the API evidence keys", () => {
  assert.equal(quiz.assessmentSteps(false),4);
  for (const [level, keys] of Object.entries(BRANCHES)) {
    const questions = quiz.BRANCHES[level];
    assert.deepEqual(questions.map(q => q.id),keys);
    assert.ok(questions.every(q => q.question && q.example));
    let profile = quiz.restoreProfile(prefs, false);
    for (let i=0;i<4;i++) {
      const route = skillRoute(i);
      assert.equal(resolveScreen(PREFERENCES,{profile}, false).route,route);
      assert.equal(resolveScreen(skillRoute(3),{profile}, false).route,route);
      assert.equal(resolveScreen("",{profile,quizRoute:route}, false).skillIndex,i);
      profile = quiz.answerStep(profile,i,i ? "new" : level);
    }
    assert.equal(resolveScreen(PREFERENCES,{profile}, false).route,PREFERENCES);
    assert.deepEqual(validateProfile(profile).profile,profile);
    assert.equal(quiz.pageOnly(profile),level === "beginner");
  }
});

test("switching level resets answers and guards Forward, preserving preferences", () => {
  assert.deepEqual(quiz.answerStep(intermediate,0,"intermediate"),intermediate);
  const changed = quiz.answerStep(intermediate,0,"beginner");
  assert.deepEqual(changed,{...prefs,assessmentVersion:2,level:"beginner",skills:{}});
  assert.equal(resolveScreen(skillRoute(3),{profile:changed}, false).skillIndex,1);
  assert.equal(resolveScreen("/quiz/guided/interests",{profile:changed}, false).skillIndex,1);
  assert.equal(quiz.pageOnly({...changed,skills:{addInteractivity:"independent"}}),true);
  assert.equal(quiz.restoreProfile({ ...intermediate, interest:"travel" }, false).interest,"");
});

test("upgrade reopens the original brief and preserves preferences without guessing a level", async () => {
  const { restoreSession, answersMatch } = await import("../src/quizSession.js");
  const original = { ...prefs, skills:{buildWebPage:"independent",addInteractivity:"new"},experienceLevel:"expert" };
  const pair = {conceptId:"inspired-sports",directionId:"contrast"};
  const recommendation = {brief:{title:"Old",firstVersion:"HTML and CSS — Layout"}};
  const saved = restoreSession({profile:original,recommendation,recommendationSaved:true,recentIdeas:["Old"],
    seen:[pair,pair,{...pair,directionId:"unknown"}]}, false);
  assert.equal(resolveScreen("",saved, false).route,IDEA);
  assert.equal(resolveScreen("/quiz/guided/idea",saved, false).route,IDEA);
  assert.deepEqual(saved.recommendationProfile,original);
  assert.ok(saved.recommendationSaved);
  assert.deepEqual(saved.recentIdeas,["Old"]);
  assert.deepEqual(saved.usedFormats,[pair]);
  assert.equal(saved.profile.level,"");
  assert.equal(saved.profile.framework,"vue");
  assert.deepEqual(saved.profile.skills,{});
  assert.equal(answersMatch(saved.profile,saved.recommendationProfile),false);
  for(const route of ["/choose-path","/quiz/checklist/7","/quiz/guided/2",PREFERENCES]) {
    assert.equal(resolveScreen(route,saved, false).skillIndex,0);
  }
  assert.equal(resolveScreen("/profile/projects/abc",saved, false).projectId,"abc");
});

test("successful slots outlive the rolling window, level changes and reload until restart", async () => {
  const { restoreSession, rememberResult } = await import("../src/quizSession.js");
  let session = restoreSession({profile:intermediate}, false);
  const brief = {title:"Example",firstVersion:"Try it"};
  for(const interest of ["sports","gaming"]) for(const id of Object.values(FORMAT_SLOTS).flat()) {
    const result = {conceptId:"inspired-"+interest,directionId:id,brief};
    session = rememberResult(rememberResult(session,result,[]),result,[]);
  }
  for(let i=0;i<40;i++) session=rememberResult(session,{conceptId:"league",directionId:String(i),brief},[]);
  const next = restoreSession({...session,profile:quiz.answerStep(intermediate,0,"advanced")}, false);
  assert.equal(next.seen.length,32);
  assert.equal(next.usedFormats.length,12);
  assert.deepEqual(next.recommendationProfile,intermediate);
  assert.deepEqual(restoreSession(undefined, false).usedFormats,[]);
});

test("old time links and restored sessions open the combined step after skills", () => {
  assert.equal(resolveScreen(TIME, {profile: {}}, false).route, skillRoute(0));
  assert.equal(resolveScreen(TIME, {profile: {...intermediate, interest: ""}}, false).route, PREFERENCES);
  assert.equal(resolveScreen("", {profile: intermediate, quizRoute: TIME}, false).route, PREFERENCES);
});
