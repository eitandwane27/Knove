const catalogVersion = "2026-12-16.2";
// Only directions with an accepted sample in recommendation-samples.md.
const reviewed = new Set(["my-starting-five/cap-repair", "draft-night/late-swap", "pc-or-pass/playtime", "patch-diff/cooldown"]);
const interactive = ["buildWebPage", "addInteractivity"];
const stateful = [...interactive, "manageState"];
const shared = [...stateful, "useApi", "buildApi", "saveToDatabase", "addSignIn"];

function draft(id, decision, dataSource, demoInput, visibleOutcome, exclusions, requiredSkills = stateful, minimumTime = "few-weeks") {
  return { id, decision, dataSource, demoInput, visibleOutcome, exclusions, requiredSkills, minimumTime, status: "draft" };
}

const directionsByConcept = {
  "shot-clock": [
    draft("last-possession", "Shoot or pass before the buzzer?", "One illustrated sample possession",
      "Down two, three seconds left, double teamed with a teammate open in the corner. Choose pass.",
      "Reveal the open three and explain why the pass beats a contested shot. Explain the other choice too.",
      ["Generic right or wrong message", "Live game feed"], interactive, "weekend"),
  ],
  "rage-meter": [
    draft("break-point", "Queue again or take a break?", "Sample recent results and one new result",
      "After two losses, log another loss.", "Show a three-loss streak and suggest a playful five-minute timeout. A win resets the streak.",
      ["Medical advice", "Only counting wins"]),
  ],
  "guess-the-game": [
    draft("picture-clue", "Can friends identify a game from one detail?", "One original game scene with CSS masks",
      "Guess wrong twice, then enter the sample answer.", "Reveal another tile per miss and the full scene on success. Ignore blank guesses.",
      ["Unlicensed artwork", "Text-only trivia"]),
  ],
  "my-shot": [
    draft("hot-zone", "Where should I take my next shot?", "Clickable court zones with sample attempts",
      "Left wing 1/2, corner 1/2. Mark a corner make.", "Highlight the corner at 2/3 and show both fractions. Ignore empty zones.",
      ["Overall percentage only"]),
  ],
  "what-if": [
    draft("era-matchup", "Which team wins under a different scoring rule?", "Illustrative stats from two sample eras",
      "Team A makes 12 twos, B makes 9 threes. Change the three-point value to two.",
      "The winner flips from B (27–24) to A (24–18). Explain the scoring change and reject invalid values.",
      ["Unexplained random winner", "Invented historical claims"]),
  ],
  "coachs-clipboard": [
    draft("cut-timing", "When should the cutter move?", "Court grid with two numbered players and two beats",
      "Place a cutter on the wing, mark the basket on beat two and press replay.",
      "Show the route and move the cutter on beat two. Flag overlapping player positions.",
      ["Static drawing", "Video editing"], stateful, "month-or-more"),
  ],
  "achievement-unlocked": [
    draft("quest-stats", "Which task levels up my character?", "Sample tasks with attribute points",
      "At 8/10 focus, complete a two-point study quest.", "Level up focus while strength stays unchanged. Prevent double credit.",
      ["Plain checklist"]),
  ],
  "king-of-the-court": [
    draft("verified-win", "Who leads when teammates change?", "Seeded accounts, two pickup games and a local API",
      "A player wins with a new teammate. Confirm from a demo opponent account.",
      "Only confirmed results add a win to each winner after reload. Reject self-confirmation and duplicate votes.",
      ["Team-only standings", "Real users required"], shared, "month-or-more"),
  ],
  "memory-card": [
    draft("group-recap", "Which moments defined our gaming year?", "Seeded private group and dated text memories in the app database",
      "Add a March comeback from a second demo account. Open March in the group recap.",
      "Reveal both friends’ highlights in date order after reload. Deny access to a nonmember.",
      ["Public guestbook", "Video processing", "Real friends required"], shared, "month-or-more"),
  ],
  "my-starting-five": [
    draft("cap-repair", "Which fifth player fits?", "Sample roster with prices",
      "Four picks cost $13 of $15. Try a $3 player, then a $2 player.",
      "Flag $16 as $1 over and keep four picks. Show all five on court at $15 after replacement.",
      ["Static lineup", "Allowing an over-budget lineup"]),
  ],
  "pc-or-pass": [
    draft("playtime", "Is the game worth buying at my likely playtime?", "User-entered price, hours and target",
      "₱900, 30 hours, ₱40/hour target. Change hours to 15.",
      "₱30/hour passes. At 15 hours ₱60/hour exceeds the target. Reject zero hours.",
      ["Price list", "Verdict without cost per hour"], interactive, "weekend"),
  ],
  "draft-night": [
    draft("late-swap", "Which one-for-one swap restores balance?", "Sample teams with player ratings",
      "Teams [8,4] and [7,5] tie. A late 6 joins the first team.",
      "Swap 8 for 5 to reduce the gap from 6 to 0 (15 each). Preserve the other assignments.",
      ["Redrafting everyone", "Showing only team totals"]),
    draft("initial-split", "How should we split the full roster?", "Sample roster with player ratings",
      "Four unassigned players rated 8, 7, 5, 4.",
      "Pair 8 with 4 and 7 with 5. Show both totals of 12 and a gap of 0.",
      ["Random shuffle without a balance check", "Trading between existing teams"]),
  ],
  "patch-diff": [
    draft("cooldown", "Does the change unlock another use?", "Sample before and after ability stats",
      "Cooldown drops from 10 to 9 seconds. First use at 0, encounter ends at second 27 inclusive.",
      "Show 0,10,20 versus 0,9,18,27 on synchronized timelines: 3 versus 4 uses.",
      ["Only a percentage change", "Ignoring the first use"]),
  ],
};

function concept(id, title, interest, level, audience, situation, payoff) {
  const directions = (directionsByConcept[id] ?? []).map(direction =>
    reviewed.has(id + "/" + direction.id) ? { ...direction, status: "approved" } : direction);
  return { id, title, interest, level, audience, situation, payoff, directions,
    status: directions.some(d => d.status === "approved") ? "approved" : directions.length ? "draft" : "held" };
}

const concepts = [
  concept("my-starting-five", "My Starting Five", "sports", "Beginner", "fantasy fans", "A favorite pick might break the budget.", "Pick five players under a $15 cap and see the lineup on court."),
  concept("shot-clock", "Beat the Shot Clock", "sports", "Beginner", "pickup guards", "The clock is running down on a close possession.", "Choose a play under time pressure and see scenario-specific feedback."),
  concept("draft-night", "Pickup Draft Night", "sports", "Beginner", "pickup organizers", "Friends want fair teams as players arrive.", "Divide friends into balanced teams and show the rating difference."),
  concept("rage-meter", "Rage Meter", "gaming", "Beginner", "ranked players", "A losing streak makes it hard to decide when to stop.", "Turn a session log into a playful break suggestion."),
  concept("guess-the-game", "Guess the Game", "gaming", "Beginner", "trivia hosts", "Friends need a clue without spoiling the answer.", "Reveal more of a permitted screenshot with each wrong guess."),
  concept("pc-or-pass", "Game Cost per Hour Calculator", "gaming", "Beginner", "budget gamers", "A sale ends tonight and playtime is uncertain.", "Compare cost per hour against a personal entertainment budget."),
  concept("my-shot", "Basketball Shot Chart", "sports", "Beginner to intermediate", "shooters", "Practice attempts are scattered across the court.", "Mark makes and misses on a court and discover the strongest shooting zone."),
  concept("what-if", "Basketball Matchup Simulator", "sports", "Intermediate", "basketball fans", "Friends debate teams from different eras.", "Simulate a historical matchup using labeled stats and explain the outcome."),
  concept("posterized", "Player Card Maker", "sports", "Intermediate", "teammates", "A pickup highlight deserves a shareable keepsake.", "Turn an uploaded photo and ratings into an exportable player card."),
  concept("coachs-clipboard", "Coach's Clipboard", "sports", "Intermediate", "coaches", "Players need to see the timing of a set play.", "Position players, draw routes and replay a play."),
  concept("patch-diff", "Patch Diff", "gaming", "Intermediate", "strategy players", "A small cooldown change could alter an encounter.", "Compare two versions and show how a stat change affects an encounter."),
  concept("achievement-unlocked", "RPG Task Tracker", "gaming", "Intermediate", "students", "Daily chores feel disconnected from progress.", "Complete real tasks and see different character attributes grow over time."),
  concept("clutch-or-choke", "Match Replay Analyzer", "gaming", "Intermediate", "competitive players", "A close loss needs a specific moment to review.", "Scrub through a match file to find a turning point."),
  concept("run-it-back", "Run It Back Highlight Editor", "sports", "Advanced", "video editors", "A highlight is buried in a full game.", "Mark a moment and extract a playable clip from a recording."),
  concept("dayo", "Pickup Game Finder", "sports", "Advanced", "visiting players", "A nearby court may already be full.", "Find a nearby game with an opening and claim the last available spot."),
  concept("king-of-the-court", "King of the Court Rankings", "sports", "Advanced", "league organizers", "Pickup teams change between games.", "Verify a pickup result and update individual rankings across changing teams."),
  concept("memory-card", "Multiplayer Memory Book", "gaming", "Advanced", "gaming groups", "Old sessions are scattered across friends’ devices.", "Combine friends' gaming memories into a shared interactive recap."),
];

module.exports = { catalogVersion, concepts };
