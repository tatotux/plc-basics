// A tiny PLC. Every scan does the same three things a real PLC does:
//   1. read inputs   -> copy the field inputs into the input image
//   2. execute       -> run the program once, top to bottom
//   3. write outputs -> copy the output image to the field outputs
// Then the clock moves forward by one scan time.

import { parse } from "./parser.mjs";
import { BLOCKS, createBlock } from "./blocks.mjs";

const TYPES = ["BOOL", "INT", "DINT", "REAL", "TIME"];
const NUMERIC = new Set(["INT", "DINT", "REAL", "TIME"]);

export function coerce(type, value) {
  switch (type) {
    case "BOOL": return Boolean(value);
    case "INT": { const v = Math.trunc(Number(value)) || 0; return ((((v + 32768) % 65536) + 65536) % 65536) - 32768; }
    case "DINT": return Math.trunc(Number(value)) | 0;
    case "TIME": return Math.trunc(Number(value)) || 0;
    default: return Number(value) || 0;
  }
}

const FUNCTIONS = {
  ABS: { args: 1, run: (a) => Math.abs(a) },
  MIN: { args: 2, run: (a, b) => Math.min(a, b) },
  MAX: { args: 2, run: (a, b) => Math.max(a, b) },
  LIMIT: { args: 3, run: (mn, v, mx) => Math.min(Math.max(v, mn), mx) },
  INT_TO_REAL: { args: 1, type: "REAL", run: (a) => a },
  REAL_TO_INT: { args: 1, type: "INT", run: (a) => Math.round(a) },
};

export class Plc {
  constructor(source, { scanMs = 10 } = {}) {
    this.program = parse(source);
    this.scanMs = scanMs;
    this.now = 0;
    this.scans = 0;
    this.vars = new Map();
    this.field = new Map(); // what the wires see: input switches and output lamps
    for (const v of this.program.vars) this.declare(v);
    for (const st of this.program.body) this.check(st);
  }

  fail(line, msg) {
    throw new Error(`Line ${line}: ${msg}`);
  }

  declare(v) {
    if (this.vars.has(v.key)) this.fail(v.line, `${v.name} is declared twice`);
    if (BLOCKS[v.type]) {
      if (v.kind !== "local") this.fail(v.line, `${v.type} instances go in a VAR block`);
      this.vars.set(v.key, { ...v, fb: createBlock(v.type) });
      return;
    }
    if (!TYPES.includes(v.type)) this.fail(v.line, `unknown type ${v.type}`);
    const value = v.init ? coerce(v.type, this.evaluate(v.init)) : coerce(v.type, 0);
    this.vars.set(v.key, { ...v, value });
    if (v.kind !== "local") this.field.set(v.key, value);
  }

  lookup(ref) {
    const v = this.vars.get(ref.key);
    if (!v) this.fail(ref.line, `${ref.name} is not declared`);
    return v;
  }

  // Static checks before the first scan. Returns the data type of an expression.
  check(node) {
    switch (node.k) {
      case "lit": return node.type;
      case "ref": {
        const v = this.lookup(node);
        if (v.fb) {
          if (!node.member) this.fail(node.line, `${node.name} is a ${v.type}; read one of its outputs, like ${node.name}.Q`);
          const def = BLOCKS[v.type];
          const t = def.outputs[node.member] ?? def.inputs[node.member];
          if (!t) this.fail(node.line, `${v.type} has no ${node.memberName}`);
          return t;
        }
        if (node.member) this.fail(node.line, `${node.name} has no members`);
        return v.type;
      }
      case "un": {
        const t = this.check(node.a);
        return node.op === "NOT" ? "BOOL" : t;
      }
      case "bin": {
        const a = this.check(node.a);
        const b = this.check(node.b);
        if (["AND", "OR", "XOR", "=", "<>", "<", ">", "<=", ">="].includes(node.op)) return "BOOL";
        const t = a === "REAL" || b === "REAL" ? "REAL" : a === "BOOL" ? b : a;
        node.intMath = t !== "REAL";
        return t;
      }
      case "call": {
        const fn = FUNCTIONS[node.fn];
        if (!fn) this.fail(node.line, `unknown function ${node.name}`);
        if (node.args.length !== fn.args) this.fail(node.line, `${node.name} needs ${fn.args} argument(s)`);
        const types = node.args.map((a) => this.check(a));
        return fn.type ?? (types.includes("REAL") ? "REAL" : types[0]);
      }
      case "assign": {
        const v = this.lookup(node.target);
        if (v.fb) this.fail(node.line, `call ${v.name}(...) to set its inputs`);
        if (node.target.member) this.fail(node.line, `${node.target.name} has no members`);
        if (v.kind === "input") this.fail(node.line, `${v.name} is an input; the program can only read it`);
        this.check(node.value);
        return null;
      }
      case "fbcall": {
        const v = this.lookup(node);
        if (!v.fb) this.fail(node.line, `${node.name} is not a function block`);
        const def = BLOCKS[v.type];
        for (const arg of node.args) {
          if (arg.dir === "in") {
            if (!def.inputs[arg.key]) this.fail(node.line, `${v.type} has no input ${arg.name}`);
            this.check(arg.value);
          } else {
            if (!def.outputs[arg.key]) this.fail(node.line, `${v.type} has no output ${arg.name}`);
            this.check({ k: "assign", target: arg.target, value: { k: "lit", type: "BOOL" }, line: node.line });
          }
        }
        return null;
      }
      case "if":
        node.branches.forEach((b) => { this.check(b.cond); b.body.forEach((s) => this.check(s)); });
        node.otherwise.forEach((s) => this.check(s));
        return null;
      case "case":
        this.check(node.selector);
        node.cases.forEach((c) => c.body.forEach((s) => this.check(s)));
        node.otherwise.forEach((s) => this.check(s));
        return null;
      default:
        return this.fail(node.line, "unknown statement");
    }
  }

  evaluate(node) {
    switch (node.k) {
      case "lit": return node.value;
      case "ref": {
        const v = this.lookup(node);
        return v.fb ? v.fb[node.member] : v.value;
      }
      case "un": {
        const a = this.evaluate(node.a);
        return node.op === "NOT" ? !a : -a;
      }
      case "bin": {
        const a = this.evaluate(node.a);
        const b = this.evaluate(node.b);
        switch (node.op) {
          case "AND": return Boolean(a) && Boolean(b);
          case "OR": return Boolean(a) || Boolean(b);
          case "XOR": return Boolean(a) !== Boolean(b);
          case "=": return a === b;
          case "<>": return a !== b;
          case "<": return a < b;
          case ">": return a > b;
          case "<=": return a <= b;
          case ">=": return a >= b;
          case "+": return Number(a) + Number(b);
          case "-": return Number(a) - Number(b);
          case "*": return Number(a) * Number(b);
          case "/":
            if (Number(b) === 0) this.fail(node.line, "division by zero (a real PLC would stop here)");
            return node.intMath ? Math.trunc(a / b) : a / b;
          case "MOD":
            if (Number(b) === 0) this.fail(node.line, "MOD by zero");
            return a % b;
        }
        return this.fail(node.line, `unknown operator ${node.op}`);
      }
      case "call": return FUNCTIONS[node.fn].run(...node.args.map((a) => Number(this.evaluate(a))));
    }
    return this.fail(node.line, "cannot evaluate");
  }

  execute(statements) {
    for (const st of statements) {
      switch (st.k) {
        case "assign": {
          const v = this.lookup(st.target);
          v.value = coerce(v.type, this.evaluate(st.value));
          break;
        }
        case "fbcall": {
          const v = this.lookup(st);
          const def = BLOCKS[v.type];
          for (const arg of st.args) {
            if (arg.dir === "in") v.fb[arg.key] = coerce(def.inputs[arg.key], this.evaluate(arg.value));
          }
          def.run(v.fb, this.now);
          for (const arg of st.args) {
            if (arg.dir === "out") {
              const target = this.lookup(arg.target);
              target.value = coerce(target.type, v.fb[arg.key]);
            }
          }
          break;
        }
        case "if": {
          const branch = st.branches.find((b) => this.evaluate(b.cond));
          this.execute(branch ? branch.body : st.otherwise);
          break;
        }
        case "case": {
          const sel = this.evaluate(st.selector);
          const match = st.cases.find((c) => c.labels.includes(sel));
          this.execute(match ? match.body : st.otherwise);
          break;
        }
      }
    }
  }

  // Set a field input, like flipping a real switch. It is only seen at the next scan.
  setInput(name, value) {
    const v = this.vars.get(name.toUpperCase());
    if (!v || v.kind !== "input") throw new Error(`${name} is not a VAR_INPUT of ${this.program.name}`);
    this.field.set(v.key, coerce(v.type, value));
  }

  scan() {
    for (const v of this.vars.values()) if (v.kind === "input") v.value = this.field.get(v.key); // 1. read inputs
    this.execute(this.program.body); // 2. execute
    for (const v of this.vars.values()) if (v.kind === "output") this.field.set(v.key, v.value); // 3. write outputs
    this.scans++;
    this.now += this.scanMs;
  }

  // Read anything by name: an input, an output, a local, or a block member like T1.ET.
  read(name) {
    const [base, member] = name.toUpperCase().split(".");
    const v = this.vars.get(base);
    if (!v) throw new Error(`${name} is not declared`);
    if (v.fb) {
      if (!member || !(member in v.fb)) throw new Error(`${name}: use a member like ${v.name}.Q`);
      return v.fb[member];
    }
    return v.kind === "local" ? v.value : this.field.get(v.key);
  }

  typeOf(name) {
    const [base, member] = name.toUpperCase().split(".");
    const v = this.vars.get(base);
    if (v?.fb) { const d = BLOCKS[v.type]; return d.outputs[member] ?? d.inputs[member]; }
    return v?.type;
  }

  displayName(name) {
    const [base, member] = name.split(".");
    const v = this.vars.get(base.toUpperCase());
    return v ? v.name + (member ? "." + member : "") : name;
  }

  ioNames() {
    return [...this.vars.values()].filter((v) => v.kind !== "local").map((v) => v.name);
  }
}

export { NUMERIC };
