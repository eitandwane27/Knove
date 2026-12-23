import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { build, createServer } from "vite";
import { PILOT_INTERESTS } from "../src/quizOptions.js";

const render = (component, props) => renderToStaticMarkup(createElement(component, props));
const profile = { level: "beginner", skills: {}, interest: "fitness" };
const ids = ["gym","bills","schedule","subscriptions","sets","split","barbell","allowance","budget"];

test("the production bundle enables the beginner pilot", async () => {
  const { output } = await build({
    configFile: false, mode: "production", logLevel: "silent",
    build: { write: false, ssr: fileURLToPath(new URL("../src/pilot.js", import.meta.url)) },
  });
  const bundle = await import("data:text/javascript," + encodeURIComponent(output[0].code));
  assert.equal(bundle.pilotEnabled, true);
});

for (const mode of ["development", "production", "legacy"]) test(mode + " quiz and previews", async t => {
  const server = await createServer({
    mode, root: fileURLToPath(new URL("../", import.meta.url)),
    server: { middlewareMode: true, hmr: false, watch: null }, appType: "custom",
  });
  t.after(() => server.close());
  const load = async name => (await server.ssrLoadModule("/src/components/" + name + ".jsx")).default;
  const Quiz = await load("QuizForm");
  const level = render(Quiz, { profile, skillIndex: 0 });
  const interactive = { ...profile, skills: { buildWebPage: "independent", addInteractivity: "independent" } };
  assert.doesNotMatch(render(Quiz, { profile: interactive }), /Preferred framework|name="framework"/);
  for (const level of ["intermediate", "advanced"]) {
    assert.match(render(Quiz, { profile: { ...profile, level } }), /name="framework"/);
  }
  const prefs = render(Quiz, { profile, ideaHref: "#/quiz/idea", previousIdea: true, remindToSave: mode !== "legacy" });
  assert.match(prefs, /Step 5 of 5.*name="interest".*How much time.*One weekend.*A few weeks.*A month or more/);
  assert.ok(prefs.includes('href="#/quiz/checklist/4"'));
  const interests = prefs.match(/<input[^>]*name="interest"[^>]*>/g);
  assert.deepEqual(interests.map(input => input.includes("disabled")), [false, false, true]);
  assert.match(interests[2], /value="music"/);
  assert.match(prefs, /type="submit"[^>]* disabled/);
  const complete = render(Quiz, { profile: { ...profile, timeBudget: "weekend" } });
  assert.doesNotMatch(complete, /type="submit"[^>]* disabled/);
  const large = render(Quiz, { profile, interests: { ...PILOT_INTERESTS, art:"Art", cars:"Cars", gaming:"Gaming", music:"Music", coding:"Coding" } });
  assert.match(large, /Search interests.*All categories.*Creative.*Fitness/);
  assert.equal(large.match(/name="interest"/g).length, 7);
  if (mode === "legacy") {
    assert.match(prefs, /Basketball.*Gaming/);
    assert.doesNotMatch(level + prefs, /Unavailable in this pilot|Save your previous idea/);
    return;
  }
  assert.deepEqual(Object.keys(PILOT_INTERESTS), ["fitness", "personal-finance"]);
  const inputs = level.match(/<input[^>]+>/g);
  assert.equal(inputs.length, 3);
  assert.deepEqual(inputs.map(i => i.includes("disabled")), [false, true, true]);
  assert.equal(level.match(/Unavailable in this pilot/g)?.length, 2);
  assert.match(render(Quiz, { profile, skillIndex: 3 }), /Mark a set complete and change the count from 1 of 4 to 2 of 4\./);
  assert.match(prefs, /Fitness.*Personal Finance/);
  assert.doesNotMatch(prefs, /Basketball|Gaming|<select/);
  assert.match(prefs, /HTML and CSS project.*previous idea<\/a>.*Save it first.*Get a new idea/);
  assert.doesNotMatch(prefs, /View previous idea/);
  assert.doesNotMatch(complete, /Save it first/);
  const { projectIds } = await server.ssrLoadModule("/src/components/ProjectCards.jsx");
  assert.deepEqual(projectIds, ids);
  const grid = render(await load("ProjectOrbit"));
  assert.deepEqual([...grid.matchAll(/data-preview="([^"]+)"/g)].map(m => m[1]), ids);
  assert.match(grid, /data-playing="false"/);
  assert.doesNotMatch(grid, /Basketball|Owls|PC or Pass|Quest|<button|<a\b|tabindex="0"/i);
  for (const value of ["₱150","May 10","3×8","₱2,988","2 of 4","₱370","30 kg","₱250","₱30,000"])
    assert.ok(grid.includes(value), value);

  const Brief = await load("ProjectBrief");
  const Save = await load("SaveProject");
  const recommendation = { brief: { title: "Gym Day Pass", realLifeExample: "Check the gym’s day rate and opening hours.",
    firstTask: 'Add a heading that says "Gym Day Pass".', firstVersion: "HTML and CSS — Highlight the price." } };
  const children = createElement(Save, { recommendation, onAnother() {}, remindToSave: true, generationError: "Try again." });
  const gym = render(Brief, { recommendation, profile, children });
  assert.match(gym, /brief\/idea\.png.*Fitness.*Gym Day Pass.*Check the gym’s day rate and opening hours\..*<\/header>.*What it looks like.*Highlight the price.*Your first step.*&lt;h1&gt;Gym Day Pass/);
  assert.match(gym, /brief\/action\.png.*brief\/start\.png/);
  assert.doesNotMatch(gym, /assets\/interests/);
  assert.match(gym, /Save your previous idea.*Find another idea.*Try again/);
  assert.match(render(Brief, { recommendation, profile: {interest:"sports"} }), /Basketball/);
  const saved = render(Brief, { recommendation: { brief: { title: "Counter", firstVersion: "React — Count reps." } }, saved: true });
  assert.match(saved, /Saved project.*Counter.*Count reps\./);
  assert.doesNotMatch(saved, /interests\/|How it works/);
  assert.doesNotMatch(saved, /brief-level/);
  for (const [index, row] of ["guided", "page", "click", "update"].entries()) {
    const focus = ["small page", "responsive page", "preset result", "update a value"][index];
    const tools = index < 2 ? "HTML and CSS" : "React";
    for (const deliveredMode of ["curated", "personalized", ...(index ? ["original"] : [])]) {
      const original = deliveredMode === "original";
      const html = render(Brief, { saved: original, recommendation: {
        deliveredMode, conceptId: original ? "creative-personal-finance-" + row : "beginner-fitness-" + row + "-01",
        directionId: original ? "my-project" : row,
        brief: { title: "My project", firstVersion: tools + " — Sample" },
      } });
      assert.ok(html.includes('<details class="brief-level"><summary><span>Level ' + (index + 1)));
      assert.ok(html.includes(focus) && html.indexOf(focus) < html.indexOf("What to show"));
      assert.ok(html.includes(index < 2 ? "HTML and CSS only" : "JavaScript"));
      if (index >= 2) assert.match(html, /Use React for this project/);
    }
  }
  const brief = { title: "Daily Allowance Calculator", realLifeExample: "Show how much to spend until payday.",
    firstVersion: "JavaScript — Enter the money left after bills and days remaining.",
    firstTask: "Add a money field.", demoTarget: "With ₱3,500 and 14 days, expect ₱250 per day." };
  assert.match(render(Brief, { recommendation: { brief }, profile: { interest: "personal-finance" } }),
    /Personal Finance.*Show how much to spend until payday.*How it works.*Enter the money.*Your first step.*How to test it.*₱250/);
});
