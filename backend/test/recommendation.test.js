const assert = require("node:assert/strict");
const test = require("node:test");
const { createRecommendation } = require("../controllers/recommendationController");
const { validateBrief } = require("../models/projectBrief");
const { validateProfile } = require("../models/recommendationProfile");
const { recommendProject } = require("../services/recommendationService");

const weekendProfile = {
  skills: {
    buildWebPage: "independent",
    useApi: "new",
    buildApi: "with-help",
    saveToDatabase: "new",
    addSignIn: "new",
    addInteractivity: "independent",
    manageState: "independent",
  },
  challengePreference: "learn-one-skill",
  interest: "sports",
  timeBudget: "weekend",
};

const modelBrief = {
  title: "Shot tracker",
  whyItFits: "You like sports and have built a webpage.",
  realLifeExample: "A player may forget how many practice shots went in. The tracker gives them one place to record makes and misses.",
  firstVersion: "Use JavaScript to load makes and misses from a read-only JSON endpoint and show both counts on one screen.",
  firstTask: "Put the makes and misses counts on one page.",
  demoTarget: "Load a sample of five shots and show three makes and two misses.",
  practiceNext: "Save the shot log in browser storage.",
  stretchFeature: "Add a shooting percentage chart.",
};

const visualBrief = {
  title: "Rivalry Night Poster",
  realLifeExample: "Help basketball fans spot the two captains and the tipoff time on a game poster.",
  firstVersion: "HTML and CSS — Place two captains on opposite sides of a bold tipoff time.",
  firstTask: "Add a heading that says Rivalry Night.",
  demoTarget: "On a phone, both names and the 7 PM start time stay visible.",
  whyItFits: "You can practice laying out one poster with a heading and two names.",
  practiceNext: "Use the team colors to make each name stand out.",
  stretchFeature: "Add a small venue map.",
};

function setTestKey(context, key) {
  const previousKey = process.env.DEEPSEEK_API_KEY;
  if (key) {
    process.env.DEEPSEEK_API_KEY = key;
  } else {
    delete process.env.DEEPSEEK_API_KEY;
  }
  context.after(() => {
    if (previousKey === undefined) {
      delete process.env.DEEPSEEK_API_KEY;
    } else {
      process.env.DEEPSEEK_API_KEY = previousKey;
    }
  });
}

function modelResponse(brief) {
  return Response.json({
    choices: [{ finish_reason: "stop", message: { content: JSON.stringify(brief) } }],
  });
}

function mockModel(context, brief) {
  return context.mock.method(globalThis, "fetch", async (_, request) => {
    const { messages } = JSON.parse(request.body);
    const { scope } = JSON.parse(messages[1].content);
    const firstVersionSkills = scope.learningSkill && scope.learningSkill !== "buildWebPage"
      ? ["buildWebPage", scope.learningSkill]
      : ["buildWebPage"];
    return modelResponse({ firstVersionSkills, ...brief });
  }).mock;
}

test("validates all seven ratings and passes only the profile fields to the service", () => {
  const profileWithExtras = { ...weekendProfile, email: "guest@example.com" };
  assert.deepEqual(validateProfile(profileWithExtras), { profile: weekendProfile });
  const travelProfile = { ...weekendProfile, interest: "travel" };
  assert.match(validateProfile(travelProfile).error, /interest/);
  for (const key of Object.keys(weekendProfile.skills)) {
    assert.ok(validateProfile({ ...weekendProfile, skills: { ...weekendProfile.skills, [key]: undefined } }).error);
  }
  const { challengePreference, ...legacyProfile } = weekendProfile;
  assert.deepEqual(validateProfile(legacyProfile), { profile: { ...legacyProfile, challengePreference: "use-what-i-know" } });
  assert.deepEqual(validateProfile({ ...legacyProfile, experienceLevel: "expert" }), {
    profile: { ...legacyProfile, challengePreference: "bigger-challenge" },
  });
  assert.deepEqual(validateProfile({ ...weekendProfile, recentIdeas: [` ${"x".repeat(601)} `, null, " Last idea ", "Ignored"] }), {
    profile: weekendProfile, recentIdeas: ["x".repeat(600), "Last idea"],
  });
  assert.match(validateProfile({ ...weekendProfile, skills: {} }).error, /Build a web page/);
  assert.match(validateProfile({ ...weekendProfile, challengePreference: [challengePreference] }).error, /challenge preference/);
  assert.match(validateProfile({ ...weekendProfile, interest: "unknown" }).error, /interest/);
  assert.match(validateProfile({ ...weekendProfile, interest: ["sports"] }).error, /interest/);
  assert.match(validateProfile({ ...weekendProfile, timeBudget: "unknown" }).error, /time budget/);
});

test("validates the framework a learner has used and accepts older profiles", () => {
  assert.deepEqual(validateProfile({ ...weekendProfile, framework: "vue" }).profile.framework, "vue");
  assert.deepEqual(validateProfile({ ...weekendProfile, framework: "none" }).profile.framework, "none");
  assert.equal(validateProfile(weekendProfile).error, undefined);
  assert.match(validateProfile({ ...weekendProfile, framework: ["react"] }).error, /framework/i);
});

test("sends the framework and portfolio workflow to DeepSeek", async context => {
  setTestKey(context, "test-key");
  const brief = {
    ...modelBrief,
    title: "Lab Kit Availability",
    realLifeExample: "A lab assistant checks two sign-out sheets before lending a kit to a student.",
    firstVersion: "Use Svelte to load sample kits from JSON and show which are available to borrow.",
    demoTarget: "Select a microcontroller kit and show it as unavailable while it is checked out.",
  };
  const model = mockModel(context, brief);
  const profile = { ...weekendProfile, framework: "svelte", interest: "gaming", timeBudget: "few-weeks" };
  assert.deepEqual(await recommendProject(profile), { source: "deepseek", brief });
  const { messages } = JSON.parse(model.calls[0].arguments[1].body);
  const { scope } = JSON.parse(messages[1].content);

  assert.equal(scope.framework, "Svelte");
  assert.match(scope.guidance, /complete workflow/i);
  assert.match(messages[0].content, /online portfolio/);
  assert.doesNotMatch(messages[0].content, /portfolioProof/);
});

test("offers a database-backed project when the learner knows the stack and wants a bigger month project", async context => {
  setTestKey(context, "test-key");
  const skills = Object.fromEntries(Object.keys(weekendProfile.skills).map(skill => [skill, "independent"]));
  const profile = { ...weekendProfile, framework: "react", timeBudget: "month-or-more", challengePreference: "bigger-challenge", skills };
  const brief = {
    ...modelBrief,
    title: "Equipment Return Desk",
    realLifeExample: "A club officer checks a paper list to see who still has training gear.",
    firstVersion: "Build a React screen for recording equipment returns through an API and database. Keep returned items out of the outstanding list.",
    demoTarget: "Mark a sample ball bag as returned, reload, and verify it is gone from the outstanding list.",
  };
  const model = mockModel(context, { ...brief, firstVersionSkills: ["buildWebPage", "useApi", "buildApi", "saveToDatabase"] });
  assert.deepEqual(await recommendProject(profile), { source: "deepseek", brief });
  const { messages } = JSON.parse(model.calls[0].arguments[1].body);
  const { scope } = JSON.parse(messages[1].content);
  assert.equal(scope.workflowSkill, "saveToDatabase");
  assert.deepEqual(scope.allowedSkills, ["buildWebPage", "addInteractivity", "manageState", "useApi", "buildApi", "saveToDatabase", "addSignIn"]);
  assert.deepEqual(scope.requiredSkills, ["buildWebPage", "useApi", "buildApi", "saveToDatabase"]);
  assert.match(messages[0].content, /every ID from scope\.requiredSkills/);
});

const { concepts } = require("../models/projectCatalog");
const concept = concepts.find(c => c.id === "my-starting-five");
const selection = { concept, direction: concept.directions[0] };
const guidedProfile = { ...weekendProfile, challengePreference: "use-what-i-know", timeBudget: "few-weeks" };
const guided = {
  ...modelBrief, conceptId: concept.id, directionId: selection.direction.id,
  firstVersionSkills: selection.direction.requiredSkills,
};

test("public and guided prompts ask for a descriptive title and one beginner-sized step", async context => {
  setTestKey(context, "test-key");
  const model = mockModel(context, guided);
  await recommendProject(guidedProfile, []);
  await recommendProject(guidedProfile, [], { selection });
  for (const call of model.calls) {
    const prompt = JSON.parse(call.arguments[1].body).messages[0].content;
    assert.match(prompt, /descriptive working title/i);
    assert.match(prompt, /one small visible change/i);
    assert.doesNotMatch(prompt, /distinctive title|theodinproject/i);
  }
});

test("a new learner gets a first task that starts from a blank page", async context => {
  setTestKey(context, "test-key");
  const model = mockModel(context, visualBrief);
  const skills = Object.fromEntries(Object.keys(guidedProfile.skills).map(key => [key, "new"]));
  await recommendProject({ ...guidedProfile, skills });
  const { messages } = JSON.parse(model.calls[0].arguments[1].body);
  assert.match(messages[0].content, /firstTask.*blank page/);
  assert.doesNotMatch(JSON.parse(messages[1].content).scope.guidance, /starter template supplies/);
});

test("internal skill names in visible fields trigger a focused retry without changing saved briefs", async context => {
  setTestKey(context, "test-key");
  const jargon = { ...modelBrief, practiceNext: "Use manageState to keep the player count in sync." };
  assert.deepEqual(validateBrief(jargon), jargon);
  const model = mockModel(context, modelBrief);
  model.mockImplementationOnce(async () => modelResponse({ ...jargon, firstVersionSkills: ["buildWebPage"] }));
  assert.deepEqual((await recommendProject(guidedProfile, [])).brief, modelBrief);
  assert.equal(model.callCount(), 2);
  assert.match(JSON.parse(model.calls[1].arguments[1].body).messages[0].content, /Previous attempt.*practiceNext.*plain language/);
});

test("preview control still uses the frozen baseline", async context => {
  setTestKey(context, "test-key");
  const model = mockModel(context, modelBrief);
  await recommendProject(guidedProfile, [], { previewControl: true, maxAttempts: 1 });
  const prompt = JSON.parse(model.calls[0].arguments[1].body).messages[0].content;
  assert.match(prompt, /theodinproject/);
  assert.doesNotMatch(prompt, /descriptive working title/i);
});

test("keeps the visible brief short without truncating or changing older projects", async context => {
  setTestKey(context, "test-key");
  const wordy = { ...modelBrief, firstVersion: "Use JavaScript to " + "update ".repeat(40) + "the score." };
  const model = mockModel(context, modelBrief);
  model.mockImplementationOnce(async () => modelResponse({ ...wordy, firstVersionSkills: ["buildWebPage"] }));
  assert.deepEqual((await recommendProject(guidedProfile, [])).brief, modelBrief);
  assert.deepEqual(validateBrief(wordy), wordy);
  assert.match(JSON.parse(model.calls[1].arguments[1].body).messages[0].content, /Previous attempt.*firstVersion.*words/);
});

test("sends only the selected direction and keeps it across invalid attempts", async context => {
  setTestKey(context, "test-key");
  const attempts = [{ ...guided, directionId: "other" }, { ...guided, firstVersionSkills: ["buildWebPage"] }, guided];
  const mock = context.mock.method(globalThis, "fetch", async () => modelResponse(attempts.shift())).mock;
  const result = await recommendProject(guidedProfile, [], { selection });
  assert.equal(mock.callCount(), 3);
  assert.deepEqual(result, { source: "deepseek", brief: modelBrief, conceptId: concept.id, directionId: selection.direction.id });
  const prompts = mock.calls.map(call => JSON.parse(call.arguments[1].body).messages[0].content);
  assert.doesNotMatch(prompts[0], /Previous attempt/);
  assert.match(prompts[1], /Previous attempt.*selection mismatch: directionId/);
  assert.match(prompts[2], /Previous attempt.*firstVersionSkills missing addInteractivity, manageState/);
  assert.doesNotMatch(prompts[2], /selection mismatch/);
  for (const { arguments: [, request] } of mock.calls) {
    assert.equal(request.signal, mock.calls[0].arguments[1].signal);
    const { messages } = JSON.parse(request.body);
    const input = JSON.parse(messages[1].content);
    assert.equal(input.selection.conceptId, concept.id);
    assert.equal(input.selection.payoff, concept.payoff);
    assert.deepEqual(input.selection.direction, selection.direction);
    assert.match(messages[0].content, /"conceptId": "my-starting-five"/);
    assert.match(messages[0].content, /"directionId": "cap-repair"/);
    assert.ok(messages[0].content.includes(JSON.stringify(input.scope.requiredSkills)));
    assert.deepEqual(input.scope.requiredSkills, guided.firstVersionSkills);
    assert.doesNotMatch(messages[0].content, /theodinproject|roadmap.sh/);
  }
});

test("guided weekend demo keeps edge cases in firstVersion and retries a 29-word demo safely", async context => {
  setTestKey(context, "test-key");
  const game = concepts.find(c => c.id === "pc-or-pass");
  const direction = game.directions[0];
  const profile = { ...guidedProfile, timeBudget: "weekend", interest: "gaming" };
  const valid = {
    ...modelBrief, conceptId: game.id, directionId: direction.id, firstVersionSkills: direction.requiredSkills,
    firstVersion: "Use JavaScript to compare cost per hour to a target and reject zero hours.",
    demoTarget: "For a ₱900 game, change 30 hours to 15 and see ₱30/hour become ₱60/hour, above the ₱40 target.",
  };
  const model = mockModel(context, valid);
  model.mockImplementationOnce(async () => modelResponse({ ...valid, demoTarget: "private ".repeat(29) }));
  const result = await recommendProject(profile, [], { selection: { concept: game, direction } });
  assert.equal(result.brief.demoTarget, valid.demoTarget);
  assert.equal(model.callCount(), 2);
  const [first, retry] = model.calls.map(call => JSON.parse(call.arguments[1].body).messages[0].content);
  assert.match(first, /demoTarget.*one change.*20 words/);
  assert.match(first, /edge cases.*firstVersion/);
  assert.match(retry, /demoTarget has 29 words \(max 28\)/);
  assert.doesNotMatch(retry, /private private/);
});

test("rejects a wrong concept and a renamed recent workflow", async context => {
  setTestKey(context, "test-key");
  const attempts = [{ ...guided, firstVersion: "Use JavaScript for a lineup.", conceptId: "other" }, guided, guided];
  context.mock.method(globalThis, "fetch", async () => modelResponse(attempts.shift()));
  await assert.rejects(recommendProject(guidedProfile, ["Other title\n" + modelBrief.firstVersion], { selection }), /repeated/);
  assert.equal(attempts.length, 0);
});

test("preview reports validation failures without retrying or returning rejected text", async context => {
  setTestKey(context, "test-key");
  const attempts = [{ ...guided, directionId: "wrong" }, { ...guided, title: "" }, { ...guided, firstVersionSkills: [] }];
  const mock = context.mock.method(globalThis, "fetch", async () => modelResponse(attempts.shift())).mock;
  for (const reason of ["selection mismatch", "invalid fields", "outside scope"]) {
    await assert.rejects(recommendProject(guidedProfile, [], { selection, maxAttempts: 1 }), new RegExp(reason));
  }
  assert.equal(mock.callCount(), 3);
});

test("preview names the rejected field or constraint without echoing generated data", async context => {
  setTestKey(context, "test-key");
  const cases = [
    [{ conceptId: "private" }, /selection mismatch.*conceptId/],
    [{ directionId: undefined }, /selection mismatch.*directionId/],
    [{ firstTask: "private".repeat(26) }, /invalid fields.*firstTask.*182.*180/],
    [{ realLifeExample: undefined }, /invalid fields.*realLifeExample/],
    [{ demoTarget: undefined }, /invalid fields.*demoTarget/],
    [{ firstVersionSkills: ["buildWebPage"] }, /outside scope.*addInteractivity.*manageState/],
    [{ firstVersionSkills: [...guided.firstVersionSkills, "private"] }, /outside scope.*disallowed/],
    [{ firstVersion: "private" }, /outside scope.*firstVersion.*JavaScript/],
  ];
  const mock = context.mock.method(globalThis, "fetch", async () => modelResponse(guided)).mock;
  for (const [fields, reason] of cases) {
    mock.mockImplementationOnce(async () => modelResponse({ ...guided, ...fields }));
    await assert.rejects(recommendProject(guidedProfile, [], { selection, maxAttempts: 1 }), error => {
      assert.match(error.message, reason);
      assert.doesNotMatch(error.message, /private/);
      return true;
    });
  }
  assert.equal(mock.callCount(), cases.length);
});

test("guided provider failures respect the original deadline", async context => {
  setTestKey(context, "test-key");
  const controller = new AbortController();
  context.mock.method(AbortSignal, "timeout", ms => {
    assert.equal(ms, 25000);
    return controller.signal;
  });
  const mock = context.mock.method(globalThis, "fetch", async () => {
    controller.abort(new DOMException("Expired", "TimeoutError"));
    throw new Error("provider failed");
  }).mock;
  await assert.rejects(recommendProject(guidedProfile, [], { selection }), { name: "TimeoutError" });
  assert.equal(mock.callCount(), 1);
});

test("HTTP profile cannot enable draft selection", async context => {
  setTestKey(context, "test-key");
  const mock = mockModel(context, modelBrief);
  const { profile } = validateProfile({ ...weekendProfile, selection });
  await recommendProject(profile);
  const { messages } = JSON.parse(mock.calls[0].arguments[1].body);
  assert.equal(JSON.parse(messages[1].content).selection, undefined);
});

test("sends the profile, scope, and recent ideas to DeepSeek", async context => {
  setTestKey(context, "test-key");
  const model = mockModel(context, modelBrief);
  const longerProfile = {
    ...weekendProfile,
    skills: { ...weekendProfile.skills, buildApi: "independent", saveToDatabase: "independent" },
    challengePreference: "bigger-challenge",
    interest: "gaming",
    timeBudget: "month-or-more",
  };

  assert.deepEqual(await recommendProject(weekendProfile), { source: "deepseek", brief: modelBrief });
  const recentIdeas = ["Passing Lane Puzzle\nCompare three passes against a defender."];
  await recommendProject(longerProfile, recentIdeas);
  assert.equal(model.callCount(), 2);
  const requests = model.calls.map(({ arguments: [, request] }) => JSON.parse(request.body));
  assert.doesNotMatch(requests[0].messages[0].content, /basketball scoreboard/i);
  const inputs = requests.map(request => JSON.parse(request.messages[1].content));
  assert.equal(inputs[0].recentIdeas, undefined);
  assert.deepEqual(inputs[1].recentIdeas, recentIdeas);
  assert.deepEqual(inputs[0].profile, { ...weekendProfile, interest: "basketball" });
  assert.deepEqual(inputs[1].profile, longerProfile);
  assert.equal(inputs[1].scope.framework, null);
  assert.deepEqual(inputs[1].scope.allowedSkills, ["buildWebPage", "addInteractivity", "manageState"]);
  assert.deepEqual(inputs[0].scope.allowedSkills, ["buildWebPage", "addInteractivity", "useApi"]);
  assert.deepEqual(inputs[0].scope.requiredSkills, ["buildWebPage", "useApi"]);
  assert.equal(inputs[0].scope.learningSkill, "useApi");
  assert.equal(inputs[1].scope.learningSkill, null);
  assert.match(inputs[1].scope.guidance, /polish/i);
});

test("all challenge preferences respect a page-only scope", async context => {
  setTestKey(context, "test-key");
  const model = mockModel(context, visualBrief);
  const skills = { ...weekendProfile.skills, buildWebPage: "with-help", useApi: "independent" };
  const profile = { ...weekendProfile, skills, timeBudget: "month-or-more" };

  await recommendProject({ ...profile, challengePreference: "use-what-i-know" });
  await recommendProject({ ...profile, challengePreference: "learn-one-skill" });
  await recommendProject({ ...profile, challengePreference: "bigger-challenge" });

  const inputs = model.calls.map(({ arguments: [, request] }) => {
    const { messages } = JSON.parse(request.body);
    return JSON.parse(messages[1].content);
  });
  for (const { scope } of inputs) {
    assert.equal(scope.framework, null);
    assert.match(scope.guidance, /HTML and CSS/);
    assert.doesNotMatch(scope.guidance, /working action|complete workflow|failure case/);
    assert.deepEqual(scope.allowedSkills, ["buildWebPage"]);
    assert.deepEqual(scope.requiredSkills, ["buildWebPage"]);
  }
  const [familiar, learning, bigger] = inputs.map(({ scope }) => scope);
  assert.equal(familiar.learningSkill, null);
  assert.equal(learning.learningSkill, "buildWebPage");
  assert.equal(bigger.learningSkill, null);
});

test("retries a brief with an overlong field within the same deadline", async context => {
  setTestKey(context, "test-key");
  const model = mockModel(context, modelBrief);
  model.mockImplementationOnce(async () => modelResponse({ ...modelBrief, firstVersionSkills: ["buildWebPage", "useApi"], practiceNext: "x".repeat(251) }));

  assert.deepEqual(await recommendProject(weekendProfile), { source: "deepseek", brief: modelBrief });
  assert.equal(model.callCount(), 2);
  assert.equal(model.calls[0].arguments[1].signal, model.calls[1].arguments[1].signal);
});

test("retries a weekend brief that turns its short demo into multiple tasks", async context => {
  setTestKey(context, "test-key");
  const model = mockModel(context, modelBrief);
  model.mockImplementationOnce(async () => modelResponse({
    ...modelBrief,
    firstVersionSkills: ["buildWebPage", "useApi"],
    demoTarget: "Show the totals for a set of five shots from a short practice session. Then show a different set with no makes and check that the totals reflect all the misses.",
  }));

  assert.deepEqual(await recommendProject(weekendProfile), { source: "deepseek", brief: modelBrief });
  assert.equal(model.callCount(), 2);
});

test("accepts the small field overruns seen in live recommendations", async context => {
  setTestKey(context, "test-key");
  const brief = { ...modelBrief, practiceNext: "x".repeat(210), stretchFeature: "x".repeat(252) };
  const model = mockModel(context, brief);

  assert.deepEqual(await recommendProject(weekendProfile), { source: "deepseek", brief });
  assert.equal(model.callCount(), 1);
});

test("recovers from a temporary provider error followed by an empty reply within the same deadline", async context => {
  setTestKey(context, "test-key");
  const model = mockModel(context, modelBrief);
  model.mockImplementationOnce(async () => new Response(null, { status: 503 }));
  model.mockImplementationOnce(async () => Response.json({
    choices: [{ finish_reason: "stop", message: { content: "   " } }],
  }), 1);

  assert.deepEqual(await recommendProject(weekendProfile), { source: "deepseek", brief: modelBrief });
  assert.equal(model.callCount(), 3);
  assert.equal(model.calls[0].arguments[1].signal, model.calls[1].arguments[1].signal);
  assert.equal(model.calls[0].arguments[1].signal, model.calls[2].arguments[1].signal);
});

test("reports a rejected API key without retrying", async context => {
  setTestKey(context, "test-key");
  const { mock } = context.mock.method(globalThis, "fetch", async () => new Response(null, { status: 401 }));

  await assert.rejects(recommendProject(weekendProfile), /HTTP 401/);
  assert.equal(mock.callCount(), 1);
});

test("reports unavailable generation without a key or a catalog response", async context => {
  setTestKey(context);
  const model = mockModel(context, modelBrief);
  const response = {
    status: context.mock.fn(() => response),
    json: context.mock.fn(),
    set: context.mock.fn(() => response),
  };

  await createRecommendation({ body: guidedProfile }, response);

  assert.equal(model.callCount(), 0);
  assert.deepEqual(response.status.mock.calls[0].arguments, [503]);
  assert.deepEqual(response.json.mock.calls[0].arguments, [{ error: "Project suggestions are temporarily unavailable. Try again later." }]);
});

test("keeps older briefs valid and retries generated briefs missing the scenario", async context => {
  setTestKey(context, "test-key");
  const model = mockModel(context, modelBrief);
  const { realLifeExample, firstTask, demoTarget, ...olderBrief } = modelBrief;
  assert.deepEqual(validateBrief(olderBrief), olderBrief);
  const briefWithOldAdvice = { ...modelBrief, portfolioProof: "Record a demo for employers." };
  assert.deepEqual(validateBrief(briefWithOldAdvice), briefWithOldAdvice);
  assert.equal(validateBrief({ ...olderBrief, firstTask }), null);
  assert.equal(validateBrief({ ...olderBrief, firstTask: " ", demoTarget }), null);
  assert.deepEqual(validateBrief({ ...olderBrief, firstTask: ` ${firstTask} `, demoTarget }), { ...olderBrief, firstTask, demoTarget });
  assert.equal(validateBrief({ ...olderBrief, realLifeExample: realLifeExample.repeat(4) }), null);
  model.mockImplementationOnce(async () => modelResponse({ ...olderBrief, firstTask, demoTarget, firstVersionSkills: ["buildWebPage", "useApi"] }));
  assert.deepEqual(await recommendProject(weekendProfile), { source: "deepseek", brief: modelBrief });
  assert.equal(model.callCount(), 2);
});

test("retries disallowed skills and direct repeats without returning model metadata", async context => {
  setTestKey(context, "test-key");
  const validSkills = ["buildWebPage", "useApi"];
  const model = mockModel(context, modelBrief);
  model.mockImplementationOnce(async () => modelResponse({ ...modelBrief, firstVersionSkills: [...validSkills, "saveToDatabase"] }));
  model.mockImplementationOnce(async () => modelResponse({ ...modelBrief, title: "RALLY COUNTER!", firstVersionSkills: validSkills }), 1);
  const recents = ["Rally Counter\nCount successful rallies on a practice screen."];

  assert.deepEqual(await recommendProject(weekendProfile, recents), { source: "deepseek", brief: modelBrief });
  assert.equal(model.callCount(), 3);
  assert.equal(new Set(model.calls.map(call => call.arguments[1].signal)).size, 1);
});

test("rejects output when the model skips the selected learning skill or repeats the workflow under a new title", async context => {
  setTestKey(context, "test-key");
  const model = mockModel(context, { ...modelBrief, firstVersionSkills: ["buildWebPage"] });
  model.mockImplementationOnce(async () => modelResponse({ ...modelBrief, firstVersionSkills: ["buildWebPage", "useApi", "useApi"] }));
  model.mockImplementationOnce(async () => modelResponse({ ...modelBrief, firstVersionSkills: ["buildWebPage", "useApi"] }), 1);

  await assert.rejects(recommendProject(weekendProfile, [`An old title\n${modelBrief.firstVersion}`]), /out-of-scope, or repeated/);
  assert.equal(model.callCount(), 3);
});

test("retries a static or framework brief for a vanilla JavaScript learner", async context => {
  setTestKey(context, "test-key");
  const interactiveBrief = {
    ...modelBrief,
    title: "Free Throw Form Guide",
    realLifeExample: "A new player can compare two sample free-throw stances.",
    firstVersion: "Use JavaScript to choose a free-throw stance and highlight the front foot on the diagram.",
    firstTask: "Draw one sample stance and label the front foot.",
    demoTarget: "Select the first stance and show where the front foot points.",
    practiceNext: "Practice updating the diagram after the stance changes.",
  };
  const model = mockModel(context, interactiveBrief);
  model.mockImplementationOnce(async () => modelResponse({
    ...interactiveBrief,
    firstVersion: "Build a static page with two free-throw diagrams.",
    firstVersionSkills: ["buildWebPage"],
  }));
  model.mockImplementationOnce(async () => modelResponse({
    ...interactiveBrief,
    firstVersion: "Use React and JavaScript to choose a free-throw stance and update a diagram.",
    firstVersionSkills: ["buildWebPage"],
  }), 1);
  const profile = { ...weekendProfile, challengePreference:"use-what-i-know" };

  assert.deepEqual(await recommendProject(profile), { source: "deepseek", brief: interactiveBrief });
  assert.equal(model.callCount(), 3);
});

test("raises the token budget only after a length cutoff", async context => {
  const model = mockModel(context, modelBrief);
  model.mockImplementationOnce(async () => Response.json({
    choices: [{ finish_reason: "length", message: { content: "{" } }],
  }));
  await recommendProject(weekendProfile);
  assert.deepEqual(model.calls.map(call => JSON.parse(call.arguments[1].body).max_tokens), [2048, 4096]);
});

test("rejects incomplete model output after both retries", async context => {
  setTestKey(context, "test-key");
  const model = mockModel(context, { title: modelBrief.title });
  await assert.rejects(recommendProject(weekendProfile), /incomplete/);
  assert.equal(model.callCount(), 3);
});

test("preserves the timeout when the provider deadline expires", async context => {
  setTestKey(context, "test-key");
  const deadline = new AbortController();
  context.mock.method(AbortSignal, "timeout", () => deadline.signal);
  const { mock } = context.mock.method(globalThis, "fetch", async () => {
    deadline.abort(new DOMException("Test deadline expired", "TimeoutError"));
    deadline.signal.throwIfAborted();
  });

  await assert.rejects(recommendProject(weekendProfile), { name: "TimeoutError" });
  assert.equal(mock.callCount(), 1);
});

test("offers a retry from the recommendation handler after three provider failures", async context => {
  setTestKey(context, "test-key");
  const { mock } = context.mock.method(globalThis, "fetch", async () => new Response(null, { status: 503 }));
  const response = {
    set: context.mock.fn(() => response),
    status: context.mock.fn(() => response),
    json: context.mock.fn(),
  };
  await createRecommendation({ body: guidedProfile }, response);

  assert.deepEqual(response.status.mock.calls[0].arguments, [502]);
  assert.deepEqual(response.json.mock.calls[0].arguments, [{ error: "Could not generate a project idea. Try again." }]);
  assert.equal(mock.callCount(), 3);
});

async function post(body) {
  const response = {
    code: 200, set() { return this; },
    status(code) { this.code = code; return this; },
    json(data) { this.data = data; },
  };
  await createRecommendation({ body }, response);
  return response;
}

const cap = { conceptId: "my-starting-five", directionId: "cap-repair" };
const swap = { conceptId: "draft-night", directionId: "late-swap" };

test("v2 validates visible claims across optional fields and keeps the same selected scope on retry", async t => {
  setTestKey(t,"test");
  const profile = {assessmentVersion:2,level:"advanced",interest:"sports",timeBudget:"month-or-more",
    skills:{relatedData:"new",permissions:"with-help",realtime:"new"}};
  const calls = [];
  t.mock.method(globalThis,"fetch",async (_, request) => {
    const {messages} = JSON.parse(request.body);
    const {scope,selection} = JSON.parse(messages[1].content);
    calls.push({scope,selection,prompt:messages[0].content});
    return modelResponse({ ...modelBrief, conceptId:selection.conceptId,directionId:selection.direction.id,
      firstVersion:"JavaScript — Correct a shot using your own API and database.",
      firstVersionSkills:scope.requiredSkills, practiceNext:"Keep the stored correction after reload.",
      demoTarget:"Correct the last three to two. Reload to see 80–80.",
      stretchFeature:["Update another device instantly.","Only signed-in organizers can edit results.","Highlight the corrected play."][calls.length-1] });
  });
  assert.equal((await post({...profile,experienceLevel:"expert"})).code,400);
  assert.equal(calls.length,0);
  const response = await post(profile);
  assert.equal(response.code,200);
  assert.equal(response.data.brief.stretchFeature,"Highlight the corrected play.");
  assert.match(response.data.brief.demoTarget,/sample|simulated/i);
  assert.match(calls[1].prompt,/Previous attempt.*real.time/i);
  assert.match(calls[2].prompt,/Previous attempt.*permission/i);
  for (const call of calls) {
    assert.deepEqual(call.selection,calls[0].selection);
    assert.ok(!call.scope.allowedSkills.includes("useApi"));
    assert.doesNotMatch(call.prompt,/skip scorekeeping/i);
  }
});

test("adaptive guided starters require exact text, no hidden script or independent skill", async t => {
  setTestKey(t,"test");
  const profile = {assessmentVersion:2, level:"beginner",interest:"gaming",timeBudget:"weekend",framework:"react",
    skills:{buildWebPage:"new",addInteractivity:"independent",updateData:"independent"}};
  let attempts = 0;
  t.mock.method(globalThis,"fetch",async (_, request) => {
    const {messages} = JSON.parse(request.body);
    const {scope,selection} = JSON.parse(messages[1].content);
    assert.deepEqual(scope.allowedSkills,[]);
    attempts++;
    return modelResponse({...visualBrief,conceptId:selection.conceptId,directionId:selection.direction.id,
      firstTask:attempts === 1 ? "Add a heading." : 'Add the heading "Glass Wyrm".',
      firstVersion:"HTML and CSS — Make the sample warning red.",
      stretchFeature:attempts === 2 ? "Use a dropdown." : "Try a darker red.", firstVersionSkills:[]});
  });
  const selection = require("../services/adaptiveMatcher").selectAdaptive(profile, [], []);
  const result = await recommendProject(profile, [], { selection });
  assert.equal(attempts,3);
  assert.equal(result.mode,"starter");
});

test("invalid profiles and fully depleted pools skip the provider", async t => {
  setTestKey(t, "test");
  const model = mockModel(t, {...modelBrief,firstVersion:"JavaScript — Pick a shot to see a sample outcome.",firstVersionSkills:["buildWebPage","addInteractivity"]});
  assert.equal((await post({})).code, 400);
  assert.equal(model.callCount(), 0);
  const seen = [cap, swap];
  for (let i=0; i<3; i++) {
    const {code, data} = await post({ ...guidedProfile, seen });
    assert.equal(code, 200);
    assert.equal(data.conceptId, "inspired-sports");
    assert.ok(!seen.some(pair => pair.directionId === data.directionId));
    seen.push({conceptId:data.conceptId, directionId:data.directionId});
  }
  const empty = await post({ ...guidedProfile, seen });
  assert.equal(empty.code, 409);
  assert.equal(empty.data.code, "EXHAUSTED");
  assert.equal(model.callCount(), 3);
});

test("weekend Basketball with clicks keeps React and draws only from reviewed Basketball references", async t => {
  setTestKey(t, "test");
  const model = mockModel(t, {...modelBrief, firstVersion:"React — Pick a shot to see its point value.",
    firstVersionSkills:["buildWebPage","addInteractivity"], ...swap});
  const {code,data} = await post({...guidedProfile, framework:"react", timeBudget:"weekend", inspiration:{format:"fake"}});
  assert.equal(code, 200);
  assert.equal(data.conceptId,"inspired-sports");
  assert.notEqual(data.directionId,swap.directionId);
  const {messages}=JSON.parse(model.calls[0].arguments[1].body);
  const input=JSON.parse(messages[1].content);
  assert.equal(input.selection, undefined);
  assert.equal(input.scope.framework,"React");
  assert.ok(input.scope.requiredSkills.includes("addInteractivity"));
  assert.deepEqual(input.inspiration.references, concepts.filter(c=>c.status==="approved" && c.interest==="sports").map(c=>c.payoff));
  assert.doesNotMatch(JSON.stringify(input.inspiration), /fake|initial-split|last-possession/);
});

test("a React preference cannot force scripting into a first page, including retries", async t => {
  setTestKey(t, "test");
  const model = mockModel(t, visualBrief);
  for (const [index, firstVersion] of ["React — Build a score counter.", "HTML and CSS — Click to update the score."].entries()) {
    model.mockImplementationOnce(async () => modelResponse({...visualBrief, firstVersion, firstVersionSkills:["buildWebPage"]}),index);
  }
  const skills = Object.fromEntries(Object.keys(guidedProfile.skills).map(k=>[k,"new"]));
  const {code,data} = await post({skills,interest:"sports",framework:"react",timeBudget:"weekend"});
  assert.equal(code,200);
  assert.equal(data.mode,"starter");
  assert.deepEqual(data.brief,visualBrief);
  assert.equal(model.callCount(),3);
  const inputs=model.calls.map(call=>JSON.parse(JSON.parse(call.arguments[1].body).messages[1].content));
  for (const input of inputs) {
    assert.deepEqual(input.scope.allowedSkills,["buildWebPage"]);
    assert.equal(input.scope.framework,null);
    assert.equal(input.profile.framework,"none");
    assert.deepEqual(input.inspiration,inputs[0].inspiration);
  }
});

test("independent page builders get visual inspiration and renamed repeats are retried", async t => {
  setTestKey(t, "test");
  const model = mockModel(t,visualBrief);
  const older = "HTML and CSS — Show an arena map.";
  model.mockImplementationOnce(async()=>modelResponse({...visualBrief, firstVersion:older, firstVersionSkills:["buildWebPage"]}));
  const {data}=await post({...guidedProfile, skills:{...guidedProfile.skills,addInteractivity:"with-help"},recentIdeas:["Map\n"+older]});
  assert.equal(data.mode,"inspired");
  assert.equal(data.brief.firstVersion,visualBrief.firstVersion);
  assert.equal(model.callCount(),2);
});

test("inspired ideas retry seat reservations and undeclared backend work in the same scope", async t => {
  setTestKey(t,"test");
  const valid = {
    ...modelBrief, title: "Find the Open Teammate",
    firstVersion: "JavaScript — Pick a spot on the court to reveal who has an open shot.",
    firstVersionSkills: ["buildWebPage","addInteractivity"],
  };
  const model = mockModel(t,valid);
  model.mockImplementationOnce(async()=>modelResponse({...valid, title:"Courtside Seat Picker"}));
  model.mockImplementationOnce(async()=>modelResponse({...valid, firstVersion:"JavaScript — Save each pass in a database."}),1);
  const result = await post({...guidedProfile, timeBudget:"weekend"});
  assert.equal(result.data.brief.title,valid.title);
  assert.equal(result.data.brief.firstVersion,valid.firstVersion);
  assert.equal(model.callCount(),3);
});

test("HTTP selects only reviewed ideas, ignores supplied selection and keeps IDs outside the brief", async t => {
  setTestKey(t, "test");
  const model = mockModel(t, guided);
  const result = await post({ ...guidedProfile, selection: swap, seen: [null, swap, {conceptId:cap.conceptId,directionId:"fake"}] });
  assert.equal(result.code, 200);
  assert.deepEqual(result.data, { source:"deepseek", brief:modelBrief, ...cap });
  const input = JSON.parse(JSON.parse(model.calls[0].arguments[1].body).messages[1].content);
  assert.equal(input.selection.direction.id, cap.directionId);
  assert.equal(input.profile.seen, undefined);
});

test("HTTP maps guided timeouts to 504", async t => {
  setTestKey(t, "test");
  t.mock.method(AbortSignal, "timeout", () => AbortSignal.abort(new DOMException("timeout","TimeoutError")));
  assert.equal((await post(guidedProfile)).code, 504);
});

test("the seven answers determine scope even without a framework or challenge choice", async context => {
  setTestKey(context, "test-key");
  const skills = Object.fromEntries(Object.keys(weekendProfile.skills).map(key => [key, "independent"]));
  async function scopeFor(overrides) {
    const { profile } = validateProfile({ skills: { ...skills, ...overrides }, interest: "gaming", timeBudget: "month-or-more" });
    return require("../services/recommendationService").getProjectScope(profile);
  }
  assert.deepEqual((await scopeFor({ addInteractivity: "new" })).allowedSkills, ["buildWebPage"]);
  const limited = await scopeFor({ manageState: "with-help", addSignIn: "new" });
  assert.ok(!limited.allowedSkills.includes("manageState"));
  assert.ok(!limited.allowedSkills.includes("addSignIn"));
  assert.ok(limited.allowedSkills.includes("saveToDatabase"));
  const complete = await scopeFor({});
  assert.ok(complete.allowedSkills.includes("manageState"));
  assert.ok(complete.allowedSkills.includes("addSignIn"));
});
