// Translate internal labels in older saved ideas without rewriting the stored brief.
const actions = {
  buildWebPage: "building a web page",
  addInteractivity: "making the page respond to clicks",
  manageState: "keeping parts of the page in sync",
  useApi: "loading data from another service",
  buildApi: "handling requests on a server",
  saveToDatabase: "saving data in a database",
  addSignIn: "adding sign-in",
};
const skillId = new RegExp("\\b(" + Object.keys(actions).join("|") + ")\\b", "g");

export function readableText(text = "") {
  return text.replaceAll("`", "")
    .replace(/\b(few-weeks|month-or-more) (budget|timeline)\b/g, (_, time, noun) =>
      noun + " of " + (time === "few-weeks" ? "a few weeks" : "a month or more"))
    .replaceAll("month-or-more", "month-long")
    .replaceAll("few-weeks", "few weeks")
    .replace(/^Use manageState to ([a-z])/, (_, letter) => letter.toUpperCase())
    .replace(skillId, id => actions[id]);
}

export function splitVersion(text) {
  const action = readableText(text);
  const match = /^(HTML and CSS|HTML, CSS,? (?:and )?JavaScript|JavaScript|React|Next\.js|Vue|Svelte|Angular|the framework you already know)\s*[:—–]\s*(\S.*)$/i.exec(action);
  return match ? { tools: match[1], action: match[2] } : { tools: "", action };
}

export function starterHeading(firstTask = "") {
  const heading = /<h1>([^<>]+)<\/h1>/.exec(firstTask)?.[1] || /["“]([^"”]+)["”]/.exec(firstTask)?.[1] || "My first page";
  // This is displayed as text, but the learner may paste it into an HTML file.
  const text = heading.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
  return "<h1>" + text + "</h1>";
}
