const categories = require("./beginner.generated.json");

module.exports = Object.values(categories).flatMap(({ meta, references, projects }) =>
  projects.filter(p => references.includes(p.ref)).map(p => ({
    id: p.ref, interest: meta.interest, category: meta.label, row: p.row,
    level: p.row[0].toUpperCase() + p.row.slice(1),
    title: p.title, idea: p.description,
  })));
