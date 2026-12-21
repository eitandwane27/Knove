const { entries } = require("../models/beginnerCatalog");

function fixture(interest, row, timeBudget = "weekend") {
  const prefix = ["guided", "page", "click", "update"].indexOf(row);
  const keys = ["buildWebPage", "addInteractivity", "updateData"];
  const skills = Object.fromEntries(keys.map((key, i) => [key, i < prefix ? "independent" : "new"]));
  return { assessmentVersion: 2, level: "beginner", interest, timeBudget, skills };
}

function reviewedCopy() {
  return structuredClone(entries).map(entry => ({ ...entry, status: "reviewed" }));
}

module.exports = { fixture, reviewedCopy };

const activities = {
  alternatives: ["Choose a machine to show its alternative."],
  subscriptions: ["Choose a billing period to see its price."],
  sets: [null, "Mark a set complete to show the updated count."],
  barbell: [null, "Enter the target weight to see the weight per side."],
  membership: [null, "Enter planned visits to see the cost difference."],
  savings: [null, "Enter monthly savings to see the months needed."],
  split: [null, "Enter the bill and group size to see the cost per person."],
  allowance: [null, "Enter funds and days to see the daily allowance."],
  "inspired-fitness": {
    "visual-1": [null, null, "Group Run Meeting Point"],
    "visual-2": [null, null, "Gym Class Times"],
    "visual-3": [null, null, "Gym Equipment List"],
    "interactive-1": ["Choose a distance to see the meeting point.", "Enter a distance to see the closest run.", "Group Run Finder"],
    "interactive-2": ["Choose a break to see available minutes.", "Enter the break duration to show available minutes.", "Lunch Break Planner"],
    "interactive-3": ["Choose a station to see what follows.", "Mark a station complete to see the next station.", "Circuit Station Guide"],
  },
  "inspired-personal-finance": {
    "visual-1": [null, null, "Shared Trip Expenses"],
    "visual-2": [null, null, "Annual Renewal Details"],
    "visual-3": [null, null, "Purchase Goal Progress"],
    "interactive-1": ["Choose a housemate to see their grocery share.", "Enter grocery costs and group size to see each share.", "Housemate Grocery Shares"],
    "interactive-2": ["Choose a payday schedule to see the amount.", "Enter the annual expense to see the amount per payday.", "Renewal Payday Planner"],
    "interactive-3": ["Choose a travel option to see weekly fares.", "Enter workdays to see weekly fare totals.", "Weekly Fare Comparison"],
  },
};

function mockAttempts(t, outcomes) {
  const oldKey = process.env.DEEPSEEK_API_KEY;
  process.env.DEEPSEEK_API_KEY = "test";
  t.after(() => {
    if (oldKey === undefined) delete process.env.DEEPSEEK_API_KEY;
    else process.env.DEEPSEEK_API_KEY = oldKey;
  });
  const calls = [];
  t.mock.method(global, "fetch", async (_, { body, signal }) => {
    const [system, user] = JSON.parse(body).messages;
    const data = JSON.parse(user.content);
    const { selection } = data;
    const outcome = outcomes[calls.length] ?? "valid";
    calls.push({ ...selection, signal, system: system.content, data });
    const creative = !selection.conceptId;
    const activity = activities[selection.conceptId];
    const [click, update, title] = creative ? [] : selection.title ? activity ?? [] : activity[selection.directionId];
    const raw = creative ? {
      title: "Pool Distance Meter",
      realLifeExample: "A swimmer checks distance after a practice session.",
      firstTask: "Add a label for laps.",
      sample: {left:"laps",right:"meters per lap",result:"total meters",a:4,b:25,op:"multiply"},
      whyItFits: "Use a short local calculation.",
      practiceNext: "Align the labels.",
      stretchFeature: "Improve the contrast.",
    } : {
      title: selection.title ? undefined : title,
      realLifeExample: selection.audience + " can " + selection.need.toLowerCase(),
      firstVersion: selection.row === "click" ? click : selection.row === "update" ? update : undefined,
      firstTask: selection.row === "guided" ? undefined : "Add a heading above the sample.",
      whyItFits: "Use familiar page elements.",
      practiceNext: "Adjust the spacing.",
      stretchFeature: "Improve text contrast.",
    };
    if (outcome === "wrong-id") raw.directionId = "wrong";
    if (outcome === "out-of-scope") raw.stretchFeature = "Store personal records.";
    if (typeof outcome === "object") Object.assign(raw, outcome);
    const content = outcome === "malformed" ? "{" : JSON.stringify(raw);
    return Response.json({ choices: [{ finish_reason: "stop", message: { content } }] });
  });
  return calls;
}

module.exports.mockAttempts = mockAttempts;
