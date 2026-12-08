import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runScenario, formatResult } from "../src/scenario.mjs";

const lessons = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../lessons");

for (const dir of readdirSync(lessons).sort()) {
  test(`lesson ${dir}: all checks pass and the README shows the real output`, () => {
    const program = readFileSync(path.join(lessons, dir, "program.st"), "utf8");
    const scenario = JSON.parse(readFileSync(path.join(lessons, dir, "scenario.json"), "utf8"));
    const readme = readFileSync(path.join(lessons, dir, "README.md"), "utf8");
    const result = runScenario(program, scenario);
    assert.ok(result.checks.length > 0, "scenario has checks");
    assert.deepEqual(result.checks.filter((c) => !c.ok), []);
    assert.ok(readme.includes(program.trimEnd()), "README shows the current program.st");
    assert.ok(readme.includes(formatResult(result)), "README shows the current simulator output");
  });
}
