# Lesson 07: analog signals (tank level)

**Goal:** turn a raw sensor number into a percent, compare it, and control a pump with hysteresis.

## The idea

An analog input gives you a **number**, not 0 or 1. The PLC does not know what it means. You have to **scale** it:

```text
           raw - raw_min
 value = ----------------- * (high - low) + low
          raw_max - raw_min
```

For an Arduino Uno the analog input reads 0..1023, so `Level = Raw * 100.0 / 1023.0` gives 0..100 %.

Then you **compare** the value with limits. If you start and stop the pump at the same level, it will chatter on and off as the water ripples. Use two limits instead (**hysteresis**): start below 20 %, stop above 80 %, and in between keep doing what you were doing.

`INT_TO_REAL` turns the whole number into a real number before the math. In integer math, `512 * 100 / 1023` gives 50, not 50.05, and the order of operations can overflow a 16-bit INT.

## Real-world example

A water tank with a level sensor and a fill pump. A high-level alarm warns before it overflows.

## Ladder

```text
      +-------------------------------+
 |----| MUL  Raw * 100.0 -> Temp      |--+
      +-------------------------------+  |
      +-------------------------------+  |
 |----| DIV  Temp / 1023.0 -> Level   |--+
      +-------------------------------+

      +---------------+                                       Pump
 |----| Level < 20.0  |---------------------------------------(S)-----|
      +---------------+
      +---------------+                                       Pump
 |----| Level > 80.0  |---------------------------------------(R)-----|
      +---------------+
      +---------------+                                       HighAlarm
 |----| Level > 95.0  |---------------------------------------( )-----|
      +---------------+
```

`(S)` and `(R)` are set and reset coils: they change the output only when the rung is true, and leave it alone otherwise. That is the hysteresis.

## Structured Text

```iecst
PROGRAM Lesson07
(* Keep a water tank between 20 % and 80 %. *)
VAR_INPUT
  Raw : INT;            (* level sensor: 0..1023 on Arduino, 0..27648 on an S7-1200 (%IW64) *)
END_VAR
VAR_OUTPUT
  Level : REAL;         (* 0.0 .. 100.0 % *)
  Pump : BOOL;          (* %Q0.0  fill pump *)
  HighAlarm : BOOL;     (* %Q0.1 *)
END_VAR

(* 1. Scale: raw counts -> percent *)
Level := INT_TO_REAL(Raw) * 100.0 / 1023.0;

(* 2. Compare with hysteresis: start below 20 %, stop above 80 % *)
IF Level < 20.0 THEN
  Pump := TRUE;
ELSIF Level > 80.0 THEN
  Pump := FALSE;
END_IF;

(* 3. Alarm *)
HighAlarm := Level > 95.0;

END_PROGRAM
```

## Function block view

```text
        +-------------+      +--------+
 Raw ---| SCALE       |------| < 20.0 |----> set Pump
        | 0..1023 ->  |   +--| > 80.0 |----> reset Pump
        | 0..100 %    |---+--| > 95.0 |----> HighAlarm
        +-------------+      +--------+
```

## Siemens TIA Portal

| This course | S7-1200 / S7-1500 |
| --- | --- |
| `Raw : INT` | analog input word, for example `%IW64` (first onboard input of an S7-1200) |
| range 0..1023 | 0..27648 for the nominal range (for example 0–10 V) |
| scaling | `NORM_X` (raw to 0.0–1.0), then `SCALE_X` (0.0–1.0 to your units) |
| `INT_TO_REAL` | `CONVERT` box, or `INT_TO_REAL()` in SCL |
| `<`, `>` | Compare instructions `CMP <`, `CMP >` |

In SCL:

```text
#Norm := NORM_X(MIN := 0, VALUE := "Raw", MAX := 27648);
"Level" := SCALE_X(MIN := 0.0, VALUE := #Norm, MAX := 100.0);
```

## Try it

```sh
node src/cli.mjs lessons/07-analog/program.st --scenario lessons/07-analog/scenario.json
```

```text
time (ms)   Raw  Level  Pump  HighAlarm
---------  ----  -----  ----  ---------
        0   512  50.05     0          0
     1000   300  29.33     0          0
     2000   150  14.66     1          0
     3000   400   39.1     1          0
     4000   850  83.09     0          0
     5000   600  58.65     0          0
     6000  1000  97.75     0          1
     7000   700  68.43     0          0

checks: 9 passed, 0 failed
```

At 2000 ms the level drops to 14.66 %, so the pump starts. At 3000 ms it is 39.1 %: between the limits, so the pump keeps running. At 4000 ms it is above 80 %, so it stops, and at 5000 ms (58.65 %) it stays off.

## Exercise

1. Change the scaling for a Siemens input: 0..27648 instead of 0..1023, and update the raw numbers in the scenario so the same things happen.
2. Add a `LowAlarm` below 5 % that needs to be true for 3 s before it turns on (use a `TON`).
