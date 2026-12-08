import test from "node:test";
import assert from "node:assert/strict";
import { BLOCKS, createBlock } from "../src/blocks.mjs";

// Drive one block through a list of [time, inputs] and return its state after each call.
function drive(type, calls) {
  const s = createBlock(type);
  return calls.map(([now, inputs]) => {
    Object.assign(s, inputs);
    BLOCKS[type].run(s, now);
    return { ...s };
  });
}

test("TON turns on after PT and resets when IN drops", () => {
  const r = drive("TON", [[0, { IN: true, PT: 100 }], [90, {}], [100, {}], [150, { IN: false }], [160, { IN: true }], [250, {}]]);
  assert.deepEqual(r.map((s) => s.Q), [false, false, true, false, false, false]);
  assert.equal(r[1].ET, 90);
  assert.equal(r[2].ET, 100);
  assert.equal(r[3].ET, 0);
});

test("TOF stays on for PT after IN drops", () => {
  const r = drive("TOF", [[0, { IN: false, PT: 100 }], [10, { IN: true }], [20, { IN: false }], [110, {}], [120, {}]]);
  assert.deepEqual(r.map((s) => s.Q), [false, true, true, true, false]);
});

test("TP gives one fixed pulse and ignores edges while it runs", () => {
  const r = drive("TP", [[0, { IN: true, PT: 100 }], [20, { IN: false }], [30, { IN: true }], [100, {}], [110, {}], [120, { IN: false }], [130, { IN: true }]]);
  assert.deepEqual(r.map((s) => s.Q), [true, true, true, false, false, false, true]);
});

test("R_TRIG and F_TRIG are on for one call only", () => {
  const clk = [false, true, true, false, false, true];
  const rise = drive("R_TRIG", clk.map((c, i) => [i, { CLK: c }])).map((s) => s.Q);
  const fall = drive("F_TRIG", clk.map((c, i) => [i, { CLK: c }])).map((s) => s.Q);
  assert.deepEqual(rise, [false, true, false, false, false, true]);
  assert.deepEqual(fall, [false, false, false, true, false, false]);
});

test("SR is set-dominant, RS is reset-dominant", () => {
  assert.equal(drive("SR", [[0, { S1: true, R: true }]])[0].Q1, true);
  assert.equal(drive("RS", [[0, { S: true, R1: true }]])[0].Q1, false);
  const rs = drive("RS", [[0, { S: true }], [1, { S: false }], [2, { R1: true }]]).map((s) => s.Q1);
  assert.deepEqual(rs, [true, true, false]);
});

test("CTU counts rising edges, R resets, Q at PV", () => {
  const calls = [];
  for (let i = 0; i < 3; i++) calls.push([i * 2, { CU: true, PV: 2 }], [i * 2 + 1, { CU: false }]);
  calls.push([10, { R: true }]);
  const r = drive("CTU", calls);
  assert.deepEqual(r.map((s) => s.CV), [1, 1, 2, 2, 3, 3, 0]);
  assert.equal(r[2].Q, true);
  assert.equal(r[6].Q, false);
});

test("CTD loads PV and counts down to Q", () => {
  const r = drive("CTD", [[0, { LD: true, PV: 2 }], [1, { LD: false, CD: true }], [2, { CD: false }], [3, { CD: true }]]);
  assert.deepEqual(r.map((s) => s.CV), [2, 1, 1, 0]);
  assert.equal(r[3].Q, true);
});
