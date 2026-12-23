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
    case "signup":
      await check(signUp.create({ username: fields.username.trim(), emailAddress: fields.email.trim(), password }));
      await sendCode("verify", auth);
      return "verify";
    case "verify":
      await check(signUp.verifications.verifyEmailCode({ code }));
      break;
    case "login":
      await check(signIn.password({ identifier: fields.username.trim(), password }));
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
  await check(attempt.finalize({ navigate: () => {} }));
  return "complete";
}
