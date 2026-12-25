const { demoFor } = require("./beginnerFacts");

const membership = "https://ksynfitnessmakati.com/membership";
const workouts = "https://www.hevyapp.com/use-cases/workout-tracker/";
const plates = "https://www.hevyapp.com/help/how-to-use-the-plate-calculator/";
const substitutes = "https://fitbod.me/about-fitbod-exercises/";
const runs = "https://bgc.com.ph/2026/the-bgc-run-clubs/";
const bills = "https://www.consumerfinance.gov/archive/blog/budget-help-manage-your-monthly-expenses-bill-calendar/";
const savings = "https://www.ynab.com/blog/what-is-a-sinking-fund";
const shared = "https://kb.splitwise.com/balances-and-expenses/what-are-different-ways-i-can-split-an-expense";

const exclusions = [
  "No logins, storage, APIs, multiple synchronized views, live pricing, payment processing, personal records, individualized training or financial advice, or paid access."
];
const entries = [];
const categories = require("./beginner.generated.json");
const pilotProjects = Object.values(categories).flatMap(category => category.projects).map(item => ({
  ...item, conceptId: "beginner-" + item.interest + "-" + item.id, directionId: item.row, status: "preview",
}));

const projectsByInterest = Map.groupBy(pilotProjects, item => item.interest);

function entry(interest, conceptId, directionId, row, details, facts, failureCase, title) {
  entries.push({
    interest, row, conceptId, directionId,
    original: title === undefined, status: "preview", revision: 1,
    minimumTime: "weekend",
    ...details,
    exclusions: [...exclusions,
      ...(row === "guided" ? ["Exactly one heading and two sample lines, with one emphasized. No scripts or controls."]
        : row === "page" ? ["Responsive HTML and CSS only. No scripts or controls."]
        : row === "click" ? ["Preset choices only. No user-entered calculations or history."]
        : ["One local count or calculation."])],
    facts, failureCase,
    ...(title === undefined ? {} : { title }),
  });
}

const layout = (heading, lines) => ({ kind: "layout", heading, lines, emphasis: lines[0] });
const preset = (choices) => ({ kind: "preset", choices });
function visual(interest, id, details, guidedTitle, pageTitle, guidedFacts, pageFacts) {
  const original = !guidedTitle;
  const concept = original ? "inspired-" + interest : id;
  entry(interest, concept, original ? id : "guided", "guided", details, guidedFacts,
    "Keep the emphasized line legible.", guidedTitle);
  entry(interest, concept, original ? id : "page", "page", details, pageFacts,
    "Keep sample labels legible on narrow screens.", pageTitle);
}
function approved(interest, id, row, title, details, facts, failureCase) {
  entry(interest, id, row, row, details, facts, failureCase, title);
}
function interactive(interest, id, details, clickFacts, updateFacts, failureCase) {
  entry(interest, "inspired-" + interest, id, "click", details, clickFacts,
    "Switching again shows the matching preset.");
  entry(interest, "inspired-" + interest, id, "update", details, updateFacts, failureCase);
}
const fitness = "fitness";
const finance = "personal-finance";
const details = (sourceUrl, audience, situation, need) => ({ sourceUrl, audience, situation, need });

visual(fitness, "gym", details(membership, "first-time gym visitors",
  "Before choosing a gym visit or pass", "Check the cost and practical details of gym access."),
  "Gym Day Pass", "Gym Membership Website",
  layout("Gym Day Pass", ["Day pass ₱150", "Open 6 AM to 9 PM"]),
  layout("Gym Membership", ["Walk-in ₱150; monthly ₱1,500", "6 AM to 9 PM; 12 Market Street"]));
visual(fitness, "schedule", details(workouts, "gym visitors following a sample routine",
  "Before starting a day's exercises", "Find the exercises, sets, reps and rest for the day."),
  "Daily Workout Plan", "Weekly Workout Schedule",
  layout("Monday Workout", ["Squats: 3 sets of 8", "Rest 60 seconds"]),
  layout("Workout Schedule", ["Monday: squats 3×8, rest 60 seconds", "Thursday: rows 3×10, rest 45 seconds"]));
approved(fitness, "alternatives", "click", "Exercise Alternative Finder",
  details(substitutes, "gym visitors", "When equipment is occupied", "See fictional preset alternatives for each occupied machine."),
  preset(["Cable row → dumbbell row", "Leg press → bodyweight squat"]), "Changing the selection replaces the alternative.");
approved(fitness, "sets", "update", "Workout Set Tracker",
  details(workouts, "gym visitors", "Between sets in one exercise", "Remember how many sets are complete."),
  { kind: "sets", exercise: "Squats", completed: 2, total: 4 }, "Stop at 4 sets.");
approved(fitness, "barbell", "update", "Barbell Weight Calculator",
  details(plates, "gym visitors loading a bar", "Before adding plates", "Check the weight to put on each side."),
  { kind: "barbell", totalKg: 80, barKg: 20 }, "Below bar weight: correct target.");
approved(fitness, "membership", "update", "Gym Membership Cost Calculator",
  details(membership, "occasional gym visitors", "When comparing walk-in costs with a monthly pass", "Compare the sample cost for a planned number of visits."),
  { kind: "membership", visits: 12, visitCost: 15000, passCost: 150000 }, "Negative visits: correct count.");

visual(finance, "budget", details(bills, "salaried adults viewing a fictional budget",
  "At payday", "See how the sample salary is allocated."),
  "Payday Budget Breakdown", "Monthly Budget Breakdown",
  layout("Payday Allocation", ["Bills ₱15,000", "Salary ₱30,000"]),
  { kind: "budget", salary: 3000000, parts: [{ label: "Bills", amount: 1500000 }, { label: "Food", amount: 900000 }, { label: "Savings", amount: 600000 }] });
visual(finance, "bills", details(bills, "people checking bills before payday",
  "Before upcoming due dates", "See sample due dates, bill amounts and payday."),
  "Bill Due Date Reminder", "Monthly Bill Calendar",
  layout("Next Bill", ["Internet ₱1,200", "Due May 10"]),
  layout("Monthly Bills", ["Internet ₱1,200 due May 10", "Power ₱800 due May 14", "Payday May 15"]));
approved(finance, "subscriptions", "click", "Subscription Cost Visualizer",
  details(savings, "subscription customers", "When reviewing a recurring subscription", "See sample monthly and annual costs."),
  preset(["Monthly ₱249", "Annual ₱2,988"]), "Show only the selected period.");
approved(finance, "savings", "update", "Savings Goal Calculator",
  details(savings, "people planning a purchase", "When estimating how long setting aside money will take", "Calculate the whole months needed from zero."),
  { kind: "savings", goal: 3000000, monthly: 300000 }, "Zero savings: correct monthly amount.");
approved(finance, "split", "update", "Bill Splitter",
  details(shared, "friends sharing a bill", "After a shared meal", "Divide a total cost equally."),
  { kind: "split", total: 185000, people: 5 }, "Zero people: correct count.");
approved(finance, "allowance", "update", "Daily Allowance Calculator",
  details(bills, "people between paydays", "After setting aside bill money", "See equal daily spending funds until the next payday."),
  { kind: "allowance", remaining: 350000, days: 14 }, "Zero days: correct days.");

visual(fitness, "visual-1", details(runs, "people joining a group run",
  "Before leaving for a weekend meetup", "Locate where a group run starts."),
  undefined, undefined,
  layout("Saturday run", ["6 AM", "Market Park gate"]),
  layout("Saturday meetup", ["6 AM at Market Park gate", "3 km group: benches; 5 km group: fountain"]));
visual(fitness, "visual-2", details(membership, "gym members",
  "Before choosing a class around their day", "Check available class times."),
  undefined, undefined,
  layout("Tuesday", ["Dance class 5 PM", "Studio A"]),
  layout("Tuesday classes", ["Dance 5 PM Studio A", "Stretching 6 PM Studio B"]));
visual(fitness, "visual-3", details(substitutes, "gym visitors",
  "Before trying an unfamiliar gym", "Check what equipment is available."),
  undefined, undefined,
  layout("Equipment", ["2 rowing machines", "Free weights available"]),
  layout("Equipment", ["2 rowing machines; 4 treadmills", "Dumbbells and exercise mats available"]));
interactive(fitness, "interactive-1", details(runs, "people joining a group run",
  "When choosing between distance groups", "Match a run to a distance the participant is looking for."),
  preset(["3 km: Market Park gate, 6 AM", "5 km: North fountain, 7 AM"]),
  { kind: "run", distanceKm: 6, groupDistancesKm: [3, 5], meetingPoints: ["Market Park gate, 6 AM", "North fountain, 7 AM"] },
  "Zero distance: correct target.");
interactive(fitness, "interactive-2", details(workouts, "people exercising during lunch",
  "When checking a routine against the break", "See the available minutes after setup and cleanup."),
  preset(["30-minute break: 20 minutes available", "45-minute break: 35 minutes available"]),
  { kind: "duration", breakMinutes: 45, setupMinutes: 5, cleanupMinutes: 5 }, "Too short: show 0 minutes.");
interactive(fitness, "interactive-3", details(workouts, "people following a fictional circuit",
  "During a circuit", "See which station is next."),
  preset(["After rowing: cycling next", "After cycling: stepping next"]),
  { kind: "circuit", stations: ["Rowing", "Cycling", "Stepping"], completed: 1 }, "After final station: show complete.");

visual(finance, "visual-1", details(shared, "friends planning a shared trip",
  "Before settling the trip costs", "See the sample costs by category."),
  undefined, undefined,
  layout("Weekend trip", ["Transport ₱600", "Food ₱900"]),
  layout("Trip costs", ["Transport ₱600; food ₱900", "Tickets ₱500; total ₱2,000"]));
visual(finance, "visual-2", details(savings, "people with an annual renewal",
  "Before the renewal date", "See the amount and date of an upcoming annual expense."),
  undefined, undefined,
  layout("Annual renewal", ["₱2,400", "Due July 1"]),
  layout("Renewal details", ["Annual software renewal ₱2,400", "Due July 1; current term ends June 30"]));
visual(finance, "visual-3", details(savings, "people saving for a purchase",
  "When reviewing a fictional savings milestone", "See how much of the sample goal is already set aside."),
  undefined, undefined,
  layout("Bicycle savings", ["₱5,000 saved", "Goal ₱10,000"]),
  layout("Bicycle savings", ["Goal ₱10,000; saved ₱5,000", "Milestone: halfway; ₱5,000 remaining"]));
interactive(finance, "interactive-1", details(shared, "housemates sharing groceries",
  "When dividing specific items from a receipt", "See which portion of specific costs belongs to a housemate."),
  preset(["Alex: rice ₱100 + soap ₱50 = ₱150", "Sam: eggs ₱80 + soap ₱50 = ₱130"]),
  { kind: "items", items: [{ label: "Rice", amount: 10000, people: 1 }, { label: "Soap", amount: 10000, people: 2 }] },
  "Zero sharers: correct count.");
interactive(finance, "interactive-2", details(savings, "people facing an annual expense",
  "When checking the amount to reserve per payday", "Spread a fictional annual expense across remaining paydays."),
  preset(["6 paydays: ₱400 each", "12 paydays: ₱200 each"]),
  { kind: "paydays", total: 240000, count: 12 }, "Zero paydays: correct count.");
interactive(finance, "interactive-3", details(bills, "workers comparing travel costs",
  "Before choosing a commuting option", "Compare the weekly sample fare totals for two routes."),
  preset(["Bus: ₱200 weekly", "Train: ₱300 weekly"]),
  { kind: "commute", days: 5, options: [{ label: "Bus", daily: 4000 }, { label: "Train", daily: 6000 }] },
  "Negative days: correct count.");

function entryKey(entry) {
  return [entry.interest, entry.row, entry.conceptId, entry.directionId].join(":");
}

// Only the curated pilot is released. Draft entries use separate local approvals.
function enableBeginnerPilot() {
  for (const item of pilotProjects) item.status = "reviewed";
}

function enableLocalBeginnerCatalog() {
  enableBeginnerPilot();
  const approvals = require("./beginnerLocalApprovals.json");
  for (const item of entries) {
    if (item.status === "preview" && approvals[entryKey(item)] === item.revision) item.status = "reviewed";
  }
}

module.exports = { approved: pilotProjects, projectsByInterest, enableBeginnerPilot, enableLocalBeginnerCatalog, entries, entryKey, demoFor };
