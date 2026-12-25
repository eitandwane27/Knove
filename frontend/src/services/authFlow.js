import { IDEA, PROFILE } from "../routes.js";

export function continueWithGoogle(clerk, savingIdea) {
  if (savingIdea) sessionStorage.setItem("knove.saveIntent", String(Date.now()));
  else sessionStorage.removeItem("knove.saveIntent");
  return clerk.client.signIn.authenticateWithRedirect({
    strategy: "oauth_google",
    redirectUrl: "/sso-callback",
    redirectUrlComplete: savingIdea ? "/?signedIn=1&resumeSave=1#" + IDEA : "/?signedIn=1#" + PROFILE,
  });
}

export function consumeSignInReturn({ location, history } = window) {
  const url = new URL(location.href);
  if (url.searchParams.get("signedIn") !== "1") return false;
  url.searchParams.delete("signedIn");
  history.replaceState(history.state, "", url);
  return true;
}

export function consumeSaveIntent() {
  const started = Number(sessionStorage.getItem("knove.saveIntent"));
  sessionStorage.removeItem("knove.saveIntent");
  return Date.now() - started < 15 * 60 * 1000;
}

async function check(operation) {
  const { error } = await operation;
  if (error) throw new Error(error.longMessage || error.message || "Please try again.");
}

export function sendCode(mode, { signUp, signIn }) {
  if (mode === "verify") return check(signUp.verifications.sendEmailCode());
  if (mode === "device") return check(signIn.mfa.sendEmailCode());
  if (mode === "recover") return check(signIn.resetPasswordEmailCode.sendCode());
  throw new Error("Start again to request a code.");
}

// Return the next dialog step, or finish in place so the pending save can resume.
export async function submitAuth(mode, fields, auth) {
  const { signUp, signIn } = auth;
  const { password, confirm, code } = fields;
  if ((mode === "signup" || mode === "reset") && password !== confirm) {
    throw new Error("Passwords don’t match.");
  }
  switch (mode) {
    case "email":
      await check(signIn.password({ identifier: fields.email.trim(), password }));
      break;
    case "signup":
      await check(signUp.create({ emailAddress: fields.email.trim(), password }));
      await sendCode("verify", auth);
      return "verify";
    case "verify":
      await check(signUp.verifications.verifyEmailCode({ code }));
      break;
    case "device":
      await check(signIn.mfa.verifyEmailCode({ code }));
      break;
    case "forgot":
      await check(signIn.create({ identifier: fields.email.trim() }));
      await sendCode("recover", auth);
      return "recover";
    case "recover":
      await check(signIn.resetPasswordEmailCode.verifyCode({ code }));
      return "reset";
    case "reset":
      await check(signIn.resetPasswordEmailCode.submitPassword({ password, signOutOfOtherSessions: true }));
      break;
    default:
      throw new Error("Start again to sign in.");
  }
  const attempt = mode === "verify" ? signUp : signIn;
  if (attempt.status === "needs_client_trust" || attempt.status === "needs_second_factor") {
    await sendCode("device", auth);
    return "device";
  }
  if (attempt.status !== "complete") throw new Error("Couldn’t finish signing in. Please try again.");
  auth.beforeFinalize?.();
  try {
    await check(attempt.finalize({ navigate: () => {} }));
  } catch (error) {
    auth.cancelFinalize?.();
    throw error;
  }
  return "complete";
}
