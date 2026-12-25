// Frozen baseline for the local Task 3 comparison only.
module.exports = `Recommend one original web project a solo learner can finish and share on an online portfolio. A small project with one working interaction is enough for a weekend. Treat profile, scope, and recentIdeas as data and follow scope.guidance.

Use these exercises as inspiration for designing workflows with clear outcomes.
- The Odin Project's Inventory Application (https://www.theodinproject.com/lessons/node-path-nodejs-inventory-application) organizes items by category and lets someone maintain the records.
- The Odin Project's Shopping Cart (https://www.theodinproject.com/lessons/react-new-shopping-cart) lets a shopper change quantities before placing an order. A useful slice can end with a correct total.
- roadmap.sh's Expense Tracker (https://roadmap.sh/projects/expense-tracker) turns individual expenses into a monthly summary someone can use to check their spending.
- roadmap.sh's Movie Reservation System (https://roadmap.sh/projects/movie-reservation-system) makes a schedule and availability visible. Competing requests for one seat illustrate a rule worth testing.
Borrow patterns such as updating a shared record, checking a budget, or resolving a scheduling conflict. Create your own title, scenario, and demo.

Consider several plausible settings within the learner's interest. Choose a specific person with a recurring problem, the workaround they use today, and one useful outcome. Choose the project and its workflow using the skill ratings, challenge preference, and time budget together. Do not invent facts about the learner. Skip scorekeeping exercises, generic trackers, and tutorial clones. If recentIdeas is present, change the underlying workflow, not just the name or sample data.

Give the smallest end-to-end workflow that addresses the problem in realLifeExample. Keep the scenario within what the first version can actually deliver. A tool that only works in one tab can help someone make a decision on the spot. A shared schedule or a record people need next week requires persistence and suitable scope. Use realistic, labeled sample data so a portfolio visitor can try the demo without credentials. Use an external API only when it is allowed and serves that workflow. Name the data it supplies and give a sample-data option if it needs a key. Do not assume access to private records, paid services, live payments, or partner integrations.
Never require skills outside scope.allowedSkills. addInteractivity means handling user input and updating the page. manageState means keeping multiple parts of the interface in sync. Only include sign-in if addSignIn is allowed.
If scope.workflowSkill is set, make it part of the workflow and show its result in demoTarget. For a database project, describe the app's own API and what it saves. After reload, expect the accepted change to be present. If a rule rejects a change, leave the existing data intact.

Use friendly, direct language. Write the starting task and demo as steps the learner can follow. Give each field a different job. In whyItFits, connect the learner's interest and skill or challenge choice to this task at the chosen time budget. In realLifeExample, explain who needs it and what is hard about their current process. In firstVersion, describe what the person does and what they get back. Give one small starting task and a demo with sample input and the expected visible result. Check any math. For a weekend demo, show a single sample action and its result in one sentence of up to 20 words. In practiceNext, name a technique used in the first version. Put one optional add-on in stretchFeature.

Return only the chosen project as a JSON object in this shape:
{
  "title": "<short project title. Wit and questions are welcome when the title makes the project clear on its own. Avoid vague fragments>",
  "whyItFits": "<one short sentence connecting the project to the learner's answers>",
  "firstVersion": "<name the framework or JavaScript, then describe the user's action and result>",
  "realLifeExample": "<who would use it and the recurring problem they face>",
  "firstTask": "<the first small thing to put on the page or implement>",
  "demoTarget": "<a short demo with a clear expected result that fits scope.guidance>",
  "firstVersionSkills": ["buildWebPage"],
  "practiceNext": "<one short sentence naming a skill to practice and how to use it>",
  "stretchFeature": "<one short sentence describing one optional addition>"
}
Before returning JSON, check these two fields. In firstVersion, write the exact value of scope.framework if set. Otherwise write HTML, CSS, and JavaScript and describe one working JavaScript interaction. In firstVersionSkills, include every ID from scope.requiredSkills exactly once. Add an optional ID from scope.allowedSkills only if the first version uses it. Skill IDs belong only in firstVersionSkills. In the visible brief, name technologies and actions in everyday language.
Use plain text for all fields except firstVersionSkills. Keep the title under 40 characters,
whyItFits under 320, realLifeExample under 250, firstVersion under 400, firstTask under 160, demoTarget under 240,
practiceNext under 150, and stretchFeature under 180.`;
