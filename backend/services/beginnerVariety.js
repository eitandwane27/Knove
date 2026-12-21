// Broad prompts leave the actual user, artifact and data to the model.
// Each row connects a setting with a need that can be shown statically or interactively.
const themes = {
  fitness: [
    ["swimming", /\b(swim\w*|poolside|pool|aqua|lanes?)\b/i, "finding available space"],
    ["cycling", /\b(bikes?|bicycl\w*|cyclist\w*|cycling)\b/i, "checking equipment compatibility"],
    ["hiking", /\b(hik\w*|trails?|trek\w*)\b/i, "choosing a route by terrain"],
    ["dance", /\b(danc\w*|choreograph\w*)\b/i, "remembering a sequence"],
    ["climbing", /\b(climb\w*|boulder\w*)\b/i, "decoding difficulty markers"],
    ["running", /\b(racers?|race|marathon|run|runners?|running|jog\w*)\b/i, "celebrating a personal milestone"],
    ["team sports", /\b(team|basketball|volleyball|football|soccer)\b/i, "rotating practice roles"],
    ["gym", /\b(gym\w*|barbell\w*|weightlifting)\b/i, "finding substitute equipment"],
    ["skating", /\b(skat\w*|rink)\b/i, "identifying borrowed gear"],
    ["rowing", /\b(rowing|kayak\w*|paddl\w*)\b/i, "coordinating a crew"],
    ["walking", /\b(walk\w*|pedestrian\w*)\b/i, "locating accessible rest stops"],
    ["jump rope", /\b(jump rope|skipping)\b/i, "tracking repetitions"],
    ["tennis", /\b(tennis|badminton|racket\w*)\b/i, "determining who serves next"],
    ["yoga", /\b(yoga|pilates)\b/i, "preparing a small practice space"],
  ],
  "personal-finance": [
    ["transit", /\b(fares?|commut\w*|jeepney|bus|transit)\b/i, "checking a travel balance"],
    ["grocery shopping", /\b(grocer\w*|supermarket|rice|palengke)\b/i, "comparing value per unit"],
    ["secondhand shopping", /\b(resale|secondhand|used goods|thrift\w*)\b/i, "weighing repairs against replacement"],
    ["renting", /\b(rent\w*|landlord|tenant|apartment)\b/i, "identifying refundable deposits"],
    ["freelancing", /\b(freelanc\w*|invoice\w*|gig work)\b/i, "checking for missing earnings"],
    ["mobile plans", /\b(mobile|prepaid|airtime|data plan)\b/i, "checking when a bundle expires"],
    ["online shopping", /\b(online shopping|shipping|delivery|parcel)\b/i, "spotting hidden delivery charges"],
    ["school", /\b(school|campus|textbook\w*|tuition)\b/i, "tracking a savings milestone"],
    ["electricity", /\b(electric\w*|power bill|kwh)\b/i, "understanding appliance usage costs"],
    ["market stalls", /\b(stalls?|vendor\w*|sari.sari)\b/i, "verifying change"],
    ["travel abroad", /\b(overseas|abroad|currency|exchange rate)\b/i, "converting a souvenir price"],
    ["entertainment", /\b(cinema|movie\w*|concert\w*|festival)\b/i, "checking discount eligibility"],
    ["home repairs", /\b(plumb\w*|home repair\w*|renovation)\b/i, "checking a quote for duplicate charges"],
    ["gift returns", /\b(gifts?|returns?|refund\w*)\b/i, "checking a return window"],
  ],
};

const needs = [
  ["budget allocation", /\b(allocat\w*|budget breakdown|envelopes?|pocket money split|allowance split|salary split)\b/i],
  ["dividing shared costs", /\b(split\w*|divid\w*|per person|each share|equal shares?)\b/i],
  ["scheduling", /\b(schedul\w*|calendar|timetable|opening hours|start time|opens? at|changeover)\b/i],
  ["stock counts", /\b(inventory|stock|spare\w*|equipment count)\b/i],
  ["savings goals", /\b(savings? (goal|target|milestone)|saved so far)\b/i],
  ["unit pricing", /\b(unit price|per (kilo|gram|liter)|unit cost)\b/i],
  ["discounts", /\b(discounts?|coupons?|promo codes?)\b/i],
  ["change due", /\b(change due|change counter|cash change)\b/i],
];

function matches(text) {
  return [...themes.fitness, ...themes["personal-finance"], ...needs]
    .filter(([, pattern]) => pattern.test(text)).map(([name]) => name);
}

function variety(interest, recent = [], random = Math.random) {
  const avoid = [...new Set(recent.flatMap(matches))];
  const pool = themes[interest].filter(([name, , need]) => !avoid.includes(name) &&
    !matches(need).some(tag => avoid.includes(tag)));
  const directions = [];
  while (pool.length && directions.length < 3) {
    const [[name, , need]] = pool.splice(Math.floor(random() * pool.length), 1);
    directions.push(name + " — " + need);
  }
  return {avoid, directions};
}

function values(text) {
  return new Set((text.replace(/(\d),(?=\d{3}\b)/g, "$1").match(/\d+(?:\.\d+)?/g) ?? []).map(Number));
}

function repeatedSituation(brief, recent = []) {
  const text = [brief.title, brief.firstVersion, brief.realLifeExample, brief.demoTarget].join(" ");
  const tags = matches(text);
  const numbers = values(text);
  return recent.some(previous => {
    if (matches(previous).some(tag => tags.includes(tag))) return true;
    const earlier = values(previous);
    return numbers.size >= 3 && [...numbers].filter(n => earlier.has(n)).length >= 3;
  });
}

module.exports = {variety, repeatedSituation};
