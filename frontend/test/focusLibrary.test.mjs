import test from "node:test";
import assert from "node:assert/strict";
import { selectLibrary, libraryReducer, initialLibrary } from "../src/focusLibrary.js";

const a = { _id: "a", brief: { title: "Zoo" }, status: "done" };
const b = { _id: "b", brief: { title: "Alpha" }, status: "ongoing" };
const c = { ...b, _id: "c" };
const library = { projects: Object.freeze([a, b, c]), pinnedProjectId: "a" };

test("unsaving waits for success, removes the pin and updates counts", () => {
  const state = { ...initialLibrary(), library };
  const action = { account: null, generation: 0, id: 1, lock: "a", unsave: true };
  const pending = libraryReducer(state, { ...action, type: "begin" });
  assert.equal(libraryReducer(pending, { ...action, type: "failure" }).library, library);
  const result = libraryReducer(pending, { ...action, type: "success" });
  assert.equal(result.library.pinnedProjectId, null);
  assert.equal(selectLibrary(result.library).counts.all, 2);
  assert.deepEqual(result.library.projects, [b, c]);
});

test("counts include the pin before status filtering and ties retain saved order", () => {
  assert.equal(selectLibrary(library).featured, a);
  const result = selectLibrary(library, { status: "ongoing" });
  assert.equal(result.featured, undefined);
  assert.equal(result.counts.all, 3);
  assert.equal(result.counts.done, 1);
  assert.deepEqual(result.rows, [b, c]);
  assert.deepEqual(selectLibrary(library, { query: "  ALp " }).rows, [b, c]);
  assert.deepEqual(selectLibrary(library, { query: "no" }).rows, []);
  assert.deepEqual(selectLibrary({ projects: library.projects }, { sort: "title" }).rows, [b, c, a]);
});

test("locks, retries and late responses retain only confirmed account data", () => {
  const scope = { account: "A", generation: 1 };
  let state = initialLibrary();
  const apply = action => state = libraryReducer(state, { ...scope, ...action });
  apply({ type: "load" });
  apply({ type: "loaded", library });
  const pin = { lock: "pin", id: 1, pinnedProjectId: "b" };
  const step = { lock: "a", id: 2, key: "firstTask", completed: false };
  const status = { lock: "b", id: 3, status: "done" };
  for (const op of [pin, step, status, { lock: "a", id: 4, status: "ongoing" }]) apply({ ...op, type: "begin" });
  assert.equal(state.pending.a.id, 2);
  apply({ ...status, type: "success", result: { project: { ...b, status: "done" } } });
  for (const op of [pin, step]) apply({ ...op, type: "failure", message: "Offline" });
  assert.equal(state.library.projects[0], a);
  assert.equal(state.library.pinnedProjectId, "a");
  assert.equal(state.errors.a.completed, false);
  apply({ ...state.errors.pin, type: "begin", id: 5 });
  apply({ ...pin, type: "success", result: { pinnedProjectId: "c" } });
  assert.equal(state.library.pinnedProjectId, "a");
  apply({ ...pin, id: 5, type: "success", result: { pinnedProjectId: "b" } });
  apply({ type: "loaded", library });
  assert.equal(state.library.pinnedProjectId, "b");
  assert.equal(state.library.projects[1].status, "done");
  apply({ ...step, type: "begin" });
  apply({ type: "load", account: null, generation: 2 });
  apply({ ...step, type: "success", result: { project: a } });
  apply({ type: "loaded", library });
  assert.equal(state.library, null);
});
