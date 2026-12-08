# Knove Pilot Readiness Implementation Plan

> **For agentic workers:** Use `superpowers:subagent-driven-development` for authorized delegation or `superpowers:executing-plans` to implement the tasks in your own session. Check off steps as you verify them.

**Goal** — Help recent IT and CS graduates choose a project that fits their skills and available time, start it with a concrete task, and return to the saved brief.

**Architecture** — Keep the existing React quiz and Express API. The API owns scope and the brief contract for both DeepSeek and curated starter ideas. The same brief component renders new and saved results. MongoDB and the active sign-in session govern which projects a user can access.

**Tech stack** — React, Vite, CSS, Express, MongoDB, DeepSeek, and Node’s test runner.

**Spec** — Read [Product and behavior spec](#product-and-behavior-spec) in this file before taking a task. The existing audience and workflow are documented in the [README](../../../README.md).

## Global constraints

- Run the existing stack on Node 24 for this handoff. The checkout was verified with Node 24.11.0.
- Keep both quiz paths and the existing hash routes, interest IDs, skill ratings, time budgets, and backward-compatible `experienceLevel` requests.
- Keep one recommendation per request, guest access, `source: "sample" | "deepseek"`, and all current save and status endpoints.
- Keep older saved briefs and in-tab results readable. Add optional fields to storage. Require them when generating new briefs.
- Use the existing packages and test runner. Keep provider tests offline and use disposable accounts for browser checks.

## Product and behavior spec

**Proposed pilot scope.** The audit established the three gaps this plan addresses. The exact time tiers, field names and limits, save-feedback behavior, and five-person pilot below are implementation choices for the handoff. Keep the audience focused on recent IT and CS grads looking for a web project they can demo.

### Recommendation fit

Use a shared scope policy for both recommendation sources. Time changes the work in the first version and its demo target. A longer budget can deepen the same workflow, including when a learner is only ready for HTML and CSS.

| Quiz answer | First version | Demo target |
| --- | --- | --- |
| `weekend` | One screen, one activity, and one focused set of examples. A read-only API is allowed when the learner knows or is explicitly practicing that skill. | Demonstrate the core activity with one worked case. |
| `few-weeks` | One complete workflow plus a meaningful contrasting case. Add relevant technology only where the skill policy allows it. | Demonstrate the normal case and what changes in the contrasting case. |
| `month-or-more` | One complete workflow with a contrasting case and a defined polish pass. A prepared learner may incorporate one related use of a server, database, sign-in, or deployment. | Demonstrate both cases and confirm readable layout on a narrow screen and keyboard access wherever there are controls. Include the selected technical behavior if it is in the first version. |

- A learner who rated `buildWebPage` as `new` or `with-help` gets HTML, CSS, and native HTML controls at every time tier. Starter content adds examples and polish within that boundary.
- `use-what-i-know` builds with familiar skills. `learn-one-skill` teaches one eligible skill in the workflow. `bigger-challenge` deepens the workflow within the time and skill limits. When there is no eligible new skill, use familiar tools and name one small technique to practice.
- Retain the starter catalog and recent-idea behavior. The starter path must make sense on its own when the API key is absent or the provider fails.
- Validate the model’s declared skill usage against the scope. The declaration cannot guarantee that its prose matches, so review example briefs for coherence before the pilot.

### Actionable briefs

Each new recommendation adds `firstTask` and `demoTarget` to the existing brief. Both are plain text. `firstTask` is one concrete action the learner can take before building the full workflow. `demoTarget` describes what they can show on screen and how they will know it works. Both are part of the first version. The stretch feature stays optional. The initial task and demo target travel with the brief when saved.

For the existing basketball idea, a static weekend brief could start with “Lay out the two team names and scores in HTML.” The demo could say “Show a 10–10 example and a 12–10 example, then explain why only the second score ends the game.” A prepared learner’s month-long brief could record a completed game and show that it still appears after a reload, as well as demonstrating the close-score case.

### Saving and returning

A successful save gives immediate feedback on the result screen. Revisiting or reloading the result offers the existing save action again. The server already treats an identical brief saved by the same account as the same project and preserves its status. The project library reflects the signed-in account. Quiz progress and the brief can still resume from tab storage. Start over asks before discarding a result whenever the current view lacks a successful save confirmation.

### Pilot outcome

An invited tester can complete either quiz path, explain why the brief fits, identify what to build first, and save and reopen it. Use five intended users for a first round. Observe whether each can name the first task without prompting, then follow up after 48 hours to see who started and what blocked the others. Use that evidence to choose the next iteration.

## Review focus

- An old brief with neither new field keeps its original shape and identity. Task 1 checks validation and repeated saves.
- A month-long beginner briefly described by advanced self-ratings still gets HTML and CSS only. Task 2 checks the scope and fallback output.
- A provider returns complete text with an out-of-scope skill. Task 2 checks retry, fallback, and preservation of the shared deadline.
- A guest reloads a result created before the change. Task 3 checks that the old result still renders and its existing actions work.
- The active account changes in one tab, or a save fails after sign-in. Tasks 4 and 5 check that the result offers a retry and that the library belongs to the active account.

## Task ownership and integration order

| Task | Owns | Depends on |
| --- | --- | --- |
| 1. Brief contract and storage | `backend/models/projectBrief.js`, new backend contract and storage tests | Existing API and storage behavior |
| 2. Scope and generation | The three recommendation services and `backend/test/recommendation.test.js` | Task 1 |
| 3. Brief presentation | `frontend/src/components/ProjectBrief.jsx` and its existing styles if needed | Task 1’s field contract. Use a fixture until Task 2 is available. |
| 4. Save feedback | `frontend/src/App.jsx` and `frontend/src/components/SaveProject.jsx` | Existing projects API. Independent of Tasks 1–3. |
| 5. Release verification | `README.md` and the verification record | Tasks 1–4 |

At handoff, `git rev-list --all --count` returned `0`. Check the current state before starting. Without a Git baseline, use the primary workspace and pass the listed files between agents, or have the workspace owner establish a baseline before using worktrees. On a checkout with a baseline, commit each task independently. Stage the task’s listed paths and review them with `git diff --cached --stat`. Keep local environment files, generated output, and unrelated work out of the task commits.

Baseline commands from the repository root, using PowerShell on Windows.

```powershell
npm.cmd --prefix backend test
npm.cmd --prefix frontend run build
```

The audit baseline was 15 passing backend tests and a successful Vite build. Use `npm` in place of `npm.cmd` on other shells.

## Task 1 — Brief contract and storage

**Files**  
Modify `backend/models/projectBrief.js`. Create `backend/test/projectBrief.test.js` and `backend/test/projectController.test.js`. Inspect `backend/controllers/projectController.js` for the existing upsert behavior and keep the implementation there unless a regression test shows a needed change.

**Interface**  
`validateBrief(input)` returns the normalized existing brief with an optional pair of strings, `firstTask` and `demoTarget`, or `null`. Trim both fields and limit them to 180 and 260 JavaScript string code units respectively. Both absent is valid for legacy input. One present without the other, blanks, non-strings, and values over the limits are invalid. The existing `realLifeExample` remains optional for storage and required for new recommendations.

- [ ] **Write the failing validator tests.** Name the main test `validates the actionable fields as an optional pair`. Given a valid six-field fixture `legacyBrief`, pin these assertions and add table cases for missing either member, empty or whitespace-only strings, `null`, numeric values, and each over-limit field.

  ```js
  assert.deepEqual(validateBrief(legacyBrief), legacyBrief);
  assert.deepEqual(
    validateBrief({ ...legacyBrief, firstTask: " Make a page ", demoTarget: " Show two cases " }),
    { ...legacyBrief, firstTask: "Make a page", demoTarget: "Show two cases" },
  );
  assert.equal(validateBrief({ ...legacyBrief, firstTask: "Make a page" }), null);
  assert.ok(validateBrief({ ...legacyBrief, firstTask: "a".repeat(180), demoTarget: "b".repeat(260) }));
  ```

- [ ] **Write the storage regression test.** Call the existing controller with a focused in-memory collection fake and a MongoDB `ObjectId` from the installed package. Assert the value in `$setOnInsert.brief` and the returned project round-trip both new fields. Simulate a second save after setting status to `ongoing` and assert one record, the same ID and `savedAt`, and status `ongoing`. Repeat with the legacy fixture and assert its existing ID is still `ownerId.toHexString() + ":" + digest(JSON.stringify({ brief: legacyBrief, source: "sample" }))`. Build the legacy fixture in the existing validator’s field order. Assert a partial pair yields 400 before any write.
- [ ] **Check red.** Run `node --test backend/test/projectBrief.test.js backend/test/projectController.test.js`. The old validator drops both new fields and accepts partial data.
- [ ] **Implement the pair in `validateBrief`.** Append the fields after the existing ones in the returned object when present. Preserve the old field order and omit absent fields so old project IDs and brief shapes stay stable. The existing project controller should store the normalized result with its current owner-scoped upsert.
- [ ] **Check green.** Run the same test command, then `npm.cmd --prefix backend test`. Targeted and full suites must pass.
- [ ] **Hand off or commit the contract.** Use commit message `feat: extend the project brief contract` when working from a Git baseline.

## Task 2 — Apply time and skill scope to both sources

**Files**  
Modify `backend/services/recommendationService.js`, `backend/services/starterBriefs.js`, `backend/services/deepseekService.js`, and `backend/test/recommendation.test.js`.

**Interfaces**  
`getProjectScope(profile)` stays in the recommendation service. Extend its current shape with `timeBudget` and `allowedSkills`. `allowedSkills` is the ordered union of `buildWebPage`, `coreSkills`, and any selected `learningSkill`, without duplicates. For a first-page-only learner it is exactly `["buildWebPage"]`. `getStarterBrief(profile, scope, recentIdeas = [])` returns the complete public brief. `generateBrief(profile, scope, apiKey, signal, recentIdeas)` returns the model object with an additional internal `firstVersionSkills` array. `recommendProject(profile, recentIdeas)` still returns `{ source, brief }` and excludes that array.

- [ ] **Write failing starter tests.** Use the existing mock/key helpers. Extend the all-interests test to require the new field pair for every initial or alternate idea. For sports and the same `bigger-challenge` profile with all skills `independent`, assert that weekend, few-weeks, and month briefs differ in `firstVersion` and `demoTarget`, weekend has no server or database work, few weeks includes a contrasting case, and month includes persisted data and a reload check. Compare the same month profile with only `buildWebPage` independent and assert the database work is gone. For `use-what-i-know` on a month budget, assert that only the API-capable profile is given the read-only example-data step. For a beginner with `buildWebPage: "with-help"` and other skills `independent`, assert the month brief stays static for all three challenge selections. Test a weekend learner who can build webpages and rated `useApi` as `with-help`. Reading example data must appear in the first version, and its result or failure must be visible in the demo. Test another learner with no eligible new skill and require a familiar-technique practice task.
- [ ] **Write failing model tests.** Supply a valid model fixture with the new pair and a `firstVersionSkills` value tailored to the test profile. For a weekend profile, first return a valid-looking brief declaring `saveToDatabase`, then return a valid weekend brief. Assert two calls, the same abort signal, acceptance of the second reply, and no `firstVersionSkills` property in the public result. For a first-page-only profile, return out-of-scope declared skills three times and assert one complete starter result. Add cases for a missing field in the pair, missing `realLifeExample`, absent or malformed declarations, duplicate or unknown skill IDs, and omission of the selected learning skill. Keep the existing timeout and rejected-key cases.
- [ ] **Check red.** Run `node --test backend/test/recommendation.test.js`. Expect failures for missing actionable fields, unchanged fallback scope, and rejected declarations being accepted.
- [ ] **Implement the shared scope.** Preserve skill rating order, with `with-help` ahead of `new` when picking a learning skill. Keep weekend eligibility limited to `buildWebPage` and `useApi`. When teaching `buildApi`, require independent `useApi` so the learner can show the API-backed workflow. When teaching `saveToDatabase`, require independent `useApi` and `buildApi`. For `addSignIn`, require independent `useApi`, `buildApi`, and `saveToDatabase` for a persistent signed-in workflow. Skip those unavailable learning targets and use the next eligible skill. Keep HTML and CSS as the entire first version for first-page-only learners. Pass the three time-tier expectations to the provider alongside the allowed list.
- [ ] **Generate useful starters.** Give each existing starter idea a topic-specific first task and core demo case. Compose the time tiers from the existing activity plus the contrasting case and polish defined in the spec. For `learn-one-skill`, incorporate the selected skill into that same activity and its demo. Use a read-only JSON URL for `useApi`, a read endpoint for `buildApi`, one persisted example or result for `saveToDatabase`, a private result for `addSignIn`, or a hosted demo for `deployApp`. For `use-what-i-know` on a few-weeks or month budget, use the same read-only JSON step when `useApi` is independent. For a month-long `bigger-challenge` profile with independent `useApi`, `buildApi`, and `saveToDatabase`, persist one result or example and demonstrate retrieval after reload. For profiles without that combination, deepen the existing activity within the allowed skills. Keep `whyItFits` and `realLifeExample` consistent with the actual version, including static examples.
- [ ] **Update the prompt and response check.** Request `firstTask`, `demoTarget`, and `firstVersionSkills`. Accept only a normalized brief with the new pair and `realLifeExample`, plus a unique array of allowed skill IDs containing `buildWebPage` and the selected `learningSkill` when set. Retry invalid model replies within the existing three-attempt limit and shared 25-second deadline. Fall back through the existing path. Keep `401` and other current non-retryable provider behavior.
- [ ] **Check green.** Run `node --test backend/test/recommendation.test.js` and `npm.cmd --prefix backend test`. Inspect representative fixture output for beginner, weekend learner, and month-long advanced cases. Verify each demo uses behaviors already described in the first version.
- [ ] **Hand off or commit the implementation.** Use commit message `feat: tailor recommendations to skills and time` when working from a Git baseline.

## Task 3 — Show the first task and demo target

**Files**  
Modify `frontend/src/components/ProjectBrief.jsx`. Modify `frontend/src/styles.css` only if the existing brief styling needs a layout adjustment for the extra rows.

**Interface**  
The existing `ProjectBrief({ recommendation, saved, previous, headingRef, children })` signature remains. Read `firstTask` and `demoTarget` from `recommendation.brief`. The same component is used for the quiz result and a project reopened from My profile.

- [ ] **Reproduce the gap with fixtures.** Open Knove in a disposable local browser tab and run the fixture below in its DevTools console. Before the change, the new text is absent even with `actionable = true`. Run it again with `actionable = false` for the legacy check. This also lets the UI task run before Task 2 is merged.

  ```js
  (() => {
    const actionable = true;
    const skills = Object.fromEntries(
      ["buildWebPage", "useApi", "buildApi", "saveToDatabase", "addSignIn", "deployApp"]
        .map(skill => [skill, "new"]),
    );
    const profile = { skills, challengePreference: "use-what-i-know", interest: "sports", timeBudget: "weekend" };
    const brief = {
      title: "Pickup Basketball Scoreboard",
      whyItFits: "You can build it in HTML and CSS.",
      firstVersion: "Show two example scores and explain the win-by-two rule.",
      practiceNext: "Practice CSS layout.",
      stretchFeature: "Add a second scoring rule.",
      ...(actionable && {
        realLifeExample: "Pickup players can check when a close game should end.",
        firstTask: "Make a page",
        demoTarget: "Show two cases",
      }),
    };
    const quizRoute = "/quiz/checklist/idea";
    sessionStorage.setItem("knove.quiz.v1", JSON.stringify({
      profile, recommendation: { source: "sample", brief }, recommendationProfile: profile, quizRoute,
    }));
    location.hash = quizRoute;
    location.reload();
  })();
  ```
- [ ] **Render both rows with native markup.** Use `Start here` immediately after `First version`. Use `Ready to demo when` after `Start here` and before `Practice next`. Render only nonempty values and use the existing definition-list styles. Preserve the headings, starter label, route focus, and existing result actions.
- [ ] **Verify both shapes.** Run `npm.cmd --prefix frontend run build`. Inspect both fixtures, reload each result in the same tab, and confirm the new rows appear once on the complete brief and are absent from the old brief. Check on a 360px-wide viewport and with keyboard navigation. Task 5 repeats the check for a saved brief reopened from My profile.
- [ ] **Hand off or commit the component.** Use commit message `feat: show the first task and demo target` when working from a Git baseline.

## Task 4 — Tie save feedback to the current result visit

**Files**  
Modify `frontend/src/App.jsx` and `frontend/src/components/SaveProject.jsx`. Reuse `frontend/src/services/projectsApi.js`, `AuthDialog.jsx`, and the existing profile sign-out flow.

**Interfaces**  
`SaveProject({ recommendation, onStartOver, editHref })` owns the success state for its mounted result. `onStartOver(confirmedSaved)` receives a boolean. `App` owns the discard dialog and exposes `startOver(confirmedSaved = false)`. Quiz form calls use an explicit zero-argument wrapper.

- [ ] **Reproduce the stale confirmation.** On the current build, save as account A, open My profile, sign out, switch to account B in the same tab, and return to Project finder. The previous save label can appear before B has saved anything. Separately, get a brief and press Start over without saving. Confirm the discard dialog appears.
- [ ] **Localize save feedback.** Remove `recommendationSaved` from the initial, restored, and written quiz session, and remove the `saved` and `onSaved` props from `SaveProject`. Leave the current storage key and restore historical sessions without importing the old flag. Set local success only after `saveProject(recommendation)` returns successfully. Keep existing pending, failure, and sign-in/retry behavior. A fresh visit or refresh starts with the save action available. After a successful save in that visit, show the existing confirmation and link to My profile.
- [ ] **Preserve the discard prompt.** Use `startOver(confirmedSaved = false)` and require `confirmedSaved === true` to skip the prompt when a brief exists. Pass the local success value from a click wrapper in `SaveProject`. Pass `() => startOver()` from `App` to `QuizForm` so a React event never acts as a confirmation.
- [ ] **Verify the account flow.** Run `npm.cmd --prefix frontend run build`. Follow the same-tab A-to-B scenario again. B sees a save action and an empty library until saving. Confirm A retains its project and status. Check reload, guest save after sign-in, and a failed request followed by retry. Confirm no success appears on failure. Starting over from an unconfirmed result shows the discard dialog. Starting over immediately after a successful save clears the quiz while the saved project remains in My profile.
- [ ] **Hand off or commit the fix.** Use commit message `fix: keep save feedback on the current result visit` when working from a Git baseline.

## Task 5 — Verify the integrated pilot build

**Files**  
Update `README.md` for the recommendation addition, legacy behavior, and how to verify the two services before a pilot. Record results in the execution handoff, including the environment and any checks that could not run.

- [ ] **Document the contract.** Add `firstTask` and `demoTarget` to the current response description. Note that both travel with saved briefs and older briefs still reopen. Include both setup modes, with a starter-only path and an authorized staging path using test credentials for DeepSeek and MongoDB.
- [ ] **Run the automated checks.** Run `npm.cmd --prefix backend test` and `npm.cmd --prefix frontend run build` from the repo root. Record counts and results. If Git has a baseline, also run `git diff --check` and `git diff --cached --check`.
- [ ] **Verify the guest flow.** Start the backend and frontend in separate terminals using the README commands. With DeepSeek unconfigured in the test environment, go through both quiz paths, edit the recap and preferences, get a labeled starter brief, reload it, and use Back and Forward. Compare weekend and month for the same interest. Confirm every new brief has a first task and demo target.
- [ ] **Verify signed-in behavior with two disposable accounts and an isolated database.** Save as account A, update the status to Ongoing, sign out, then switch to account B in the same tab. Confirm B’s library lacks A’s project and that reopening A’s project link shows the missing-project state. Save the brief as B, then sign back in as A and reopen the original. Confirm A’s status and both actionable fields persisted and saving again as A leaves one matching project with status Ongoing. Reopen an older saved fixture with neither new field.
- [ ] **Sample the live provider in an authorized environment.** Generate one first-page-only, one weekend learning, and one month-long advanced brief. Record whether each result was live or a labeled fallback. For live results, check the declared scope indirectly by reading the actual first version against the quiz answers. Check that the demo is possible with the specified first version. Run the quiz and save smoke on the prospective pilot URL if one exists. If credentials, network access, or a deployed environment are unavailable, mark the corresponding checks unverified and keep the pilot launch pending their completion.
- [ ] **Prepare the five-person pilot.** Give participants the same instruction to find a web project they could finish. Capture whether they can state their first task and demo target, then check after 48 hours whether they started. Record why each brief fit or missed.

## Definition of done

- [ ] The same interest can produce different scopes for a weekend beginner and a month-long prepared learner.
- [ ] New live and starter briefs include actionable text, and legacy briefs still reopen.
- [ ] Save, sign-out, account switching, reopen, and status updates pass the browser checks.
- [ ] Automated results and the actual live or staging checks are recorded before sending pilot invitations.
