import test from "node:test";
import assert from "node:assert/strict";
import { submitAuth, sendCode } from "../src/services/authFlow.js";
import { listProjects, saveProject, updateProjectStatus } from "../src/services/projectsApi.js";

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
  const fields = { username: " Alex ", email: "alex@example.org", password: "test phrase" };
  await assert.rejects(submitAuth("signup", fields, auth), /match/);
  assert.equal(signUp.create.mock.callCount(), 0);
  assert.equal(await submitAuth("signup", { ...fields, confirm: fields.password }, auth), "verify");
  assert.deepEqual(signUp.create.mock.calls[0].arguments[0], { username: "Alex", emailAddress: fields.email, password: fields.password });
  await sendCode("verify", auth);
  assert.equal(signUp.verifications.sendEmailCode.mock.callCount(), 2);
  signUp.verifications.verifyEmailCode.mock.mockImplementationOnce(async () => ({ error: { longMessage: "Bad code" } }));
  await assert.rejects(submitAuth("verify", { code: "123456" }, auth), /Bad code/);
  assert.equal(signUp.finalize.mock.callCount(), 0);
  signUp.status = "complete";
  assert.equal(await submitAuth("verify", { code: "012345" }, auth), "complete");
  assert.equal(signUp.finalize.mock.callCount(), 1);
});

test("username login and new device verification", async t => {
  const auth = mockAuth(t);
  const { signIn } = auth;
  const fields = { username: "Alex", password: "test phrase" };
  signIn.status = "needs_client_trust";
  assert.equal(await submitAuth("login", fields, auth), "device");
  assert.equal(signIn.password.mock.calls[0].arguments[0].identifier, "Alex");
  assert.equal(signIn.mfa.sendEmailCode.mock.callCount(), 1);
  assert.equal(signIn.finalize.mock.callCount(), 0);
  signIn.status = "complete";
  assert.equal(await submitAuth("device", { code: "123456" }, auth), "complete");
  assert.equal(await submitAuth("login", fields, auth), "complete");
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
