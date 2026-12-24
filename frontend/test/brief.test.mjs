import assert from "node:assert/strict";
import test from "node:test";
import { readableText, splitVersion, starterHeading } from "../src/briefText.js";

test("a beginner can copy the example heading without copying markup supplied by the model", () => {
  assert.equal(starterHeading('Add a heading that says "Home Court".'), "<h1>Home Court</h1>");
  assert.equal(starterHeading("Add a heading called “Game & Go”."), "<h1>Game &amp; Go</h1>");
  assert.equal(starterHeading('Use "<script>hello</script>".'), "<h1>&lt;script&gt;hello&lt;/script&gt;</h1>");
  assert.equal(starterHeading("Use a heading."), "<h1>My first page</h1>");
});

test("explain old skill labels in context without dropping the action", () => {
  assert.equal(readableText("Use manageState to keep the count and names in sync."), "Keep the count and names in sync.");
  assert.equal(readableText("Practice `manageState`."), "Practice keeping parts of the page in sync.");
  for (const id of ["buildWebPage","addInteractivity","manageState","useApi","buildApi","saveToDatabase","addSignIn"]) {
    assert.ok(!readableText("Practice " + id).includes(id));
  }
  assert.equal(readableText("Make a JavaScript button."), "Make a JavaScript button.");
  assert.equal(readableText("Try this with a few-weeks budget."), "Try this with a budget of a few weeks.");
  assert.equal(readableText(undefined), "");
});

test("separate tools from instructions only when a known tool list leads the field", () => {
  assert.deepEqual(splitVersion("HTML and CSS — Show a poster."), {tools:"HTML and CSS", action:"Show a poster."});
  assert.deepEqual(splitVersion("HTML, CSS, and JavaScript: Tap a spot."), { tools: "HTML, CSS, and JavaScript", action: "Tap a spot." });
  assert.deepEqual(splitVersion("React — Add a name."), { tools: "React", action: "Add a name." });
  const tools = "the framework you already know";
  assert.deepEqual(splitVersion(tools + " — Show the weekly fare."), { tools, action: "Show the weekly fare." });
  assert.deepEqual(splitVersion("Try this: name a player."), { tools: "", action: "Try this: name a player." });
});

test("the checklist slot only appears on saved briefs and replaces duplicate steps", async t => {
  const { createServer } = await import("vite");
  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false } });
  t.after(() => vite.close());
  const { default: Brief } = await vite.ssrLoadModule("/src/components/ProjectBrief.jsx");
  const recommendation = { brief: { title: "Demo", firstTask: "Build it", firstVersion: "React: Start" } };
  const show = saved => renderToStaticMarkup(createElement(Brief, { saved, recommendation, checklist: "Track progress" }));
  assert.match(show(true), /Track progress/);
  assert.doesNotMatch(show(true), /Build it/);
  assert.match(show(false), /Build it/);
  assert.doesNotMatch(show(false), /Track progress/);
});
