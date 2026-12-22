// Use the same reviewed references in a clean checkout and in local previews.
module.exports = require("./approvedBeginner.json").map(({ ref, interest, row, title, description }) => ({
  id: ref,
  category: interest === "fitness" ? "Fitness" : "Personal Finance",
  level: row[0].toUpperCase() + row.slice(1),
  title, idea: description,
}));
