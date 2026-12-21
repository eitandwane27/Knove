import assert from "node:assert/strict";
import { test } from "node:test";
import { entrance, placement, scrollSpring, settle, turn } from "../src/landingMotion.js";
import { introFrame, introDuration } from "../src/introMotion.js";

test("the half-speed opening ends when the logo reaches the navbar", () => {
  assert.equal(introFrame(0).reveal, 0);
  assert.equal(introFrame(256).reveal, 0);
  assert.equal(introFrame(950).reveal, 1);
  assert.equal(introFrame(950).glide, 0);
  assert.ok(introFrame(1400).glide > 0 && introFrame(1400).glide < 1);
  assert.equal(introFrame(1800).glide, 1);
  assert.equal(introDuration, 1800);
  assert.equal(introFrame(1700).letterOffset, 0);
  assert.equal(introFrame(introDuration).letterOffset, 0);
  assert.deepEqual(introFrame(1965), introFrame(introDuration));
});

test("the page opens during the glide", () => {
  assert.equal(introFrame(1149).phase, "opening");
  assert.equal(introFrame(1150).phase, "reveal");
  assert.equal(introFrame(1249).phase, "reveal");
  assert.equal(introFrame(1250).phase, "done");
});

test("the cards emerge over the same interval as the reference", () => {
  assert.equal(entrance(.12), 0);
  assert.equal(entrance(.245), .5);
  assert.equal(entrance(.37), 1);
  const hidden = placement(0, 0, 0, 0, 0);
  assert.equal(hidden.opacity, 0);
  assert.equal(hidden.x, 120);
  assert.equal(hidden.blur, 8.8);
});

test("scroll adds to idle rotation and stops turning when the grid starts", () => {
  assert.deepEqual(scrollSpring, { stiffness: 160, damping: 32, mass: .4 });
  assert.equal(turn(0), 0);
  assert.equal(turn(.43), Math.PI * .55);
  assert.equal(turn(.86), Math.PI * 1.1);
  assert.equal(turn(1), turn(.86));
  const still = placement(0, 1, 0, 0, 0);
  const drifting = placement(0, 1, 0, 0, .08);
  const scrolling = placement(0, 1, 0, turn(.2), .08);
  assert.ok(still.x > drifting.x && drifting.x > scrolling.x);
  assert.ok(still.y < drifting.y && drifting.y < scrolling.y);
});

test("near cards cross the logo and far cards shrink, dim and blur", () => {
  const front = placement(0, 1, 0, Math.PI / 2, 0);
  const back = placement(0, 1, 0, -Math.PI / 2, 0);
  assert.deepEqual([front.y, front.scale, front.blur, front.opacity, front.z], [270, 1, 0, 1, 20]);
  assert.deepEqual([back.y, back.scale, back.blur, back.opacity, back.z], [-210, .7, 1.6, .55, 5]);
});

test("the nine cards stop in a 3 by 3 grid and ignore accumulated drift", () => {
  assert.equal(settle(.86), 0);
  assert.equal(settle(.98), 1);
  for (let i = 0; i < 9; i++) {
    const p = placement(i, 1, settle(.98), turn(.98), 123);
    assert.ok(Math.abs(p.x - (i % 3 - 1) * 316) < 1e-9);
    assert.ok(Math.abs(p.y - (Math.floor(i / 3) - 1) * 204 - 40) < 1e-9);
    assert.deepEqual([p.scale, p.blur, p.opacity, p.z], [1, 0, 1, 30]);
    assert.equal(Math.abs(p.rotateY), 0);
  }
});
