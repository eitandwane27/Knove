const assert = require("node:assert/strict");

function integer(value, minimum = 0) {
  assert.ok(Number.isSafeInteger(value) && value >= minimum, "Invalid integer sample input");
  return value;
}

function money(centavos) {
  integer(centavos);
  return "₱" + (centavos / 100).toLocaleString("en-US", {
    minimumFractionDigits: centavos % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  });
}

function exactShare(total, count) {
  integer(total);
  integer(count, 1);
  assert.equal(total % count, 0, "Sample split must be exact in centavos");
  return total / count;
}

function demoFor(entry) {
  const f = entry.facts;
  let result;
  switch (f.kind) {
    case "layout":
      assert.ok(f.heading && f.lines.length && f.lines.every(Boolean));
      if (entry.row === "guided") {
        assert.equal(f.lines.length, 2);
        assert.ok(f.lines.includes(f.emphasis));
      }
      result = [f.heading, ...f.lines].join(" | ");
      if (entry.row === "guided") result += " (emphasize first line)";
      break;
    case "preset":
      assert.ok(f.choices.length >= 2 && f.choices.every(Boolean));
      result = f.choices.join("; ");
      break;
    case "budget":
      assert.equal(f.parts.reduce((total, part) => total + integer(part.amount), 0), integer(f.salary));
      result = "Salary " + money(f.salary) + "; " + f.parts.map(p => p.label + " " + money(p.amount)).join("; ") + ".";
      break;
    case "sets":
      assert.ok(integer(f.completed) <= integer(f.total, 1), "Too many sets");
      result = f.exercise + ": " + f.completed + " of " + f.total + " sets complete.";
      break;
    case "barbell":
      assert.ok(integer(f.totalKg) >= integer(f.barKg, 1), "Target below bar weight");
      result = f.totalKg + " kg total, " + f.barKg + " kg bar: " + (f.totalKg - f.barKg) / 2 + " kg per side.";
      break;
    case "membership": {
      const walkIn = integer(f.visits) * integer(f.visitCost);
      const pass = integer(f.passCost);
      const difference = walkIn - pass;
      result = f.visits + " visits × " + money(f.visitCost) + " vs " + money(pass)
        + " pass: " + (difference ? money(Math.abs(difference)) + (difference > 0 ? " more." : " less.") : "same cost.");
      break;
    }
    case "savings":
      result = money(f.goal) + " goal ÷ " + money(integer(f.monthly, 1)) + "/month from zero: "
        + Math.ceil(f.goal / f.monthly) + " months.";
      break;
    case "split":
      result = money(f.total) + " ÷ " + f.people + " friends: " + money(exactShare(f.total, f.people)) + " each.";
      break;
    case "allowance":
      result = money(f.remaining) + " ÷ " + f.days + " days: " + money(exactShare(f.remaining, f.days)) + "/day.";
      break;
    case "run": {
      integer(f.distanceKm, 1);
      const distances = f.groupDistancesKm.map(distance => integer(distance, 1));
      assert.equal(distances.length, f.meetingPoints.length);
      const closest = distances.reduce((best, distance) =>
        Math.abs(distance - f.distanceKm) < Math.abs(best - f.distanceKm) ? distance : best);
      result = f.distanceKm + " km requested: closest group " + closest + " km, " + f.meetingPoints[distances.indexOf(closest)] + ".";
      break;
    }
    case "duration":
      result = integer(f.breakMinutes) + " minutes minus " + integer(f.setupMinutes) + " setup and " + integer(f.cleanupMinutes)
        + " cleanup: " + Math.max(0, f.breakMinutes - f.setupMinutes - f.cleanupMinutes) + " minutes available.";
      break;
    case "circuit":
      assert.ok(integer(f.completed) <= f.stations.length && f.stations.length > 0, "Invalid circuit progress");
      result = f.stations.join(", ") + "; " + f.completed + " completed: "
        + (f.completed === f.stations.length ? "complete." : f.stations[f.completed] + " next.");
      break;
    case "items": {
      const shares = f.items.map(item => exactShare(item.amount, item.people));
      result = f.items.map(item => item.label + " " + money(item.amount) + "/" + item.people).join("; ")
        + ": share " + money(shares.reduce((total, amount) => total + amount, 0)) + ".";
      break;
    }
    case "paydays":
      result = money(f.total) + " ÷ " + f.count + " paydays: " + money(exactShare(f.total, f.count)) + " per payday.";
      break;
    case "commute":
      result = integer(f.days) + " workdays; "
        + f.options.map(option => option.label + " " + money(option.daily) + "/day = " + money(option.daily * f.days)).join("; ") + ".";
      break;
    default:
      throw new Error("Unknown beginner sample kind: " + f.kind);
  }
  return "Sample: " + result + (entry.row === "update" ? " " + entry.failureCase : "");
}

module.exports = { demoFor };
