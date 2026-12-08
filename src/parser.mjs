// Builds a small syntax tree from tokens.
// Supported: PROGRAM, VAR / VAR_INPUT / VAR_OUTPUT (with optional AT %addr and initial value),
// assignments, IF / ELSIF / ELSE, CASE, function block calls and expressions.

import { tokenize } from "./lexer.mjs";

// Lower number = binds weaker. Same order as IEC 61131-3.
const BINARY = [
  ["OR"],
  ["XOR"],
  ["AND"],
  ["=", "<>"],
  ["<", ">", "<=", ">="],
  ["+", "-"],
  ["*", "/", "MOD"],
];

export function parse(source) {
  const tokens = tokenize(source);
  let pos = 0;
  const peek = () => tokens[pos];
  const next = () => tokens[pos++];
  const isKw = (v) => peek().type === "kw" && peek().value === v;
  const isOp = (v) => peek().type === "op" && peek().value === v;
  const fail = (msg, tok = peek()) => {
    throw new SyntaxError(`Line ${tok.line}: ${msg}, found "${tok.value}"`);
  };
  const expectKw = (v) => (isKw(v) ? next() : fail(`expected ${v}`));
  const expectOp = (v) => (isOp(v) ? next() : fail(`expected "${v}"`));
  const expectId = () => (peek().type === "id" ? next() : fail("expected a name"));
  const optionalSemicolon = () => { if (isOp(";")) next(); };

  function parseVars() {
    const vars = [];
    while (isKw("VAR") || isKw("VAR_INPUT") || isKw("VAR_OUTPUT")) {
      const section = next().value;
      const kind = section === "VAR_INPUT" ? "input" : section === "VAR_OUTPUT" ? "output" : "local";
      while (!isKw("END_VAR")) {
        const names = [expectId()];
        while (isOp(",")) { next(); names.push(expectId()); }
        let address = null;
        if (isKw("AT")) {
          next();
          if (peek().type !== "addr") fail("expected an address like %IX0.0");
          address = next().value;
        }
        expectOp(":");
        const type = expectId();
        let init = null;
        if (isOp(":=")) { next(); init = parseExpr(); }
        expectOp(";");
        for (const n of names) {
          vars.push({ name: n.value, key: n.key, type: type.key, kind, init, address, line: n.line });
        }
      }
      next();
      optionalSemicolon();
    }
    return vars;
  }

  function parseBlock(stopWords, stopOnNumber = false) {
    const body = [];
    while (!stopWords.some(isKw) && peek().type !== "eof") {
      if (stopOnNumber && (peek().type === "num" || isOp("-"))) break;
      const st = parseStatement();
      if (st) body.push(st);
    }
    return body;
  }

  function parseStatement() {
    const tok = peek();
    if (isOp(";")) { next(); return null; }
    if (isKw("IF")) return parseIf();
    if (isKw("CASE")) return parseCase();
    if (tok.type !== "id") fail("expected a statement");
    const target = parseRef();
    if (isOp("(")) {
      if (target.member) fail("cannot call a member", tok);
      const args = parseArgs(true);
      optionalSemicolon();
      return { k: "fbcall", key: target.key, name: target.name, args, line: tok.line };
    }
    expectOp(":=");
    const value = parseExpr();
    expectOp(";");
    return { k: "assign", target, value, line: tok.line };
  }

  function parseIf() {
    const line = next().line;
    const branches = [];
    let cond = parseExpr();
    expectKw("THEN");
    branches.push({ cond, body: parseBlock(["ELSIF", "ELSE", "END_IF"]) });
    while (isKw("ELSIF")) {
      next();
      cond = parseExpr();
      expectKw("THEN");
      branches.push({ cond, body: parseBlock(["ELSIF", "ELSE", "END_IF"]) });
    }
    let otherwise = [];
    if (isKw("ELSE")) { next(); otherwise = parseBlock(["END_IF"]); }
    expectKw("END_IF");
    optionalSemicolon();
    return { k: "if", branches, otherwise, line };
  }

  function parseCaseLabel() {
    let sign = 1;
    if (isOp("-")) { next(); sign = -1; }
    const tok = peek();
    if (tok.type !== "num" || tok.dataType !== "INT") fail("expected a whole number as CASE label");
    next();
    return sign * tok.value;
  }

  function parseCase() {
    const line = next().line;
    const selector = parseExpr();
    expectKw("OF");
    const cases = [];
    while (peek().type === "num" || isOp("-")) {
      const labels = [];
      do {
        if (labels.length) next();
        const from = parseCaseLabel();
        if (isOp(".")) {
          next(); expectOp(".");
          const to = parseCaseLabel();
          for (let v = from; v <= to; v++) labels.push(v);
        } else labels.push(from);
      } while (isOp(","));
      expectOp(":");
      cases.push({ labels, body: parseBlock(["ELSE", "END_CASE"], true) });
    }
    let otherwise = [];
    if (isKw("ELSE")) { next(); otherwise = parseBlock(["END_CASE"]); }
    expectKw("END_CASE");
    optionalSemicolon();
    return { k: "case", selector, cases, otherwise, line };
  }

  function parseRef() {
    const id = expectId();
    const ref = { k: "ref", key: id.key, name: id.value, member: null, line: id.line };
    if (isOp(".")) {
      next();
      const m = expectId();
      ref.member = m.key;
      ref.memberName = m.value;
    }
    return ref;
  }

  // Named arguments for function blocks: IN := x, Q => y
  // Positional arguments for functions: MAX(a, b)
  function parseArgs(named) {
    expectOp("(");
    const args = [];
    while (!isOp(")")) {
      if (args.length) expectOp(",");
      if (named) {
        const name = expectId();
        if (isOp(":=")) { next(); args.push({ dir: "in", key: name.key, name: name.value, value: parseExpr() }); }
        else if (isOp("=>")) { next(); args.push({ dir: "out", key: name.key, name: name.value, target: parseRef() }); }
        else fail('expected ":=" or "=>"');
      } else args.push(parseExpr());
    }
    expectOp(")");
    return args;
  }

  function parseExpr(level = 0) {
    if (level === BINARY.length) return parseUnary();
    let left = parseExpr(level + 1);
    for (;;) {
      const tok = peek();
      const op = (tok.type === "op" || tok.type === "kw") && BINARY[level].includes(tok.value) ? tok.value : null;
      if (!op) return left;
      next();
      left = { k: "bin", op, a: left, b: parseExpr(level + 1), line: tok.line };
    }
  }

  function parseUnary() {
    const tok = peek();
    if (isKw("NOT")) { next(); return { k: "un", op: "NOT", a: parseUnary(), line: tok.line }; }
    if (isOp("-")) { next(); return { k: "un", op: "-", a: parseUnary(), line: tok.line }; }
    return parsePrimary();
  }

  function parsePrimary() {
    const tok = peek();
    if (tok.type === "num") { next(); return { k: "lit", value: tok.value, type: tok.dataType, line: tok.line }; }
    if (isKw("TRUE") || isKw("FALSE")) { next(); return { k: "lit", value: tok.value === "TRUE", type: "BOOL", line: tok.line }; }
    if (isOp("(")) { next(); const e = parseExpr(); expectOp(")"); return e; }
    if (tok.type === "id") {
      if (tokens[pos + 1].type === "op" && tokens[pos + 1].value === "(") {
        next();
        return { k: "call", fn: tok.key, name: tok.value, args: parseArgs(false), line: tok.line };
      }
      return parseRef();
    }
    return fail("expected a value");
  }

  expectKw("PROGRAM");
  const name = expectId().value;
  const vars = parseVars();
  const body = parseBlock(["END_PROGRAM"]);
  expectKw("END_PROGRAM");
  optionalSemicolon();
  if (peek().type !== "eof") fail("text after END_PROGRAM");
  return { name, vars, body };
}
