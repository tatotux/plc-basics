// Turns Structured Text source into a list of tokens.
// Keywords and names are case-insensitive, like in IEC 61131-3.

const KEYWORDS = new Set([
  "PROGRAM", "END_PROGRAM", "VAR", "VAR_INPUT", "VAR_OUTPUT", "END_VAR", "AT",
  "IF", "THEN", "ELSIF", "ELSE", "END_IF", "CASE", "OF", "END_CASE",
  "AND", "OR", "XOR", "NOT", "MOD", "TRUE", "FALSE",
]);

const TIME_UNITS = { ms: 1, s: 1000, m: 60_000, h: 3_600_000, d: 86_400_000 };

export function parseTime(text, line) {
  const clean = text.toLowerCase().replace(/_/g, "");
  let total = 0;
  let matched = "";
  for (const m of clean.matchAll(/(\d+(?:\.\d+)?)(ms|s|m|h|d)/g)) {
    total += Number(m[1]) * TIME_UNITS[m[2]];
    matched += m[0];
  }
  if (!matched || matched !== clean) {
    throw new SyntaxError(`Line ${line}: bad time literal T#${text} (try T#500ms or T#2s)`);
  }
  return Math.round(total);
}

export function tokenize(source) {
  const tokens = [];
  let i = 0;
  let line = 1;
  while (i < source.length) {
    const c = source[i];
    if (c === "\n") { line++; i++; continue; }
    if (/\s/.test(c)) { i++; continue; }
    if (source.startsWith("(*", i)) {
      const end = source.indexOf("*)", i + 2);
      if (end < 0) throw new SyntaxError(`Line ${line}: comment (* is never closed`);
      line += (source.slice(i, end).match(/\n/g) || []).length;
      i = end + 2;
      continue;
    }
    if (source.startsWith("//", i)) {
      while (i < source.length && source[i] !== "\n") i++;
      continue;
    }
    const rest = source.slice(i);
    let m;
    if ((m = /^(?:T|TIME)#([0-9a-zA-Z_.]+)/i.exec(rest))) {
      tokens.push({ type: "num", value: parseTime(m[1], line), dataType: "TIME", line });
    } else if ((m = /^\d+\.\d+(?:[eE][+-]?\d+)?/.exec(rest))) {
      tokens.push({ type: "num", value: Number(m[0]), dataType: "REAL", line });
    } else if ((m = /^\d+/.exec(rest))) {
      tokens.push({ type: "num", value: Number(m[0]), dataType: "INT", line });
    } else if ((m = /^%[IQM][XBWD]?\d+(?:\.\d+)?/i.exec(rest))) {
      tokens.push({ type: "addr", value: m[0].toUpperCase(), line });
    } else if ((m = /^[A-Za-z_]\w*/.exec(rest))) {
      const upper = m[0].toUpperCase();
      tokens.push(KEYWORDS.has(upper)
        ? { type: "kw", value: upper, line }
        : { type: "id", value: m[0], key: upper, line });
    } else if ((m = /^(:=|=>|<=|>=|<>|[-+*/()<>=;:,.])/.exec(rest))) {
      tokens.push({ type: "op", value: m[0], line });
    } else {
      throw new SyntaxError(`Line ${line}: unexpected character "${c}"`);
    }
    i += m[0].length;
  }
  tokens.push({ type: "eof", value: "end of file", line });
  return tokens;
}
