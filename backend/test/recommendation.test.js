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
    deployApp: "new",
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
  portfolioProof: "Record the shot totals updating and explain the data flow in the README.",
  practiceNext: "Save the shot log in browser storage.",
  stretchFeature: "Add a shooting percentage chart.",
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

test("validates all six ratings and passes only the profile fields to the service", () => {
  const profileWithExtras = { ...weekendProfile, email: "guest@example.com" };
  assert.deepEqual(validateProfile(profileWithExtras), { profile: weekendProfile });
  const travelProfile = { ...weekendProfile, interest: "travel" };
  assert.deepEqual(validateProfile(travelProfile), { profile: travelProfile });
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
  const profile = { ...weekendProfile, framework: "svelte", interest: "campus-life", timeBudget: "few-weeks" };
  assert.deepEqual(await recommendProject(profile), { source: "deepseek", brief });
  const { messages } = JSON.parse(model.calls[0].arguments[1].body);
  const { scope } = JSON.parse(messages[1].content);

  assert.equal(scope.framework, "Svelte");
  assert.match(scope.guidance, /complete workflow/i);
  assert.match(messages[0].content, /portfolioProof/);
});

test("offers a database-backed capstone when the learner knows the stack and wants a bigger month project", async context => {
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
  assert.deepEqual(scope.allowedSkills, ["buildWebPage", "useApi", "buildApi", "saveToDatabase"]);
  assert.deepEqual(scope.requiredSkills, ["buildWebPage", "useApi", "buildApi", "saveToDatabase"]);
  assert.match(messages[0].content, /every ID from scope\.requiredSkills/);
});

test("gives DeepSeek practical references without preselecting the recommended project", async context => {
  setTestKey(context, "test-key");
  const model = mockModel(context, modelBrief);
  const profile = { ...weekendProfile, interest: "movies-tv" };
  const { source, brief } = await recommendProject(profile);
  const { messages } = JSON.parse(model.calls[0].arguments[1].body);
  const input = JSON.parse(messages[1].content);

  assert.equal(source, "deepseek");
  assert.equal(brief.title, modelBrief.title);
  assert.equal(input.profile.interest, "movies and TV");
  assert.equal(Object.hasOwn(input, "projectSeed"), false);
  assert.match(messages[0].content, /theodinproject\.com/);
  assert.match(messages[0].content, /roadmap\.sh/);
  assert.match(messages[0].content, /recurring problem/i);
});

test("sends the profile, scope, and recent ideas to DeepSeek", async context => {
  setTestKey(context, "test-key");
  const model = mockModel(context, modelBrief);
  const longerProfile = {
    ...weekendProfile,
    skills: { ...weekendProfile.skills, buildApi: "independent", saveToDatabase: "independent" },
    challengePreference: "bigger-challenge",
    interest: "civic-tech",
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
  assert.deepEqual(inputs[0].profile, weekendProfile);
  assert.deepEqual(inputs[1].profile, { ...longerProfile, interest: "community" });
  assert.equal(inputs[1].scope.framework, null);
  assert.deepEqual(inputs[1].scope.allowedSkills, ["buildWebPage"]);
  assert.deepEqual(inputs[0].scope.allowedSkills, ["buildWebPage", "useApi"]);
  assert.deepEqual(inputs[0].scope.requiredSkills, ["buildWebPage", "useApi"]);
  assert.equal(inputs[0].scope.learningSkill, "useApi");
  assert.equal(inputs[1].scope.learningSkill, null);
  assert.match(inputs[1].scope.guidance, /polish/i);
});

test("keeps all three challenge preferences approachable for new JavaScript learners", async context => {
  setTestKey(context, "test-key");
  const model = mockModel(context, modelBrief);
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
    assert.match(scope.guidance, /plain HTML, CSS, and JavaScript/);
    assert.deepEqual(scope.allowedSkills, ["buildWebPage"]);
    assert.deepEqual(scope.requiredSkills, ["buildWebPage"]);
  }
  const [familiar, learning, bigger] = inputs.map(({ scope }) => scope);
  assert.match(familiar.guidance, /familiar/i);
  assert.equal(familiar.learningSkill, null);
  assert.equal(learning.learningSkill, "buildWebPage");
  assert.match(bigger.guidance, /one meaningful rule or tradeoff/i);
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

  await createRecommendation({ body: weekendProfile }, response);

  assert.equal(model.callCount(), 0);
  assert.deepEqual(response.status.mock.calls[0].arguments, [503]);
  assert.deepEqual(response.json.mock.calls[0].arguments, [{ error: "Project suggestions are temporarily unavailable. Try again later." }]);
});

test("keeps older briefs valid and retries generated briefs missing the scenario or portfolio proof", async context => {
  setTestKey(context, "test-key");
  const model = mockModel(context, modelBrief);
  const { realLifeExample, firstTask, demoTarget, portfolioProof, ...olderBrief } = modelBrief;
  assert.deepEqual(validateBrief(olderBrief), olderBrief);
  assert.equal(validateBrief({ ...olderBrief, firstTask }), null);
  assert.equal(validateBrief({ ...olderBrief, firstTask: " ", demoTarget }), null);
  assert.deepEqual(validateBrief({ ...olderBrief, firstTask: ` ${firstTask} `, demoTarget }), { ...olderBrief, firstTask, demoTarget });
  assert.equal(validateBrief({ ...olderBrief, realLifeExample: realLifeExample.repeat(4) }), null);
  model.mockImplementationOnce(async () => modelResponse({ ...olderBrief, firstTask, demoTarget, firstVersionSkills: ["buildWebPage", "useApi"] }));
  model.mockImplementationOnce(async () => modelResponse({
    ...olderBrief, realLifeExample, firstTask, demoTarget, firstVersionSkills: ["buildWebPage", "useApi"],
  }), 1);

  assert.deepEqual(await recommendProject(weekendProfile), { source: "deepseek", brief: modelBrief });
  assert.equal(model.callCount(), 3);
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
  const profile = { ...weekendProfile, skills: { ...weekendProfile.skills, buildWebPage: "new" } };

  assert.deepEqual(await recommendProject(profile), { source: "deepseek", brief: interactiveBrief });
  assert.equal(model.callCount(), 3);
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
  await createRecommendation({ body: weekendProfile }, response);

  assert.deepEqual(response.status.mock.calls[0].arguments, [502]);
  assert.deepEqual(response.json.mock.calls[0].arguments, [{ error: "Could not generate a project idea. Try again." }]);
  assert.equal(mock.callCount(), 3);
});
