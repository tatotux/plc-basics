#!/usr/bin/env node
// Usage:
//   node src/cli.mjs lessons/03-start-stop/program.st --scenario lessons/03-start-stop/scenario.json
//   node src/cli.mjs --all        run every lesson and its checks

import { readFileSync, readdirSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runScenario, formatResult } from "./scenario.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function usage() {
  console.log(`Usage:
  node src/cli.mjs <program.st> --scenario <scenario.json> [--scan <ms>]
  node src/cli.mjs --all`);
}

function run(programFile, scenarioFile, scanMs) {
  const source = readFileSync(programFile, "utf8");
  const scenario = JSON.parse(readFileSync(scenarioFile, "utf8"));
  if (scanMs) scenario.scanMs = scanMs;
  return runScenario(source, scenario);
}

const args = process.argv.slice(2);
try {
  if (args.includes("--all")) {
    const dir = path.join(root, "lessons");
    let failed = 0;
    for (const name of readdirSync(dir).sort()) {
      const program = path.join(dir, name, "program.st");
      const scenario = path.join(dir, name, "scenario.json");
      if (!existsSync(program) || !existsSync(scenario)) continue;
      const r = run(program, scenario);
      const bad = r.checks.filter((c) => !c.ok).length;
      failed += bad;
      console.log(`${bad ? "FAIL" : "ok  "}  ${name}  (${r.checks.length - bad}/${r.checks.length} checks, ${r.scans} scans)`);
    }
    process.exit(failed ? 1 : 0);
  }
  const programFile = args.find((a) => a.endsWith(".st"));
  const si = args.indexOf("--scenario");
  const ci = args.indexOf("--scan");
  if (!programFile || si < 0 || !args[si + 1]) { usage(); process.exit(2); }
  const r = run(programFile, args[si + 1], ci >= 0 ? Number(args[ci + 1]) : undefined);
  console.log(formatResult(r));
  process.exit(r.checks.some((c) => !c.ok) ? 1 : 0);
} catch (err) {
  console.error("Error: " + err.message);
  process.exit(2);
}
