import test from "node:test";
import assert from "node:assert/strict";
import { continueWithGoogle, consumeSaveIntent } from "../src/services/authFlow.js";
import { listProjects, saveProject, updateProjectStatus } from "../src/services/projectsApi.js";

test("Google sign-in returns to the original screen and resumes a save once", async t => {
  const data = new Map();
  globalThis.sessionStorage = {
    setItem: (k, v) => data.set(k, v), getItem: k => data.get(k), removeItem: k => data.delete(k),
  };
  t.after(() => delete globalThis.sessionStorage);
  const clerk = { client: { signIn: { authenticateWithRedirect: options => options } } };
  assert.deepEqual(await continueWithGoogle(clerk, true), {
    strategy: "oauth_google", redirectUrl: "/sso-callback", redirectUrlComplete: "/?resumeSave=1#/quiz/idea",
  });
  assert.equal(consumeSaveIntent(), true);
  assert.equal(consumeSaveIntent(), false);
  assert.equal((await continueWithGoogle(clerk, false)).redirectUrlComplete, "/#/profile");
  assert.equal(consumeSaveIntent(), false);
});

test("all project operations obtain the current Clerk session token", async t => {
  let index = 0;
  const session = { getToken: async () => "test" + ++index };
  const requests = [];
  t.mock.method(globalThis, "fetch", async (_, options) => {
    requests.push(options.headers.Authorization);
    return Response.json({});
  });
  await listProjects(undefined, session);
  await saveProject({ brief: {} }, session);
  await updateProjectStatus("id", "done", session);
  assert.deepEqual(requests, ["Bearer test1", "Bearer test2", "Bearer test3"]);
});

test("Google and name dialogs retain the mascot without credential fields", async t => {
  const { createServer } = await import("vite");
  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false } });
  t.after(() => vite.close());
  const { default: AuthDialog } = await vite.ssrLoadModule("/src/components/AuthDialog.jsx");
  const { NameDialog } = await vite.ssrLoadModule("/src/Account.jsx");
  const login = renderToStaticMarkup(createElement(AuthDialog));
  assert.match(login, /Continue with Google/);
  assert.match(login, /Continue as guest/);
  assert.doesNotMatch(login, /<input/);
  const session = { user: { firstName: "Alex" } };
  const welcome = renderToStaticMarkup(createElement(NameDialog, { session }));
  assert.match(welcome, /Welcome aboard!/);
  assert.match(welcome, /value="Alex"/);
  for (const html of [login, welcome]) assert.match(html, /coding-bot/);
  const edit = renderToStaticMarkup(createElement(NameDialog, { session, name: "Lex" }));
  assert.match(edit, /value="Lex"/);
  assert.doesNotMatch(edit, /Welcome aboard!/);
});
