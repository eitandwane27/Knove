const { existsSync } = require("node:fs");
const { join } = require("node:path");
const { entries, entryKey } = require("./beginnerCatalog");

// Local previews can use the reviewed examples without shipping the review files.
const localFile = join(__dirname, "../../docs/approved-beginner-references.json");
module.exports = existsSync(localFile)
  ? require(localFile).filter(ref => ref.decision === "Keep")
  : entries.map(entry => ({
      id: entryKey(entry),
      category: entry.interest === "fitness" ? "Fitness" : "Personal Finance",
      level: entry.row[0].toUpperCase() + entry.row.slice(1),
      title: entry.title ?? entry.need.replace(/\.$/, ""),
      idea: [entry.situation, entry.need].join(". "),
    }));
