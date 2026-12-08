// IEC 61131-3 standard function blocks.
// Each block keeps its own state between scans. `now` is the PLC clock in ms.

const INT_MAX = 32767;
const INT_MIN = -32768;

export const BLOCKS = {
  // On-delay timer: Q turns on after IN has been on for PT.
  TON: {
    inputs: { IN: "BOOL", PT: "TIME" },
    outputs: { Q: "BOOL", ET: "TIME" },
    run(s, now) {
      if (!s.IN) { s.start = null; s.ET = 0; s.Q = false; return; }
      if (s.start === null) s.start = now;
      s.ET = Math.min(now - s.start, s.PT);
      s.Q = s.ET >= s.PT;
    },
  },
  // Off-delay timer: Q follows IN on, and stays on for PT after IN turns off.
  TOF: {
    inputs: { IN: "BOOL", PT: "TIME" },
    outputs: { Q: "BOOL", ET: "TIME" },
    run(s, now) {
      if (s.IN) { s.Q = true; s.ET = 0; s.start = null; return; }
      if (!s.Q) return;
      if (s.start === null) s.start = now;
      s.ET = Math.min(now - s.start, s.PT);
      if (s.ET >= s.PT) s.Q = false;
    },
  },
  // Pulse timer: a rising edge on IN gives one pulse of length PT. It cannot be retriggered.
  TP: {
    inputs: { IN: "BOOL", PT: "TIME" },
    outputs: { Q: "BOOL", ET: "TIME" },
    run(s, now) {
      const rising = s.IN && !s.prevIN;
      s.prevIN = s.IN;
      if (s.Q) {
        s.ET = Math.min(now - s.start, s.PT);
        if (s.ET >= s.PT) s.Q = false;
        return;
      }
      if (rising && s.PT > 0) { s.start = now; s.ET = 0; s.Q = true; return; }
      if (!s.IN) s.ET = 0;
    },
  },
  // Rising edge: Q is on for exactly one scan when CLK goes from 0 to 1.
  R_TRIG: {
    inputs: { CLK: "BOOL" },
    outputs: { Q: "BOOL" },
    run(s) { s.Q = s.CLK && !s.M; s.M = s.CLK; },
  },
  // Falling edge: Q is on for exactly one scan when CLK goes from 1 to 0.
  F_TRIG: {
    inputs: { CLK: "BOOL" },
    outputs: { Q: "BOOL" },
    run(s) { s.Q = !s.CLK && s.M; s.M = s.CLK; },
  },
  // Set-dominant latch: if S1 and R are both on, Q1 is on.
  SR: {
    inputs: { S1: "BOOL", R: "BOOL" },
    outputs: { Q1: "BOOL" },
    run(s) { s.Q1 = s.S1 || (!s.R && s.Q1); },
  },
  // Reset-dominant latch: if S and R1 are both on, Q1 is off.
  RS: {
    inputs: { S: "BOOL", R1: "BOOL" },
    outputs: { Q1: "BOOL" },
    run(s) { s.Q1 = !s.R1 && (s.S || s.Q1); },
  },
  // Up counter: CV goes up by 1 on each rising edge of CU. R sets CV back to 0. Q = CV >= PV.
  CTU: {
    inputs: { CU: "BOOL", R: "BOOL", PV: "INT" },
    outputs: { Q: "BOOL", CV: "INT" },
    run(s) {
      const rising = s.CU && !s.M;
      s.M = s.CU;
      if (s.R) s.CV = 0;
      else if (rising && s.CV < INT_MAX) s.CV++;
      s.Q = s.CV >= s.PV;
    },
  },
  // Down counter: CV goes down by 1 on each rising edge of CD. LD loads PV. Q = CV <= 0.
  CTD: {
    inputs: { CD: "BOOL", LD: "BOOL", PV: "INT" },
    outputs: { Q: "BOOL", CV: "INT" },
    run(s) {
      const rising = s.CD && !s.M;
      s.M = s.CD;
      if (s.LD) s.CV = s.PV;
      else if (rising && s.CV > INT_MIN) s.CV--;
      s.Q = s.CV <= 0;
    },
  },
};

export function createBlock(type) {
  const def = BLOCKS[type];
  const state = { start: null, M: false, prevIN: false };
  for (const [name, t] of Object.entries({ ...def.inputs, ...def.outputs })) {
    state[name] = t === "BOOL" ? false : 0;
  }
  return state;
}
