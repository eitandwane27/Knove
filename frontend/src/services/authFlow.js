import { IDEA, PROFILE } from "../routes.js";

export function continueWithGoogle(clerk, savingIdea) {
  if (savingIdea) sessionStorage.setItem("knove.saveIntent", String(Date.now()));
  else sessionStorage.removeItem("knove.saveIntent");
  return clerk.client.signIn.authenticateWithRedirect({
    strategy: "oauth_google",
    redirectUrl: "/sso-callback",
    redirectUrlComplete: savingIdea ? "/?resumeSave=1#" + IDEA : "/#" + PROFILE,
  });
}

export function consumeSaveIntent() {
  const started = Number(sessionStorage.getItem("knove.saveIntent"));
  sessionStorage.removeItem("knove.saveIntent");
  return Date.now() - started < 15 * 60 * 1000;
}
