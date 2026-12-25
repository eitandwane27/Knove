import test from "node:test";
import assert from "node:assert/strict";
import * as quiz from "../src/quizSession.js";

test("quick removal requires untouched progress but retains identity across reload", () => {
  const project = { _id: "id", savedAt: "now", status: "not-started", completedStepKeys: [] };
  assert.equal(quiz.projectReceipt(project).quick, true);
  for (const change of [{status: "ongoing"}, {completedStepKeys: ["firstTask"]}]) {
    const receipt = quiz.projectReceipt({ ...project, ...change });
    const saved = quiz.restoreSession({ recommendation: { brief: { title: "Idea", firstVersion: "Build" } },
      recommendationSaved: true, receipt });
    assert.deepEqual(saved.receipt, { id: "id", savedAt: "now", quick: false });
  }
});
