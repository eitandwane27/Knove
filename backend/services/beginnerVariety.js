const categories = require("../models/beginner.generated.json");
const { ideaKey } = require("../models/projectBrief");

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

function matches(text, interest) {
  const normalized = " " + ideaKey(text).title;
  const themes = interest ? categories[interest].themes : Object.values(categories).flatMap(c => c.themes);
  const names = themes.filter(t => t.keywords.some(word => normalized.includes(" " + word.toLowerCase())))
    .map(t => t.name);
  return names.concat(needs.filter(([, pattern]) => pattern.test(text)).map(([name]) => name));
}

function variety(interest, recent = [], random = Math.random) {
  const avoid = [...new Set(recent.flatMap(text => matches(text, interest)))];
  const pool = categories[interest].themes.filter(({name, need}) => !avoid.includes(name) &&
    !matches(need, interest).some(tag => avoid.includes(tag)));
  const directions = [];
  while (pool.length && directions.length < 3) {
    const [{name, need}] = pool.splice(Math.floor(random() * pool.length), 1);
    directions.push(name + " — " + need);
  }
  return {avoid, directions};
}

function values(text) {
  return new Set((text.replace(/(\d),(?=\d{3}\b)/g, "$1").match(/\d+(?:\.\d+)?/g) ?? []).map(Number));
}

function repeatedSituation(brief, recent = [], interest) {
  const text = [brief.title, brief.firstVersion, brief.realLifeExample, brief.demoTarget].join(" ");
  const tags = matches(text, interest);
  const numbers = values(text);
  return recent.some(previous => {
    if (matches(previous, interest).some(tag => tags.includes(tag))) return true;
    const earlier = values(previous);
    return numbers.size >= 3 && [...numbers].filter(n => earlier.has(n)).length >= 3;
  });
}

module.exports = {variety, repeatedSituation};
