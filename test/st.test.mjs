import test from "node:test";
import assert from "node:assert/strict";
import { Plc } from "../src/plc.mjs";
import { parseTime } from "../src/lexer.mjs";

const program = (vars, body) => `PROGRAM T\n${vars}\n${body}\nEND_PROGRAM`;
function once(vars, body, inputs = {}) {
  const plc = new Plc(program(vars, body));
  for (const [k, v] of Object.entries(inputs)) plc.setInput(k, v);
  plc.scan();
  return plc;
}

test("operator precedence follows IEC: NOT > AND > XOR > OR", () => {
  const plc = once("VAR_INPUT A, B, C : BOOL; END_VAR VAR_OUTPUT Y, Z : BOOL; END_VAR",
    "Y := A OR B AND NOT C; Z := (A OR B) AND NOT C;", { A: true, C: true });
  assert.equal(plc.read("Y"), true);
  assert.equal(plc.read("Z"), false);
});

test("INT math truncates and wraps at 16 bits, REAL math does not", () => {
  const plc = once("VAR I, W : INT; R : REAL; D : DINT; END_VAR",
    "I := 7 / 2; W := 32767 + 1; R := 7.0 / 2; D := 100000;");
  assert.equal(plc.read("I"), 3);
  assert.equal(plc.read("W"), -32768);
  assert.equal(plc.read("R"), 3.5);
  assert.equal(plc.read("D"), 100000);
});

test("IF / ELSIF / ELSE picks one branch", () => {
  const body = "IF X > 10 THEN Y := 1; ELSIF X > 5 THEN Y := 2; ELSE Y := 3; END_IF;";
  const vars = "VAR_INPUT X : INT; END_VAR VAR_OUTPUT Y : INT; END_VAR";
  assert.equal(once(vars, body, { X: 20 }).read("Y"), 1);
  assert.equal(once(vars, body, { X: 7 }).read("Y"), 2);
  assert.equal(once(vars, body, { X: 1 }).read("Y"), 3);
});

test("CASE supports lists, ranges and ELSE", () => {
  const vars = "VAR_INPUT S : INT; END_VAR VAR_OUTPUT Y : INT; END_VAR";
  const body = "CASE S OF 0: Y := 10; 1, 2: Y := 20; 3..5: Y := 30; ELSE Y := -1; END_CASE;";
  assert.deepEqual([0, 2, 4, 9].map((s) => once(vars, body, { S: s }).read("Y")), [10, 20, 30, -1]);
});

test("time literals, comments, functions and initial values", () => {
  assert.equal(parseTime("1m30s", 1), 90000);
  assert.equal(parseTime("1s500ms", 1), 1500);
  const plc = once("VAR T1 : TIME := T#2s; L : REAL; M : INT := 5; END_VAR",
    "(* block comment *)\n// line comment\nL := LIMIT(0.0, INT_TO_REAL(M) * 30.0, 100.0); M := REAL_TO_INT(2.6) + MAX(1, 2);");
  assert.equal(plc.read("T1"), 2000);
  assert.equal(plc.read("L"), 100);
  assert.equal(plc.read("M"), 5);
});

test("located variables with AT are accepted", () => {
  const plc = once("VAR_INPUT B AT %IX0.0 : BOOL; END_VAR VAR_OUTPUT L AT %QX0.0 : BOOL; END_VAR", "L := B;", { B: true });
  assert.equal(plc.read("L"), true);
});

test("function block outputs can be read with dot or written with =>", () => {
  const vars = "VAR_INPUT B : BOOL; END_VAR VAR_OUTPUT Q1, Q2 : BOOL; END_VAR VAR E : R_TRIG; END_VAR";
  const plc = once(vars, "E(CLK := B, Q => Q1); Q2 := E.Q;", { B: true });
  assert.equal(plc.read("Q1"), true);
  assert.equal(plc.read("Q2"), true);
  assert.equal(plc.read("E.Q"), true);
});

test("inputs are read once per scan, outputs written at the end", () => {
  const plc = new Plc(program("VAR_INPUT B : BOOL; END_VAR VAR_OUTPUT L : BOOL; END_VAR", "L := B;"), { scanMs: 10 });
  plc.setInput("B", true);
  assert.equal(plc.read("L"), false);
  plc.scan();
  assert.equal(plc.read("L"), true);
  assert.equal(plc.now, 10);
});

test("helpful errors", () => {
  assert.throws(() => new Plc(program("VAR_INPUT B : BOOL; END_VAR", "B := TRUE;")), /only read it/);
  assert.throws(() => new Plc(program("VAR X : INT; END_VAR", "X := Y;")), /Y is not declared/);
  assert.throws(() => new Plc(program("VAR X : WORDY; END_VAR", "")), /unknown type/);
  assert.throws(() => new Plc(program("VAR T1 : TON; END_VAR VAR X : BOOL; END_VAR", "X := T1;")), /T1\.Q/);
  assert.throws(() => new Plc(program("VAR T1 : TON; END_VAR", "T1(FOO := TRUE);")), /no input FOO/);
  assert.throws(() => new Plc(program("VAR X : INT; END_VAR", "X := 1 +;")), /Line 3: expected a value/);
  assert.throws(() => once("VAR X : INT; END_VAR", "X := 1 / 0;"), /division by zero/);
});
