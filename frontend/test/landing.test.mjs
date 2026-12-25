import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

async function renderHome(component = "LandingHero", mode = "legacy") {
  const server = await createServer({
    mode,
    root: fileURLToPath(new URL("../", import.meta.url)),
    server: { middlewareMode: true, hmr: false, watch: null },
    appType: "custom",
  });
  try {
    const Component = component === "Wordmark"
      ? (await server.ssrLoadModule("/src/components/LandingIntro.jsx")).Wordmark
      : (await server.ssrLoadModule("/src/components/LandingHero.jsx")).default;
    const html = renderToStaticMarkup(createElement(Component));
    return { html, text: html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ") };
  } finally {
    await server.close();
  }
}

test("pilot copy never implies a chosen duration", async () => {
  const { text } = await renderHome("LandingHero", "production");
  assert.ok(text.includes("Tell us about your skills and interests."));
  assert.ok(!text.includes("interests and time"));
});

test("the resting navbar renders the complete vector logo without relying on animation or the PNG", async () => {
  const { html } = await renderHome("Wordmark");
  assert.match(html, /viewBox="0 0 104 33"/);
  assert.match(html, /linearGradient/);
  assert.match(html, /fill="#0c1f48"/);
  assert.equal(html.match(/<ellipse /g)?.length, 2);
  assert.doesNotMatch(html, /\.png|rotateX|opacity:0/);
});

test("both skills links reach the quiz and the hero offers a direct jump to projects", async () => {
  const { html, text } = await renderHome();
  assert.match(html, /<h1[^>]*id="home-heading"/);
  assert.match(html, /<h1[^>]*tabindex="-1"/i);
  assert.ok(text.includes("Find a portfolio project you can finish."));
  assert.ok(text.includes("Tell us about your skills, interests and time. We’ll suggest one web project and a first step."));
  assert.equal(html.match(/href="#\/quiz\/checklist"/g)?.length, 2);
  assert.match(html, /<button type="button"[^>]*>View projects<\/button>/);
  assert.match(html, /href="#\/quiz\/checklist"[^>]*>Check my skills<\/a>/);
  assert.doesNotMatch(html, /(?:toolkit|robot)\.png/);
});

test("Sky is the only scene mounted by default without a floating switcher", async () => {
  const { html } = await renderHome();
  assert.ok(html.includes('class="scene-sky"'));
  assert.ok(!html.includes('class="scene-space"'));
  assert.doesNotMatch(html, /scene-switch/);
});

test("the navbar offers both backgrounds and identifies the selected scene", async t => {
  const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false } });
  t.after(() => vite.close());
  const { SceneSwitch } = await vite.ssrLoadModule("/src/components/LandingScene.jsx");
  const exiting = renderToStaticMarkup(createElement(SceneSwitch, { scene: "sky", hidden: true }));
  assert.match(exiting, /class="scene-switch"[^>]*hidden=""[^>]*inert=""/);
  for (const scene of ["sky", "space"]) {
    const control = renderToStaticMarkup(createElement(SceneSwitch, { scene }));
    assert.doesNotMatch(control, /<div[^>]* (hidden|inert)=/);
    assert.match(control, /aria-label="Project background".*Sky<\/button>.*Space<\/button>/s);
    assert.match(control, new RegExp(`data-scene="${scene}"`));
    assert.deepEqual([...control.matchAll(/aria-pressed="(true|false)"/g)].map(m => m[1]),
      [String(scene === "sky"), String(scene === "space")]);
  }
});

test("Mochi's thinking and idea artwork stays in the decorative hero", async () => {
  const { html } = await renderHome();
  const [hero, footer] = html.split("<footer");
  for (const part of ["dish-signal", "thinking-dots", "idea-bulb", "happy-eyes"]) {
    assert.ok(hero.includes(part), part);
    assert.ok(!footer.includes(part), part);
  }
});

test("the lunar footer follows the last skills link and offers a keyboard greeting", async () => {
  const { html } = await renderHome();
  const footer = html.slice(html.lastIndexOf("Check my skills"));
  assert.ok(footer.includes("<footer"));
  assert.match(footer, /<button type="button"[^>]*aria-label="Wave to Mochi"/);
  assert.match(footer, /paper-plane\.png/);
  assert.match(footer, /© 2026 Knove/);
});

test("motion-off heading keeps the complete promise and only the rocket", async () => {
  const { html } = await renderHome();
  const heading = html.match(/<h1\b[\s\S]*?<\/h1>/)[0];
  assert.match(heading, /aria-label="Find a portfolio project you can finish\."/);
  assert.match(heading, /class="launch-icon"/);
  assert.equal(heading.replace(/<[^>]+>/g, " ").trim().replace(/\s+/g, " "),
    "Find a portfolio project you can finish.");
  assert.doesNotMatch(heading, /journey-icons|journey-word/);
});

test("motion-off home shows all nine non-focusable project previews", async () => {
  const { html, text } = await renderHome();
  assert.deepEqual([...html.matchAll(/data-preview="([^"]+)"/g)].map(m => m[1]),
    ["score", "patch", "roster", "clock", "boss", "price", "playtime", "court", "quest"]);
  assert.match(html, /class="project-grid" data-playing="false"/);
  for (const label of ["Owls", "72", "Suns", "70", "Mia", "#11", "Kai", "#23", "Jo", "#30", "$29"]) {
    assert.ok(text.includes(label), label);
  }
  assert.doesNotMatch(html.split('class="project-grid"')[1].split("</section>")[0], /<button|<a\b|tabindex="0"|role="button"/i);
});
