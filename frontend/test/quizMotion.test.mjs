import assert from "node:assert/strict";
import { before, after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

let server, QuizForm;
before(async () => {
  server = await createServer({
    root: fileURLToPath(new URL("../", import.meta.url)),
    server: { middlewareMode: true, ws: false, hmr: false, watch: null }, appType: "custom",
  });
  QuizForm = (await server.ssrLoadModule("/src/components/QuizForm.jsx")).default;
});
after(() => server.close());

const profile = {
  level: "beginner", interest: "fitness", timeBudget: "weekend", framework: "none",
  skills: { buildWebPage: "independent", addInteractivity: "new", updateData: "new" },
};
const render = props => renderToStaticMarkup(createElement(QuizForm, { profile, ...props }));

test("restored choices show the check without replaying a burst or waking a locked card", () => {
  const level = render({ skillIndex: 0 });
  assert.equal(level.match(/class="quiz-check"/g)?.length, 1);
  assert.equal(level.match(/disabled=""/g)?.length, 2);
  assert.doesNotMatch(level, /quiz-sparks|data-reacting/);
  assert.equal(render({ skillIndex: 1 }).match(/class="quiz-check"/g)?.length, 4);
});

test("the final action announces pending, then exposes an inline retry on failure", () => {
  for (const props of [{ skillIndex: 1, profile: { ...profile, skills: {} } },
    { profile: { ...profile, interest: "" } }, { profile: { ...profile, timeBudget: "" } },
    { profile: { ...profile, skills: {} } }, { submitting: true }, { noMatches: true }])
    assert.match(render(props), /type="submit"[^>]* disabled/);
  const pending = render({ submitting: true });
  assert.match(pending, /aria-busy="true"/);
  assert.match(pending, /role="status">Getting your project idea…/);
  assert.ok(pending.includes('class="quiz-loading"'));
  const retry = render({ error: "Try again." });
  assert.match(retry, /role="alert"[^>]*>Try again\./);
  assert.doesNotMatch(retry, /quiz-loading|type="submit"[^>]* disabled/);
  assert.match(retry, /See my project idea/);
});

test("pilot progress and restored selection", () => {
  for (const [i, skillIndex] of [0, 1, undefined].entries()) {
    const html = render({ skillIndex });
    assert.equal(html.match(/<form\b/g)?.length, 1);
    assert.ok(html.includes('aria-labelledby="quiz-heading"'));
    assert.equal(html.match(/id="quiz-heading"/g)?.length, 1);
    assert.ok(html.includes(`Step ${i + 1} of 3`));
    assert.equal(html.match(/class="skill-progress"/g)?.length, 1);
    assert.ok(html.includes('class="launch-icon"'), "rocket missing at step " + (i + 1));
    assert.doesNotMatch(html, /<form[^>]*(?:opacity:0|inert)|<h1[^>]*opacity:0/);
    assert.equal(html.match(/ checked=""/g)?.length, 1);
  }
});
