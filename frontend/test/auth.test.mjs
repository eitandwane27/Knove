import test from "node:test";
import assert from "node:assert/strict";
import { submitAuth, sendCode, continueWithGoogle, consumeSaveIntent } from "../src/services/authFlow.js";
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

test("Google and name dialogs retain the mascot with email and password together", async t => {
  const { createServer } = await import("vite");
  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false } });
  t.after(() => vite.close());
  const { default: AuthDialog } = await vite.ssrLoadModule("/src/components/AuthDialog.jsx");
  const { NameDialog } = await vite.ssrLoadModule("/src/Account.jsx");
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
  const welcome = renderToStaticMarkup(createElement(NameDialog, { session }));
  assert.match(welcome, /Welcome aboard!/);
  assert.match(welcome, /value="Alex"/);
  for (const html of [login, welcome]) assert.match(html, /coding-bot/);
  const edit = renderToStaticMarkup(createElement(NameDialog, { session, name: "Lex" }));
  assert.match(edit, /value="Lex"/);
  assert.doesNotMatch(edit, /Welcome aboard!/);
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
