import test from "node:test";
import assert from "node:assert/strict";
import { submitAuth, sendCode, continueWithGoogle, consumeSaveIntent } from "../src/services/authFlow.js";
import { setPinnedProject, updateProjectStep, listProjects, saveProject, unsaveProject, updateProjectStatus } from "../src/services/projectsApi.js";

test("pin and step writes use fresh credentials and preserve false and null", async t => {
  const calls = [];
  const session = { getToken: () => String(calls.length) };
  t.mock.method(globalThis, "fetch", async (url, options) => {
    calls.push([url, options.method, options.headers.Authorization, JSON.parse(options.body)]);
    return calls.length === 3 ? Response.json({ error: "Missing" }, { status: 404 }) : Response.json({});
  });
  await setPinnedProject(null, session);
  await updateProjectStep("a/b", "firstTask", false, session);
  assert.deepEqual(calls, [
    ["/api/profile/pin", "PUT", "Bearer 0", { pinnedProjectId: null }],
    ["/api/projects/a%2Fb/checklist", "PATCH", "Bearer 1", { key: "firstTask", completed: false }],
  ]);
  await assert.rejects(setPinnedProject("missing", session), { status: 404, message: "Missing" });
});

test("Google sign-in returns to the original screen and resumes a save once", async t => {
  const data = new Map();
  globalThis.sessionStorage = {
    setItem: (k, v) => data.set(k, v), getItem: k => data.get(k), removeItem: k => data.delete(k),
  };
  t.after(() => delete globalThis.sessionStorage);
  const clerk = { client: { signIn: { authenticateWithRedirect: options => options } } };
  assert.deepEqual(await continueWithGoogle(clerk, true), {
    strategy: "oauth_google", redirectUrl: "/sso-callback", redirectUrlComplete: "/?signedIn=1&resumeSave=1#/quiz/idea",
  });
  assert.equal(consumeSaveIntent(), true);
  assert.equal(consumeSaveIntent(), false);
  assert.equal((await continueWithGoogle(clerk, false)).redirectUrlComplete, "/?signedIn=1#/profile");
  assert.equal(consumeSaveIntent(), false);
});

test("Google confirmation is consumed once without disturbing the pending save", async () => {
  const { consumeSignInReturn } = await import("../src/services/authFlow.js");
  const location = new URL("https://example.org/?signedIn=1&resumeSave=1#/quiz/idea");
  const history = { state: {}, replaceState(state, _, url) {
    assert.equal(state, this.state);
    location.href = url;
  } };
  assert.equal(consumeSignInReturn({ location, history }), true);
  assert.equal(location.href, "https://example.org/?resumeSave=1#/quiz/idea");
  assert.equal(consumeSignInReturn({ location, history }), false);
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
  await unsaveProject({ id: "id", savedAt: "2026-12-25T00:00:00Z" }, session);
  assert.deepEqual(requests, ["Bearer test1", "Bearer test2", "Bearer test3", "Bearer test4"]);
});

test("Google and name dialogs retain the mascot with email and password together", async t => {
  const { createServer } = await import("vite");
  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false } });
  t.after(() => vite.close());
  const { default: AuthDialog } = await vite.ssrLoadModule("/src/components/AuthDialog.jsx");
  const { NameDialog, SuccessToast } = await vite.ssrLoadModule("/src/Account.jsx");
  const toast = renderToStaticMarkup(createElement(SuccessToast, { name: "Alex & Co" }));
  assert.match(toast, /role="status".*now signed in as.*Alex &amp; Co/s);
  assert.match(toast, /aria-label="Dismiss notification"/);
  const saved = renderToStaticMarkup(createElement(SuccessToast, { projectSaved: {}, onUndo() {} }));
  assert.match(saved, />Undo</);
  const busy = renderToStaticMarkup(createElement(SuccessToast, { projectSaved: {}, onUndo() {}, removing: true }));
  assert.match(busy, /toast-spinner/);
  assert.match(busy, /disabled.*Unsaving…/s);
  const removed = { projectSaved: { unsaved: true }, onUndo() {} };
  assert.match(renderToStaticMarkup(createElement(SuccessToast, removed)), /Project unsaved\..*>Undo</s);
  assert.match(renderToStaticMarkup(createElement(SuccessToast, { ...removed, removing: true })), /disabled.*Restoring…/s);
  const restored = renderToStaticMarkup(createElement(SuccessToast, { projectSaved: { restored: true } }));
  assert.match(restored, /Project restored\./);
  assert.doesNotMatch(restored, />Undo</);
  const failedToast = renderToStaticMarkup(createElement(SuccessToast, { failure: "Could not unsave." }));
  assert.match(failedToast, /role="status".*Could not unsave\./s);
  assert.doesNotMatch(failedToast, /toast-spinner|Undo|Project saved/);
  const duplicate = renderToStaticMarkup(createElement(SuccessToast, { projectSaved: { duplicate: true } }));
  assert.match(duplicate, /Already saved/);
  assert.doesNotMatch(duplicate, /Undo/);
  const { default: SaveProject } = await vite.ssrLoadModule("/src/components/SaveProject.jsx");
  const controls = renderToStaticMarkup(createElement(SaveProject, { saved: true, onUnsave() {} }));
  assert.match(controls, /View saved projects.*Unsave/s);
  assert.match(saved, /role="status".*Project saved\./s);
  assert.doesNotMatch(saved, /signed in/);
  const resumed = renderToStaticMarkup(createElement(SuccessToast, { projectSaved: true, name: "Alex" }));
  assert.match(resumed, /Project saved\..*signed in as.*Alex/s);
  const login = renderToStaticMarkup(createElement(AuthDialog));
  assert.match(login, /Continue with Google/);
  assert.doesNotMatch(login, /Continue as guest/);
  assert.match(login, /Sign up/);
  const signup = renderToStaticMarkup(createElement(AuthDialog, { initialMode: "signup" }));
  assert.match(signup, /Already have an account/);
  assert.match(signup, /Sign in/);
  assert.match(signup, /Continue with Google/);
  assert.match(signup, /type="email".*type="password".*Confirm password/s);
  assert.doesNotMatch(signup, /Forgot password|Continue as guest/);
  assert.match(login, /type="email"/);
  assert.match(login, /type="email".*type="password"/s);
  assert.match(login, /Forgot password/);
  assert.doesNotMatch(login, /Confirm password/);
  const session = { user: { firstName: "Alex" } };
  const handoff = profile => renderToStaticMarkup(createElement(AuthDialog, { session, profile }));
  const loading = handoff({});
  assert.match(loading, /Finishing sign-in/);
  const failed = handoff({ error: "Profile unavailable" });
  assert.match(failed, /Profile unavailable.*Try again/s);
  for (const html of [loading, failed, handoff({ editing: true })]) {
    assert.equal(html.match(/<dialog/g)?.length, 1);
    assert.doesNotMatch(html, /Continue with Google|type="password"/);
  }
  const verify = renderToStaticMarkup(createElement(AuthDialog, { initialMode: "verify" }));
  assert.equal(verify.match(/autoComplete="one-time-code"/gi)?.length, 1);
  assert.match(verify, /auth-code/);
  const welcome = renderToStaticMarkup(createElement(NameDialog, { session }));
  assert.match(welcome, /Welcome aboard!/);
  assert.match(welcome, /bot-wave/);
  assert.match(welcome, /value="Alex"/);
  for (const html of [login, welcome]) assert.match(html, /coding-bot/);
  const edit = renderToStaticMarkup(createElement(NameDialog, { session, name: "Lex" }));
  assert.match(edit, /value="Lex"/);
  assert.doesNotMatch(edit, /Welcome aboard!/);
  assert.doesNotMatch(edit, /bot-wave/);
});

test("navbar distinguishes a pending session, a guest and the active profile", async t => {
  const { createServer } = await import("vite");
  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false } });
  t.after(() => vite.close());
  const { Account } = await vite.ssrLoadModule("/src/Account.jsx");
  const { default: AccountNav } = await vite.ssrLoadModule("/src/components/AccountNav.jsx");
  const render = (value, current) => renderToStaticMarkup(
    createElement(Account.Provider, { value }, createElement(AccountNav, { current })));

  assert.doesNotMatch(render({ ready: false }), /Sign in|href=|<button/);
  assert.match(render({ ready: true, user: null }), /<button[^>]*>Sign in<\/button>/);

  const google = { provider: "google", imageUrl: "https://example.org/google.jpg" };
  const other = { provider: "github", imageUrl: "https://example.org/other.jpg" };
  const emptyGoogle = { provider: "google", imageUrl: "" };
  const user = { firstName: "Ada", imageUrl: "https://example.org/default.png", externalAccounts: [other, emptyGoogle, google] };
  const account = render({ ready: true, user, displayName: "Alex Rivera" }, "page");
  assert.match(account, /popoverTarget="account-panel".*Account, Alex Rivera/i);
  assert.match(account, /id="account-panel".*popover="auto".*Alex Rivera.*Edit name.*Sign out/s);
  assert.doesNotMatch(account, /href="#\/profile"/);
  const member = render({ ready: true, user, displayName: "Alex Rivera" });
  assert.match(member, /href="#\/profile"/);
  assert.match(member, /aria-label="My profile, Alex Rivera"/);
  assert.match(member, /avatar-hint.*My profile/s);
  assert.doesNotMatch(member, /avatar-orbit/);
  assert.doesNotMatch(member, />Alex Rivera<|nav-name/);
  assert.match(member, /<img[^>]*src="https:\/\/example.org\/google.jpg"/);
  assert.doesNotMatch(member, /Sign in|other.jpg|default.png/);

  const noGoogle = { ...user, externalAccounts: [other, emptyGoogle] };
  const initial = render({ ready: true, user: noGoogle, displayName: "sam lee" }, "location");
  assert.match(initial, /aria-current="location"/);
  assert.match(initial, />S</);
  assert.doesNotMatch(initial, /<img/);
  assert.match(render({ ready: true, user: noGoogle }), />A</);
  assert.match(render({ ready: true, user: {} }), />K</);
  const uploaded = { ...user, hasImage: true, imageUrl: "https://example.org/upload.jpg" };
  assert.match(render({ ready: true, user: uploaded }), /<img[^>]*upload.jpg/);
  const invalid = { ...uploaded, imageUrl: "bad url", externalAccounts: [{ ...google, imageUrl: "data:text/plain,bad" }] };
  assert.match(render({ ready: true, user: invalid, displayName: "  nina  " }), />N</);
});

test("only confirmed guests see the guest layout while opening My profile", async t => {
  const { createServer } = await import("vite");
  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false } });
  t.after(() => vite.close());
  const { Account } = await vite.ssrLoadModule("/src/Account.jsx");
  const { default: MyProfile } = await vite.ssrLoadModule("/src/components/MyProfile.jsx");
  const render = value => renderToStaticMarkup(createElement(Account.Provider, { value }, createElement(MyProfile)));

  const member = render({ ready: true, user: {}, displayName: "Alex" });
  assert.doesNotMatch(member, /profile-guest|profile-art/);
  assert.doesNotMatch(member, /<details|Edit name|Sign out/);
  assert.match(member, /Saved projects.*Loading saved projects/s);
  assert.match(member, /class="visually-hidden" role="status">Loading saved projects/);
  assert.match(member, /class="focus-dashboard focus-loading" aria-hidden="true".*focus-search.*focus-tools.*focus-panel.*focus-checklist.*focus-rows/s);
  assert.equal(member.match(/class="focus-icon"/g)?.length, 3);
  assert.doesNotMatch(member, /<select|<button|<input|<a |project-counts|profile-project/);
  assert.doesNotMatch(render({ ready: false }), /profile-guest|profile-art|Sign in/);
  assert.match(render({ ready: true, user: null }), /profile-guest.*profile-art.*Sign in/s);
});

function mockAuth(t) {
  const action = () => t.mock.fn(async () => ({ error: null }));
  return {
    signUp: { create: action(), finalize: action(), verifications: { sendEmailCode: action(), verifyEmailCode: action() } },
    signIn: {
      create: action(), password: action(), finalize: action(),
      resetPasswordEmailCode: { sendCode: action(), verifyCode: action(), submitPassword: action() },
      mfa: { sendEmailCode: action(), verifyEmailCode: action() },
    },
  };
}

test("signup requires matching passwords and a successful email code before activation", async t => {
  const auth = mockAuth(t);
  const { signUp } = auth;
  const fields = { email: "alex@example.org", password: "test phrase" };
  await assert.rejects(submitAuth("signup", fields, auth), /match/);
  assert.equal(signUp.create.mock.callCount(), 0);
  assert.equal(await submitAuth("signup", { ...fields, confirm: fields.password }, auth), "verify");
  assert.deepEqual(signUp.create.mock.calls[0].arguments[0], { emailAddress: fields.email, password: fields.password });
  await sendCode("verify", auth);
  assert.equal(signUp.verifications.sendEmailCode.mock.callCount(), 2);
  signUp.verifications.verifyEmailCode.mock.mockImplementationOnce(async () => ({ error: { longMessage: "Bad code" } }));
  await assert.rejects(submitAuth("verify", { code: "123456" }, auth), /Bad code/);
  assert.equal(signUp.finalize.mock.callCount(), 0);
  signUp.status = "complete";
  assert.equal(await submitAuth("verify", { code: "012345" }, auth), "complete");
  assert.equal(signUp.finalize.mock.callCount(), 1);
});

test("email login and new device verification", async t => {
  const auth = mockAuth(t);
  const { signIn } = auth;
  const fields = { email: "alex@example.org", password: "test phrase" };
  signIn.status = "needs_client_trust";
  assert.equal(await submitAuth("email", fields, auth), "device");
  assert.equal(signIn.password.mock.calls[0].arguments[0].identifier, fields.email);
  assert.equal(signIn.mfa.sendEmailCode.mock.callCount(), 1);
  assert.equal(signIn.finalize.mock.callCount(), 0);
  signIn.status = "complete";
  assert.equal(await submitAuth("device", { code: "123456" }, auth), "complete");
  assert.equal(await submitAuth("email", fields, auth), "complete");
  assert.equal(signIn.finalize.mock.callCount(), 2);
});

test("password recovery verifies a code and revokes other sessions", async t => {
  const auth = mockAuth(t);
  const { signIn } = auth;
  assert.equal(await submitAuth("forgot", { email: "alex@example.org" }, auth), "recover");
  assert.equal(signIn.resetPasswordEmailCode.sendCode.mock.callCount(), 1);
  assert.equal(await submitAuth("recover", { code: "123456" }, auth), "reset");
  const password = "another phrase";
  signIn.status = "complete";
  assert.equal(await submitAuth("reset", { password, confirm: password }, auth), "complete");
  assert.deepEqual(signIn.resetPasswordEmailCode.submitPassword.mock.calls[0].arguments[0],
    { password, signOutOfOtherSessions: true });
});

test("sign-in never silently registers an unknown email", async t => {
  const auth = mockAuth(t);
  const fields = { email: " alex@example.org ", password: "test phrase" };
  auth.signIn.status = "complete";
  assert.equal(await submitAuth("email", fields, auth), "complete");
  assert.deepEqual(auth.signIn.password.mock.calls[0].arguments[0], { identifier: "alex@example.org", password: fields.password });
  assert.equal(auth.signIn.create.mock.callCount(), 0);
  auth.signIn.password.mock.mockImplementationOnce(async () => ({
    error: { code: "form_identifier_not_found", message: "Check your credentials" },
  }));
  await assert.rejects(submitAuth("email", fields, auth), /Check your credentials/);
  assert.equal(auth.signUp.create.mock.callCount(), 0);
});
