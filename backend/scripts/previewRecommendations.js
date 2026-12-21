const { createHash, randomInt } = require("node:crypto");
const { existsSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { concepts } = require("../models/projectCatalog");
const { SKILLS } = require("../models/recommendationProfile");
const { selectDirection } = require("../services/projectMatcher");
const { getProjectScope, recommendProject } = require("../services/recommendationService");
const CONTROL_PROMPT = require("../services/controlPrompt");

function fixture(directionId) {
  const concept = concepts.find(c => c.directions.some(d => d.id === directionId));
  const direction = concept.directions.find(d => d.id === directionId);
  if (concept.status === "held") throw Error("Cannot preview a held concept");
  const profile = {
    skills: Object.fromEntries(Object.keys(SKILLS).map(skill =>
      [skill, direction.requiredSkills.includes(skill) ? "independent" : "new"])),
    challengePreference: "use-what-i-know", framework: "none",
    timeBudget: direction.minimumTime, interest: concept.interest,
  };
  // Exercise eligibility on a local copy. Never change the release catalog.
  const match = selectDirection({
    profile, scope: getProjectScope(profile),
    concepts: [{ ...concept, status: "approved", directions: [{ ...direction, status: "approved" }] }],
  });
  if (match.reason) throw Error(directionId + ": " + match.reason);
  return { profile, selection: { concept, direction } };
}

async function preview(live) {
  const batch = process.argv.find(arg => arg.startsWith("--drafts="))?.slice(9).split(",");
  if (batch && (batch.length > 4 || batch.some(id => !concepts.some(c =>
    c.directions.some(d => d.id === id && d.status === "draft"))))) {
    throw Error("Choose one to four draft direction IDs");
  }
  const fixtures = (batch ?? ["cap-repair", "playtime", "late-swap", "cooldown"]).map(fixture);
  // Pin the comparison baseline independently of local review notes.
  const digest = createHash("sha256").update(CONTROL_PROMPT).digest("hex");
  if (digest !== "14c36bd1d993bdf66ad014f2affb962985eef27f578faf999e4ed61c7f74d7ae") throw Error("Control prompt changed");
  if (!live) {
    console.log(JSON.stringify(fixtures.map(({ profile, selection }) => ({
      profile, conceptId: selection.concept.id, direction: selection.direction,
    })), null, 2));
    return;
  }
  const env = join(__dirname, "../.env");
  if (existsSync(env)) process.loadEnvFile(env);
  if (!process.env.DEEPSEEK_API_KEY?.trim()) throw Error("Missing server key");

  if (batch) {
    for (const { profile, selection } of fixtures) {
      const { brief } = await recommendProject(profile, [], { selection, maxAttempts: 2 });
      console.log(JSON.stringify({ direction: selection.direction.id, brief }));
    }
    return;
  }

  // Reserve one attempt for each arm of each pair, including failures.
  if (fixtures.length * 2 > 8) throw Error("Preview exceeds eight calls");
  const pairs = [];
  const answerKey = [];
  for (const { profile, selection } of fixtures) {
    const arms = randomInt(2) ? [selection, undefined] : [undefined, selection];
    answerKey.push({ direction: selection.direction.id, guided: arms[0] ? "A" : "B" });
    const briefs = await Promise.all(arms.map(async (selected, index) => {
      try {
        return (await recommendProject(profile, [], {
          selection: selected, previewControl: !selected, maxAttempts: 1,
        })).brief;
      } catch (error) {
        console.error("Pair " + (pairs.length + 1) + (index ? "B" : "A") + ": " + error.message);
        process.exitCode = 1;
        return null;
      }
    }));
    pairs.push(briefs);
  }
  if (process.argv.includes("--save-key")) {
    writeFileSync("preview-key-" + Date.now() + ".json", JSON.stringify(answerKey), { flag: "wx" });
  }
  for (const details of [false, true]) {
    console.log(details ? "## First tasks and demos" : "## Titles and hooks");
    pairs.forEach((pair, i) => pair.forEach((brief, j) => {
      const label = (i + 1) + (j ? "B" : "A");
      const text = !brief ? "Unavailable" : details
        ? brief.firstTask + " — " + brief.demoTarget
        : brief.title + " — " + brief.realLifeExample;
      console.log("\n**" + label + "** " + text);
    }));
  }
}

preview(process.argv.includes("--live")).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
