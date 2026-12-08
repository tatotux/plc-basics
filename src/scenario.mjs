// Runs a program against a timed list of input changes and records what the outputs do.
//
// scenario.json:
// {
//   "scanMs": 10,                 how often the PLC scans (default 10)
//   "durationMs": 5000,           how long to run
//   "steps":  [ { "at": 1000, "set": { "Start": true } } ],
//   "show":   [ "Start", "Motor" ],        columns in the table (default: all inputs and outputs)
//   "final":  [ "Count" ],                 values to print at the end
//   "expect": [ { "at": 1000, "Motor": true } ]   checks, read right after the scan at that time
// }

import { Plc } from "./plc.mjs";

export function runScenario(source, scenario) {
  const plc = new Plc(source, { scanMs: scenario.scanMs ?? 10 });
  const steps = [...(scenario.steps ?? [])].sort((a, b) => a.at - b.at);
  const expects = [...(scenario.expect ?? [])].sort((a, b) => a.at - b.at);
  const show = (scenario.show ?? plc.ioNames()).map((n) => plc.displayName(n));
  const duration = scenario.durationMs ?? 5000;
  const rows = [];
  const checks = [];
  let last = null;
  let si = 0;
  let ei = 0;

  while (plc.now <= duration) {
    while (si < steps.length && steps[si].at <= plc.now) {
      for (const [name, value] of Object.entries(steps[si].set)) plc.setInput(name, value);
      si++;
    }
    const t = plc.now;
    plc.scan();
    const values = show.map((n) => plc.read(n));
    const key = JSON.stringify(values);
    if (key !== last) { rows.push({ t, values }); last = key; }
    while (ei < expects.length && expects[ei].at <= t) {
      const { at, ...wanted } = expects[ei++];
      for (const [name, value] of Object.entries(wanted)) {
        const actual = plc.read(name);
        const ok = typeof value === "number" ? Math.abs(Number(actual) - value) < 0.01 : actual === value;
        checks.push({ at, name: plc.displayName(name), expected: value, actual, ok });
      }
    }
  }
  const final = (scenario.final ?? []).map((n) => ({ name: plc.displayName(n), value: plc.read(n) }));
  const types = show.map((n) => plc.typeOf(n));
  return { program: plc.program.name, scanMs: plc.scanMs, scans: plc.scans, show, types, rows, final, checks };
}

export function formatValue(v) {
  if (typeof v === "boolean") return v ? "1" : "0";
  return String(Math.round(v * 100) / 100);
}

export function formatResult(r) {
  const headers = ["time (ms)", ...r.show];
  const body = r.rows.map((row) => [String(row.t), ...row.values.map(formatValue)]);
  const widths = headers.map((h, i) => Math.max(h.length, ...body.map((b) => b[i].length)));
  const line = (cells) => cells.map((c, i) => c.padStart(widths[i])).join("  ").trimEnd();
  const out = [line(headers), widths.map((w) => "-".repeat(w)).join("  "), ...body.map(line)];
  if (r.final.length) out.push("", "at the end: " + r.final.map((f) => `${f.name} = ${formatValue(f.value)}`).join(", "));
  if (r.checks.length) {
    const failed = r.checks.filter((c) => !c.ok);
    out.push("", `checks: ${r.checks.length - failed.length} passed, ${failed.length} failed`);
    for (const c of failed) {
      out.push(`  at ${c.at} ms: ${c.name} should be ${formatValue(c.expected)} but is ${formatValue(c.actual)}`);
    }
  }
  return out.join("\n");
}
