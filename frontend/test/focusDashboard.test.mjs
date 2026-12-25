import test from "node:test";
import assert from "node:assert/strict";
import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { createServer } from "vite";

const project = {
  _id: "a/b", status: "ongoing", interest: "../untrusted",
  brief: { title: "Lantern", firstVersion: "HTML and CSS: Add <h1>Title</h1>", realLifeExample: "A poster" },
  stepKeys: ["firstVersion"], completedStepKeys: ["firstVersion", "absent"],
};
const other = { ...project, _id: "two", interest: "fitness", brief: { title: "Run" } };
const library = { projects: [project, other], pinnedProjectId: project._id };

test("Focus renders each project once, using trusted art and confirmed progress", async t => {
  const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false } });
  t.after(() => vite.close());
  const { default: Dashboard } = await vite.ssrLoadModule("/src/components/FocusDashboard.jsx");
  const show = props => render(h(Dashboard, { library, ...props }));
  const html = show({ pending: { "a/b": { key: "firstVersion" } } });
  assert.equal(html.match(/href="#\/profile\/projects\/a%2Fb"/g)?.length, 1);
  assert.match(html, /Other projects/);
  assert.match(html, /aria-label="Actions for Lantern"/);
  assert.match(html, /popover="auto"/);
  assert.match(html, /aria-label="Unpin Lantern"/);
  assert.match(html, /focus-progress-fill/);
  const runColor = markup => markup.match(/id="project-two"[^>]*>.*?data-tone="(\d+)"/s)?.[1];
  assert.ok(runColor(html));
  assert.equal(runColor(html), runColor(show({ library: { projects: library.projects } })));
  assert.match(html, /aria-label="Unsave Lantern" disabled/);
  assert.match(html, /aria-label="Unsave Run"/);
  assert.match(show({ errors: { two: { unsave: true, message: "Could not remove" } } }), /role="alert">Could not remove/);
  assert.match(show({}), /1 of 1/);
  assert.match(html, /role="status">Saving…/);
  assert.match(html, /checkbox[^>]*disabled[^>]*checked/);
  assert.match(html, /Saving/);
  assert.match(html, /Add &lt;h1&gt;Title/);
  assert.doesNotMatch(html, /HTML and CSS/);
  assert.match(html, /interests\/fitness.webp/);
  const filtered = show({ filters: { query: "missing" }, errors: {
    "a/b": { key: "firstVersion", completed: false, message: "Could not save step" },
    two: { status: "done", message: "Could not save status" },
  } });
  assert.match(filtered, /Lantern.*Could not save step.*Retry/s);
  assert.match(filtered, /Run.*Could not save status.*Retry/s);
  const rows = show({ library: { projects: library.projects }, errors: { pin: { message: "Offline" } } });
  assert.doesNotMatch(rows, /Other projects|untrusted|Project checklist/);
  assert.match(rows, /role="alert".*Offline.*Retry/s);
  assert.match(show({ filters: { query: "missing" } }), /Clear filters/);
  assert.match(show({ errors: { "a/b": { key: "firstVersion", message: "Failed" } } }), /Failed.*Retry/s);
  assert.doesNotMatch(show({ library: { ...library, projects: [{ ...project, stepKeys: [] }] } }), /Other projects|Project checklist/);
});

test("saved routes share the library including unpinned briefs and recovery states", async t => {
  const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false } });
  t.after(() => vite.close());
  const { ProfileView } = await vite.ssrLoadModule("/src/components/MyProfile.jsx");
  const { Account } = await vite.ssrLoadModule("/src/Account.jsx");
  const show = props => render(h(Account.Provider, { value: { user: {}, ready: true, displayName: "Alex" } },
    h(ProfileView, { library: { ...library, pinnedProjectId: null }, pending: {}, errors: {}, finderRoute: "/quiz", ...props })));
  assert.match(show(), /Search projects.*Pin Lantern/s);
  assert.match(show({ projectId: project._id }), /Project checklist.*1 of 1.*Back to saved projects/s);
  assert.match(show({ projectId: project._id }), /focus-progress-fill/);
  const legacy = { ...project, brief: { title: "Old", firstVersion: "React: Legacy goal" } };
  assert.equal(show({ library: { projects: [legacy] }, projectId: legacy._id }).match(/Legacy goal/g)?.length, 1);
  assert.match(show({ projectId: "missing" }), /isn’t in your saved projects/);
  assert.match(show({ library: { projects: [] } }), /Find a project/);
  assert.match(show({ library: null, loadError: "Offline" }), /Offline.*Try again/s);
});
