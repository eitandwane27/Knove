const test = require("node:test");
const assert = require("node:assert/strict");
const { similarIdea, creativeMessages, creativeSample } = require("../services/creativeBeginner");

test("rotates portfolio formats without adding interactions to guided projects", () => {
  const messages = recent => creativeMessages({interest:"fitness"}, {row:"guided"}, recent);
  const formats = recent => JSON.parse(messages(recent)[1].content).formats;
  const options = formats();
  assert.equal(new Set(options).size, 3);
  const next = formats(options.map(name => "Heat\nLayout\nSwimmer\nLane A\nMake a " + name.toUpperCase()));
  assert.equal(next.length,3);
  assert.ok(next.every(name => !options.includes(name)));
  assert.match(messages([])[0].content,/format/);
  assert.match(messages([])[0].content,/two short lines only/);
});

test("detects overlapping needs despite different titles", () => {
  for (const [a,b] of [["Gym Day Pass","Gym Membership Website"],["Next Bill","Monthly Bill Calendar"],
    ["Renewal Spotlight Card","Subscription Cost Visualizer"],["Cafe Bill Splitter","Shared Meal Cost Divider"]]) {
    assert.ok(similarIdea({title:a}, [b]));
  }
  assert.equal(similarIdea({title:"Gym Equipment Guide"}, ["Gym Day Pass"]), true);
  assert.equal(similarIdea({title:"Bill Splitter"}, ["Monthly Bill Calendar"]), false);
});
test("original prompts use only references for this interest and row", () => {
  const data = JSON.parse(creativeMessages({interest:"fitness",timeBudget:"weekend"}, {row:"guided"}, [])[1].content);
  assert.equal(data.inspiration.length, 5);
  assert.ok(data.inspiration.every(i => i.category === "Fitness" && i.level === "Guided"));
  assert.equal(data.selection.need,undefined);
});
test("numeric demos compute results locally and reject invalid inputs", () => {
  const sample = {left:"Laps", right:"Meters per lap", result:"Meters", a:4,b:25,op:"multiply"};
  assert.match(creativeSample("update",sample).demo, /100/);
  assert.equal(creativeSample("update",{...sample,op:"divide",b:0}), null);
  assert.equal(creativeSample("update",{...sample,right:"Payout percent"}),null);
  assert.equal(creativeSample("update",{...sample,left:"Route grade"}),null);
  assert.equal(creativeSample("click",{choices:["Compact: open space","Wide: Open space."]}),null);
  assert.ok(creativeSample("click",{choices:["Compact: studio","Wide: hall"]}));
  assert.equal(creativeSample("guided",{heading:"Test",lines:["Only"]}),null);
});

test("live path invents a concept then falls back after repeated content", async t => {
  const {fixture, reviewedCopy, mockAttempts} = require("../test-support/beginner");
  const {recommendBeginner} = require("../services/recommendationService");
  const p = fixture("fitness","update");
  const entry = reviewedCopy().find(e => e.conceptId === "barbell");
  const selection = {creative:true, entry, fallback:entry, seen:[]};
  const calls = mockAttempts(t, []);
  const first = await recommendBeginner(p, [], selection);
  assert.equal(first.conceptId,"creative-fitness");
  assert.equal(first.directionId,"pool-distance-meter");
  assert.match(first.brief.demoTarget,/100/);
  const second = await recommendBeginner(p, ["Pool Distance Chart\nShow a swimmer's results"], selection);
  assert.equal(second.conceptId,"barbell");
  assert.equal(calls.length,4);
  assert.match(calls[2].data.rejection,/repeated idea/);
});

test("static lane stripes and lap counts are allowed while payment integrations stay blocked", () => {
  const {prepareBeginner} = require("../services/beginnerBrief");
  const pick = {creative:true,entry:{interest:"fitness",row:"guided"}};
  const raw = {title:"Lap Count Poster", sample:{heading:"Heat A",lines:["Lane 3 leads","Lane 1 follows"]},
    realLifeExample:"A spectator checks the leader.",whyItFits:"Simple layout.",
    practiceNext:"Add a lane stripe.",stretchFeature:"Use stronger contrast."};
  assert.match(prepareBeginner({...raw,format:"ticket stub"},pick).value.portfolioProof,/dashed border/);
  assert.ok(prepareBeginner({...raw,sample:{heading:"Club",lines:["₱450","Distance"]}},pick).error);
  assert.ok(prepareBeginner({...raw,stretchFeature:"Connect Stripe."},pick).error);
});

test("rejects recycled situations, problems and renamed sample breakdowns", () => {
  const pool = ["Lane finder\nShow open lanes at a swimming pool"];
  const budget = ["Allowance split\nAllocate 450 for food, 300 for fares and 150 for books"];
  assert.ok(similarIdea({title:"Aquatic center",firstVersion:"Find a place to swim"},pool));
  assert.ok(similarIdea({title:"Weekly spending",firstVersion:"Show a budget breakdown"},budget));
  assert.ok(similarIdea({title:"Craft supplies",demoTarget:"Glue 150, paper 450, ribbon 300"},budget));
  assert.ok(similarIdea({title:"Payday envelopes",realLifeExample:"Allocate income to categories"},budget));
  assert.equal(similarIdea({title:"Trail guide",firstVersion:"Compare hiking routes"},pool),false);
});

test("prompt steers away from recently used settings even across skill levels", () => {
  const data = JSON.parse(creativeMessages({interest:"fitness"}, {row:"click"}, ["Water session\nA swimmer finds their lane"])[1].content);
  assert.ok(data.avoid.includes("swimming"));
  assert.ok(data.directions.length >= 2);
  assert.ok(data.directions.every(s => !s.includes("swimming")));
});
