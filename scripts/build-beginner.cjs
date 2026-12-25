// Build-time only. The Worker reads the compact catalog and the browser reads labels.
const fs = require("node:fs");
const path = require("node:path");
const { reviewedBrief, presentation } = require("../backend/services/pilotBrief");
const { ideaKey } = require("../backend/models/projectBrief");
const root = path.resolve(__dirname, "..");
const catalogDir = path.join(root, "backend/models/beginner");
const rows = ["guided", "page", "click", "update"];
const groups = {
  Sports: ["sports", "fitness", "soccer", "cycling", "yoga", "hiking"],
  Creative: ["photography", "fashion", "art", "design"],
  Lifestyle: ["personal-finance", "cooking", "travel", "pets", "gardening", "coffee"],
  "Science & tech": ["coding", "science", "cars", "space"],
  Entertainment: ["gaming", "music", "movies", "books"],
};
const legacy = [...require("../backend/test-support/approvedBeginner.json"),
  ...require("../backend/test-support/beginnerExpansion.json")];
const order = [...new Set(legacy.map(p => p.interest)), "music"];
const style = ["navy", "forest", "plum"].map(palette => presentation({palette, type:"sans-serif"}))
  .sort((a,b) => b.length - a.length)[0];

function ensure(ok, message) {
  if (!ok) throw Error(message);
}
const text = (v, max) => typeof v === "string" && v.trim().length > 0 && v.length <= max;
const slug = v => text(v, 40) && /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(v);
const strings = (v, max) => Array.isArray(v) && v.length <= max && v.every(x => text(x, 48));

// Review numbers are immutable. Map each original block of 25 to 01–25,
// reserving 26 and up for replacements regardless of the order in the file.
function fromReview(p) {
  const n = Number(/^[A-Z]+(\d{3,6})$/.exec(p.id)?.[1]);
  ensure(n > 0 && (n > 100 || rows[Math.floor((n - 1) / 25)] === p.row), "Invalid review ID or row: " + p.id);
  const number = n > 100 ? n - 75 : (n - 1) % 25 + 1;
  return { ...p, ref:p.id, id:p.row + "-" + String(number).padStart(2, "0") };
}

function compile(input) {
  const raw = Array.isArray(input);
  const config = raw ? {interest:input[0]?.interest, projects:input} : input;
  const { interest, projects, themes = [], guidance = "", exclusions = [], retired = [] } = config;
  ensure(slug(interest), "Invalid interest");
  const label = config.label ?? (interest === "sports" ? "Basketball" :
    interest.split("-").map(w => w[0].toUpperCase() + w.slice(1)).join(" "));
  const group = config.group ?? Object.keys(groups).find(g => groups[g].includes(interest)) ?? "Other";
  const art = config.art ?? (interest === "sports" ? "basketball" : interest);
  ensure(text(label, 60) && text(group, 40) && slug(art), "Invalid label, group or artwork");
  ensure(typeof guidance === "string" && guidance.length <= 500 && strings(exclusions, 32), "Invalid guidance or exclusions");
  ensure(Array.isArray(themes) && themes.length <= 32 && themes.every(t =>
    text(t.name, 48) && text(t.need, 140) && strings(t.keywords, 20) && t.keywords.length), "Invalid themes");
  ensure(Array.isArray(retired) && retired.every(slug) && new Set(retired).size === retired.length, "Invalid retired IDs");
  ensure(Array.isArray(projects) && projects.length === 100, "Expected 100 projects");
  const unique = {id:new Set(retired), ref:new Set(), title:new Set(), example:new Set()};
  const items = projects.map(record => {
    const p = raw ? fromReview(record) : record;
    const {id, ref, row, minimumTime, title, description, example, start, check, design} = p;
    const item = {id, ref, interest, row, minimumTime, title, description, example, start, check, design};
    const fail = reason => ensure(false, (ref || id) + " — " + reason);
    if ((raw || p.interest !== undefined) && p.interest !== interest) fail("mixed interests");
    if (!rows.includes(row) || (p.level !== undefined && p.level !== row[0].toUpperCase() + row.slice(1)) ||
        !["weekend","few-weeks","month-or-more"].includes(minimumTime)) fail("invalid row or time");
    const old = legacy.find(x => x.interest === interest && x.id === id);
    if (old) {
      if (Object.keys(item).some(k => item[k] !== old[k]) || (p.decision && p.decision !== "Keep"))
        fail("changed legacy project, use a fresh ID");
    } else {
      const number = /^(guided|page|click|update)-(0[1-9]|[1-9]\d{1,5})$/.exec(id);
      if (number?.[1] !== row || p.decision !== "Keep") fail("invalid project ID or missing Keep decision");
      if (!text(p.url, 2048) || !/^https?:\/\//i.test(p.url) || !URL.canParse(p.url)) fail("missing public source URL");
    }
    if (!text(ref, 64) || ![title, description, example, start, check, design].every(v => text(v, 500)))
      fail("incomplete record");
    for (const [field, set] of Object.entries(unique)) {
      const value = field === "ref" || field === "id" ? item[field] : ideaKey(item[field]).title;
      if (!value || set.has(value)) fail("duplicate, retired or empty " + field);
      set.add(value);
    }
    reviewedBrief(item, rows.indexOf(row) < 2 ? "HTML and CSS" : "the framework you already know", style);
    return item;
  });
  for (const row of rows) ensure(items.filter(p => p.row === row).length === 25, "Expected 25 " + row + " projects");
  const references = config.references ?? rows.flatMap(r => items.filter(p => p.row === r).slice(0, 3).map(p => p.ref));
  ensure(Array.isArray(references) && references.length <= 20 && new Set(references).size === references.length &&
    references.every(id => unique.ref.has(id)) && rows.every(r => items.some(p => p.row === r && references.includes(p.ref))),
    "Expected distinct references covering each row");
  return {meta:{interest, label, group, art}, guidance, exclusions, themes, references, projects:items};
}

function discover(dir = catalogDir) {
  const categories = new Map();
  for (const name of fs.readdirSync(dir).filter(n => n.endsWith(".json")).sort()) {
    try {
      const category = compile(JSON.parse(fs.readFileSync(path.join(dir, name), "utf8").replace(/^\uFEFF/, "")));
      const { interest } = category.meta;
      ensure(!categories.has(interest), "Duplicate interest " + interest);
      categories.set(interest, category);
    } catch (error) { throw Error(name + " — " + error.message); }
  }
  ensure(categories.size, "Empty Beginner library");
  return Object.fromEntries([...new Set([...order, ...[...categories.keys()].sort()])].filter(id => categories.has(id))
    .map(id => [id, categories.get(id)]));
}

function emit(file, content) {
  const target = path.join(root, file);
  if (!fs.existsSync(target) || fs.readFileSync(target, "utf8") !== content) fs.writeFileSync(target, content);
}

if (require.main === module) {
  const categories = discover();
  const interests = Object.values(categories).map(c => c.meta);
  emit("backend/models/beginner.generated.json", JSON.stringify(categories) + "\n");
  emit("frontend/src/beginner.generated.js", "export default " + JSON.stringify(interests, null, 2) + ";\n");
  console.log("Beginner library:", interests.map(m => m.label).join(", "));
}
module.exports = { compile, discover };
