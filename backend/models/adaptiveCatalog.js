const { concepts: legacy } = require("./projectCatalog");
const { FORMAT_SLOTS } = require("./recommendationProfile");

const labels = { sports: "Basketball", gaming: "Gaming" };
const page = ["buildWebPage"];
const interactive = [...page, "addInteractivity"];
const local = [...interactive, "updateData"];
const synced = [...local, "manageState"];
const stored = [...local, "buildApi", "saveToDatabase"];
const related = [...stored, "relatedData"];
const weekend = "weekend";
const weeks = "few-weeks";
const month = "month-or-more";

// Technical release is independent of creative approval. See reviews/adaptive.md.
const released = new Set([
  "cap-repair", "late-swap", "playtime", "cooldown",
  "tip-off", "fixture-page", "warning", "phase-guide", "reveal-call", "foul-count", "reveal-rune", "spell-cost",
  "simulated", "stored", "synchronized", "conflict", "seasons", "shortlist", "comparison", "dispute",
  "ruling", "roster", "inbound", "server-filter", "quest-choice",
  "target", "matching", "platform-api",
]);

function version(id, level, minimumTime, requiredSkills, dataSource, decision, demoInput, visibleOutcome, failureCase, exclusions) {
  const kind = !requiredSkills.length ? "guided" : requiredSkills.length === 1 ? "static" : "interactive";
  return { id, level, minimumTime, requiredSkills, kind, dataSource, decision, demoInput, visibleOutcome,
    failureCase, exclusions, status: released.has(id) ? "reviewed" : "preview" };
}

function concept(interest, id, title, audience, situation, payoff, ...directions) {
  return { id, interest, label: labels[interest], title, audience, situation, payoff,
    levels: [...new Set(directions.map(d => d.level))], directions };
}

const beginner = (id, ...args) => version(id, "beginner", weekend, ...args);
const intermediate = (id, ...args) => version(id, "intermediate", ...args);
const advanced = (id, ...args) => version(id, "advanced", month, ...args);

const concepts = [
  concept("sports", "court-bulletin", "Match day bulletin", "families at a tournament",
    "The next tip-off is easy to confuse with a final score.", "Spot the next game at a glance.",
    beginner("tip-off", [], "Two fictional lines", "Set a heading and give the time a contrasting color.",
      'Heading "Court Two", line "Owls vs Suns", time "4 PM".', "4 PM stands out under Court Two.", "Keep the time legible on a phone.", "No scripts or controls."),
    beginner("fixture-page", page, "Sample fixtures", "Separate finished and upcoming games in a responsive layout.",
      "Owls 72–70 Suns final, Comets vs Jets next at 6 PM.", "Final and next tip-off remain distinct on a phone and laptop.", "Use labels even without color.", "No scripts or controls.")),
  concept("gaming", "boss-guide", "Boss encounter field guide", "first-time raiders",
    "A boss signals danger just before it strikes.", "Recognize the warning and find safe ground.",
    beginner("warning", [], "Fictional encounter text", "Set a heading and highlight the safe move in a contrasting color.",
      'Heading "Glass Wyrm", lines "Blue glow" and "Stand behind ice".', "The safe move stands out on a phone.", "Keep the warning readable.", "No controls or scripts."),
    beginner("phase-guide", page, "Two fictional phases", "Pair each warning with the right move in a responsive layout.",
      "Blue glow means hide behind ice. Red floor means move to stone.", "Each warning stays next to its move on mobile and laptop.", "Distinguish phases without relying on color.", "No controls or scripts.")),
  concept("sports", "whistle", "Make the Call", "rookie referees", "A foot on the arc changes a basket.",
    "Explain a close call with one replay note.",
    beginner("reveal-call", interactive, "One sample play", "Reveal the official ruling on a tap.", "A shooter touches the arc. Reveal the call.",
      "Two points because a foot touched the line.", "Keep the ruling hidden initially.", "No scoring engine."),
    beginner("foul-count", local, "One sample player", "Add a foul and replace the player's foul count with a bench warning at five.",
      "Mia has four fouls. Add one.", "Mia has five and must sit.", "Stop at five.", "No other views or history.")),
  concept("gaming", "rune-trial", "Dungeon Door Puzzle", "dungeon explorers", "One bad move wastes the last charge.", "Pick the safe route.",
    beginner("reveal-rune", interactive, "One fictional room", "Reveal a clue about the exit rune.",
      "Tap the clue beside a moon and sun door.", "The moon opens at dusk.", "Keep the clue hidden until requested.", "No inventory or game engine."),
    beginner("spell-cost", local, "Sample mana pool", "Cast a spell and update the remaining mana in one line.",
      "Cast a four-mana spell with six left.", "Two mana remain.", "A second cast leaves two.", "No combat engine or other views.")),
  concept("sports", "scoreboard", "Live Scoreboard & Match Tracker", "fans following a close game",
    "A three was actually a two.", "A single corrected play explains a tie instead of a lead.",
    intermediate("simulated", weeks, synced, "Local simulated plays", "Post a three then correct the same play to two. Recalculate score and feed.",
      "78–80 becomes 81–80. Correct the last shot.", "80–80 and one corrected feed entry.", "No duplicate play or premature win.", "No server or live feed."),
    advanced("stored", stored, "Single sample match document with embedded plays", "Save a correction through your own API and reopen the match.",
      "Change the last three at 81–80 to two.", "80–80 on reload with one corrected entry.", "A failed save keeps the previous score.", "No separate records, roles or live updates."),
    advanced("synchronized", [...related,"realtime"], "Related sample match and play records", "Correct a stored play and update a second browser with your familiar real-time method.",
      "Change the last three at 81–80 to two twice.", "Second browser shows 80–80 instantly and after reload.", "Repeating the correction changes nothing.", "No role checks, specific transport or live provider.")),
  concept("sports", "league", "Basketball League Management System", "league organizers",
    "A court cannot host simultaneous fixtures.", "Publish a usable court schedule.",
    advanced("conflict", related, "Seeded court and fixture records", "Reject a court clash, move the fixture and reopen the schedule.",
      "Two games on Court A at 6 PM. Move the second to 8 PM.", "Both fixtures reopen at distinct times.", "Reject the collision before writing.", "No bracket, roles or synchronization.")),
  concept("sports", "scouting", "Player Scouting & Performance Analytics", "coaches choosing a shooter",
    "Missing attempts can look like missed shots.", "Compare two shooters fairly.",
    intermediate("seasons", weeks, synced, "Local sample season lines", "Switch seasons and compare both players' shot distributions.",
      "In 2025 Kai made 3/6 threes, Jo has no attempts.", "Kai shows 50% and Jo shows unavailable.", "A missing season never becomes zero.", "No live stats or backend."),
    advanced("shortlist", related, "Seeded players and season records", "Save a two-player shortlist and reopen a season comparison.",
      "Shortlist Kai and Jo for 2025.", "Reopen to see Kai at 3/6 and Jo unavailable.", "Keep missing attempts distinct from misses.", "No live provider or user roles.")),
  concept("gaming", "price-history", "Game Finder and Price Tracker", "players watching a sale",
    "A discount can hide a cheaper deal.", "Check a game against a real budget.",
    intermediate("comparison", weeks, synced, "Local sample price snapshots", "Select a store and update a simple price bar chart and low-price label.",
      "Store A drops from $30 to $18. Store B is unavailable.", "A shows $18 as its low.", "Exclude the unavailable store.", "No chart library, scraping or live prices."),
    advanced("target", stored, "One saved target with a supplied sample price", "Save a target through your API and check a supplied price when reopening. Practice editing the same target.",
      "Save a $20 target then revisit with an $18 sample.", "Show $2 below target on return.", "Missing price shows unavailable and preserves the target.", "No second target, scheduled checks, external service or notifications.")),
  concept("gaming", "tournament", "Esports Tournament Platform", "tournament organizers",
    "Players report different winners.", "Keep a disputed result from advancing the wrong competitor.",
    advanced("dispute", [...related,"permissions"], "Seeded player and organizer accounts, match reports and bracket slot",
      "Freeze the slot on conflicting reports. Check organizer permission on the server and save the winner.",
      "A and B both claim victory. An organizer picks A twice.", "Only A advances once after reload.", "Reject a player edit and repeated advancement.", "No live updates or full bracket engine."),
    advanced("ruling", [...stored,"permissions"], "Seeded accounts and one disputed result document",
      "Check organizer access on your server before saving a ruling.", "A player tries to declare Blue the winner. An organizer confirms Blue.",
      "Blue remains the winner on reload.", "Deny the player edit.", "No related records, bracket progression or live updates.")),
  concept("gaming", "party-finder", "Multiplayer Party Finder", "players looking for a group",
    "A team needs an open role at the right time.", "Identify a party a player can join.",
    intermediate("matching", weeks, synced, "Local sample parties", "Filter parties by role and overlapping time. Update the count and list or display No matches.",
      "A healer is free 7–9 PM. One party needs one 8–10 PM. Then choose tank.", "Show the party with an 8–9 PM overlap. Tank shows No matches.", "Explain when no role fits.", "No server or real participants."),
    advanced("roster", related, "Seeded parties and role records", "Save one player in a role and reject a later duplicate claim.",
      "Add Nia then Sol as the only healer.", "Only Nia fills the role after reload.", "Reject Sol without replacing Nia.", "No concurrency guarantee or live matchmaking.")),
  concept("sports", "timeout-board", "Basketball Inbound Play Picker", "pickup captains", "A clock stoppage changes the best play.",
    "Match a play to the seconds left.",
    intermediate("inbound", weekend, interactive, "Two local sample plays", "Choose a clock scenario to show one suitable inbound play and why.",
      "Choose two seconds left.", "A quick catch and shoot replaces a slow drive.", "Show a prompt before selection.", "No timer or score tracking."),
    intermediate("server-filter", weeks, [...interactive,"useApi","buildApi"], "Sample plays on your server", "Request plays by seconds left from your own endpoint.",
      "Ask for plays under three seconds.", "Return a two-second quick shot and omit a five-second drive.", "Explain when no play fits.", "No storage or live provider.")),
  concept("gaming", "session-fit", "Quest Before Dinner", "players on a break", "Some quests take too long to finish.",
    "Find a quest that fits the break.",
    intermediate("quest-choice", weekend, interactive, "Two sample quest lengths", "Choose a break length to reveal a fitting quest and time left.",
      "Choose 15 minutes with a 12-minute raid and a 20-minute escort.", "Reveal the raid with three minutes spare.", "Explain if neither fits.", "Use fixed choices, no timer or list management.")),
  concept("gaming", "platform-check", "Console Game Compatibility Checker", "players shopping for a console game",
    "A store listing may be for a different platform.", "Avoid buying an incompatible edition.",
    intermediate("platform-api", weekend, [...interactive,"useApi"], "Familiar read-only game API with a supplied local fixture",
      "Look up supported platforms using a read-only API or local fixture. Compare a chosen console to the listing.",
      "Select Xbox for a sample PC-only game.", "Show Xbox is incompatible because only PC is listed.", "Use the fixture offline.", "No server, credentials or live service required.")),
];

const legacyChecks = {
  "cap-repair": [synced, "Keep the first four picks after an over-budget attempt."],
  "late-swap": [synced, "Preserve every other assignment."],
  playtime: [interactive, "Reject zero hours."],
  cooldown: [synced, "Include the first use at zero."],
};
for (const c of legacy) {
  for (const d of c.directions) {
    if (d.status !== "approved" || !Object.hasOwn(legacyChecks, d.id)) continue;
    const [skills, failure] = legacyChecks[d.id];
    concepts.push(concept(c.interest, c.id, c.title, c.audience, c.situation, c.payoff,
      intermediate(d.id, d.minimumTime, skills, d.dataSource, d.decision, d.demoInput, d.visibleOutcome, failure, d.exclusions)));
  }
}

// Slot identity is independent of level, budget and generated wording.
const reviewedFormats = new Set([
  "sports/spotlight", "sports/contrast", "sports/story", "sports/prediction", "sports/experiment", "sports/challenge",
  "gaming/spotlight", "gaming/contrast", "gaming/story", "gaming/prediction", "gaming/experiment", "gaming/challenge",
]);
const themes = {
  sports: {
    visual: [
      ["pickup fans", "Recognize a sixth player's specialty", "a bench player's signature move"],
      ["youth coaches", "Distinguish two defensive stances", "a difference in foot position"],
      ["local supporters", "Understand a comeback", "the turning point in a scoring run"],
    ],
    interactive: [
      ["point guards", "Read a trap", "a pass that escapes pressure"],
      ["shooters", "Adjust to a defender", "a different shot with more space"],
      ["rookie coaches", "Respond to a size mismatch", "a defensive assignment that protects the rim"],
    ],
  },
  gaming: {
    visual: [
      ["crafting players", "Recognize a rare ingredient", "a distinguishing mark on a herb"],
      ["new party members", "Tell two builds apart", "a tradeoff between armor and speed"],
      ["speedrunners", "Remember a shortcut", "the landmark before a hidden turn"],
    ],
    interactive: [
      ["puzzle players", "Predict a switch effect", "the gate a lever opens"],
      ["deck builders", "Swap a card", "a changed opening combo"],
      ["stealth players", "Choose a distraction", "a route past a guard"],
    ],
  },
};

for (const [interest, types] of Object.entries(themes)) {
  for (const [type, rows] of Object.entries(types)) {
    rows.forEach(([audience, situation, payoff], i) => {
      const id = FORMAT_SLOTS[type][i];
      const versions = type === "visual"
        ? [beginner(id, [], "Invent two short fictional lines", "Give exact heading text and highlight one line with color.",
            situation, payoff, "Ensure readable contrast.", "No scripts or controls."),
          beginner(id, page, "Invent fictional examples", "Arrange text to emphasize the key detail on phone and laptop.",
            situation, payoff, "Keep labels legible on narrow screens.", "No scripts or controls.")]
        : [beginner(id, interactive, "Local example", "Reveal a single explanation on click.",
            situation, payoff, "Hide the answer initially.", "No calculations or saving."),
          intermediate(id, weekend, interactive, "Two local examples", "Choose a scenario and reveal one consequence and why.",
            situation, payoff, "Handle no selection.", "No persistence or multiple views."),
          advanced(id, stored, "One saved sample document", "Save a decision through your own API and reopen its consequence.",
            situation, payoff, "Preserve the last decision on failure.", "No linked records, roles or live updates.")];
      for (const d of versions) {
        d.format = true;
        if (reviewedFormats.has(interest + "/" + id)) d.status = "reviewed";
      }
      concepts.push(concept(interest, "inspired-" + interest, id, audience, situation, payoff, ...versions));
    });
  }
}

module.exports = { concepts };
