import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { build, createServer } from "vite";
import { PILOT_INTERESTS } from "../src/quizOptions.js";

const render = (component, props) => renderToStaticMarkup(createElement(component, props));
const page = { assessmentVersion: 2, level: "beginner", timeBudget: "weekend",
  skills: { buildWebPage: "independent", addInteractivity: "new", updateData: "new" } };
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
  const profile = { ...page, interest: mode === "legacy" ? "sports" : "fitness" };
  const level = render(Quiz, { profile, skillIndex: 0 });
  const interactive = { ...profile, skills: { ...page.skills, addInteractivity: "independent" } };
  assert.doesNotMatch(render(Quiz, { profile: interactive }), /Preferred framework|name="framework"/);
  const prefs = render(Quiz, { profile: { ...profile, interest: "" }, ideaHref: "#/quiz/idea",
    previousIdea: true, remindToSave: mode !== "legacy" });
  const interests = prefs.match(/<input[^>]*name="interest"[^>]*>/g);
  assert.equal(interests.length, mode === "legacy" ? 3 : Object.keys(PILOT_INTERESTS).length);
  assert.equal(interests.find(i => i.includes('value="music"')).includes("disabled"), mode === "legacy");
  if (mode !== "legacy") assert.ok(interests.every(i => !i.includes("disabled")));
  assert.match(prefs, /type="submit"[^>]* disabled/);
  const complete = render(Quiz, { profile: { ...profile, timeBudget: "weekend" } });
  assert.doesNotMatch(complete, /type="submit"[^>]* disabled/);
  const large = render(Quiz, { profile, interests: { ...PILOT_INTERESTS, art:"Art", cars:"Cars", gaming:"Gaming", music:"Music", coding:"Coding" } });
  assert.match(large, /Search interests.*interest-tiles.*Fitness/);
  assert.ok(large.match(/name="interest"/g).length >= 7);
  if (mode === "legacy") {
    assert.match(level, /Step 1 of 5/);
    for (const skillIndex of [1, 2, 3])
      assert.match(render(Quiz, { profile, skillIndex }), /Haven’t tried yet.*With help.*On my own/);
    for (const level of ["intermediate", "advanced"])
      assert.match(render(Quiz, { profile: { ...profile, level } }), /name="framework"/);
    assert.match(prefs, /Step 5 of 5.*name="interest".*How much time.*One weekend.*A few weeks.*A month or more/);
    assert.ok(prefs.includes('href="#/quiz/checklist/4"'));
    assert.match(render(await load("ProjectBrief"), { profile, recommendation: {
      brief: { title: "Legacy", firstVersion: "HTML and CSS — Layout" } } }), /One weekend/);
    assert.match(prefs, /Basketball.*Gaming/);
    assert.doesNotMatch(level + prefs, /Unavailable in this pilot|Save your previous idea/);
    return;
  }
  assert.equal(PILOT_INTERESTS.music, "Music");
  assert.equal(PILOT_INTERESTS.education, "Education");
  assert.match(prefs, /value="education"/);
  assert.match(prefs, /\/assets\/interests\/books\.webp/);
  const inputs = level.match(/<input[^>]+>/g);
  assert.equal(inputs.length, 3);
  assert.deepEqual(inputs.map(i => i.includes("disabled")), [false, true, true]);
  assert.equal(level.match(/Unavailable in this pilot/g)?.length, 2);
  assert.match(level, /Step 1 of 3/);
  const capability = render(Quiz, { profile, skillIndex: 1 });
  assert.match(capability, /Step 2 of 3.*most advanced thing.*on your own/);
  assert.deepEqual([...capability.matchAll(/name="capability"[^>]*value="([^"]+)"/g)]
    .map(m => m[1]), ["guided","page","click","update"]);
  assert.doesNotMatch(capability, /assets\/quiz\/(guided|page|click|update)\.webp/);
  assert.match(capability, /Continue to interests.*What if I used AI or guides/);
  assert.match(prefs, /Step 3 of 3.*What are you interested in.*name="interest"/);
  assert.ok(prefs.includes('href="#/quiz/checklist/2"'));
  assert.doesNotMatch(prefs, /How much time|name="timeBudget"|name="framework"/);
  assert.match(complete, /See my project idea/);
  assert.match(prefs, /Fitness.*Personal Finance/);
  assert.equal(PILOT_INTERESTS.career, "Career");
  assert.match(prefs, /value="career"/);
  assert.equal(prefs.includes('aria-label="Search interests"'), interests.length > 12);
  assert.match(prefs, /class="interest-tiles"/);
  assert.doesNotMatch(prefs + large, /Filter by category|All categories/);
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
  assert.doesNotMatch(gym, /One weekend|assets\/interests/);
  assert.match(gym, /Save your previous idea.*Find another idea.*Try again/);
  assert.ok(render(Brief, { recommendation, profile: {interest:"sports"} }).includes(PILOT_INTERESTS.sports));
  assert.match(render(Brief, { recommendation, profile: {interest:"career"} }), /Career/);
  const saved = render(Brief, { recommendation: { brief: { title: "Counter", firstVersion: "React — Count reps." } }, saved: true });
  assert.match(saved, /Saved project.*Counter.*Count reps\./);
  assert.doesNotMatch(saved, /interests\/|How it works/);
  assert.doesNotMatch(saved, /brief-level/);
  for (const [index, row] of ["guided", "page", "click", "update"].entries()) {
    const focus = ["small page", "responsive page", "preset result", "update a value"][index];
    const tools = index < 2 ? "HTML and CSS" : "React";
    for (const deliveredMode of ["curated", "personalized", ...(index ? ["original"] : [])]) {
      const original = deliveredMode === "original";
      const example = ["Night Ferry", "Trail map", "Bowed → Bow / Plucked → Finger", "4 laps × 400 m = 1,600 m"][index];
      const html = render(Brief, { saved: original, recommendation: {
        deliveredMode, conceptId: original ? "creative-personal-finance-" + row : "beginner-fitness-" + row + "-01",
        directionId: original ? "my-project" : row,
        brief: { title: "My project", firstVersion: tools + " — " + example,
          firstTask: ["In index.html, add <h1>Night Ferry</h1>.", "Add a trail name.", "Add two buttons.", "Add fields for laps and meters."][index],
          demoTarget: "Check the project result.", portfolioProof: "Keep the label visible." },
      } });
      assert.ok(html.includes('<details class="brief-level"><summary><span>Level ' + (index + 1)));
      assert.ok(html.includes(focus) && html.indexOf(focus) < html.indexOf("brief-sheet"));
      assert.ok(html.includes(index < 2 ? "HTML and CSS only" : "JavaScript"));
      assert.equal(html.includes("How do I make my first page?"), index === 0);
      if (index < 2) {
        assert.match(html, /What to show.*Start here.*You’re done when.*Design tip/);
        assert.doesNotMatch(html, /How to test it/);
      } else {
        assert.match(html, /Use React for this project/);
        assert.doesNotMatch(html, /What to show|Start here|You’re done when|index\.html/);
        assert.match(html, /How to test it.*Check the project result\..*brief-extras.*Design tip.*Keep the label visible/);
        if (row === "click") {
          assert.match(html, /Choices and results.*Bowed → Bow<\/p><p>Plucked → Finger.*Connect the buttons.*Add two buttons\..*click handler.*same button twice/);
        } else {
          assert.match(html, /Example run.*4 laps × 400 m = 1,600 m.*Update the result.*Add fields for laps and meters\..*next value.*predict/i);
        }
      }
    }
  }
  const brief = { title: "Daily Allowance Calculator", realLifeExample: "Show how much to spend until payday.",
    firstVersion: "JavaScript — Enter the money left after bills and days remaining.",
    firstTask: "Add a money field.", demoTarget: "With ₱3,500 and 14 days, expect ₱250 per day." };
  assert.match(render(Brief, { recommendation: { brief }, profile: { interest: "personal-finance" } }),
    /Personal Finance.*Show how much to spend until payday.*How it works.*Enter the money.*Your first step.*How to test it.*₱250/);
});
