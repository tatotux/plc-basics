# Lesson 06: sequences (a traffic light)

**Goal:** build a machine that goes through steps in order, one at a time.

## The idea

Many machines are sequences: fill, heat, mix, empty. A clean way to write one is a **step number**:

- An `INT` variable says which step you are in.
- Each step has a condition to leave it (a **transition**), here "the step timer is done".
- Outputs depend only on the step number.

Keeping it this way means there is never a moment when two steps are active at once, and you can read the current step on a screen when something goes wrong.

## Real-world example

A three-light traffic signal: red for 4 s, green for 3 s, yellow for 1 s, then red again. A `Run` switch turns it on and off.

```text
      +--------+   4 s   +---------+   3 s   +----------+
 ---->| 0 RED  |-------->| 1 GREEN |-------->| 2 YELLOW |--+
   |  +--------+         +---------+         +----------+  |
   |                            1 s                        |
   +-------------------------------------------------------+
```

## Ladder

Sequences get long in Ladder. Each output is one rung that compares the step:

```text
      Run         +-----------+                               Red
 |-----] [--------| Step == 0 |-------------------------------( )-----|
                  +-----------+
      Run         +-----------+                               Green
 |-----] [--------| Step == 1 |-------------------------------( )-----|
                  +-----------+
      Run         +-----------+                               Yellow
 |-----] [--------| Step == 2 |-------------------------------( )-----|
                  +-----------+
```

The step changes are easier to read in Structured Text, which is why most people write sequences in ST (or in SFC/GRAPH).

## Structured Text

```iecst
PROGRAM Lesson06
(* A traffic light as a step sequence: red -> green -> yellow -> red ... *)
VAR_INPUT
  Run : BOOL;           (* %I0.0  switch: 1 = run the light *)
END_VAR
VAR_OUTPUT
  Red : BOOL;           (* %Q0.0 *)
  Green : BOOL;         (* %Q0.1 *)
  Yellow : BOOL;        (* %Q0.2 *)
  Step : INT;           (* 0 = red, 1 = green, 2 = yellow *)
END_VAR
VAR
  StepTimer : TON;
  StepTime : TIME := T#4s;
END_VAR

(* 1. Time the current step *)
StepTimer(IN := Run, PT := StepTime);

(* 2. Time is up: go to the next step and restart the timer *)
IF StepTimer.Q THEN
  Step := Step + 1;
  IF Step > 2 THEN
    Step := 0;
  END_IF;
  StepTimer(IN := FALSE);   (* a TON resets when IN is 0 *)
  StepTimer(IN := TRUE);    (* start timing the new step in this same scan *)
END_IF;

IF NOT Run THEN
  Step := 0;
END_IF;

(* 3. How long each step lasts *)
CASE Step OF
  0: StepTime := T#4s;
  1: StepTime := T#3s;
  2: StepTime := T#1s;
END_CASE;

(* 4. Outputs: one lamp per step *)
Red := Run AND Step = 0;
Green := Run AND Step = 1;
Yellow := Run AND Step = 2;

END_PROGRAM
```

The timer is called a second time with `IN := FALSE` and then `IN := TRUE` in the same scan. That restarts it right away, so each step lasts exactly its time. If you only reset it, the next step would start one scan late (10 ms here), and the error would add up every cycle.

## Function block view

```text
            +--------+
 Run -------| IN TON |--Q--> go to the next step: Step := Step + 1
 StepTime --| PT     |
            +--------+

 Step = 0 --+                Step = 1 --+                Step = 2 --+
            [AND]--> Red                [AND]--> Green              [AND]--> Yellow
 Run -------+                Run -------+                Run -------+
```

## Siemens TIA Portal

| This course | S7-1200 / S7-1500 |
| --- | --- |
| `Step : INT` | an INT tag or a static variable in an FB |
| `CASE Step OF` | same in SCL: `CASE #Step OF 0: ... END_CASE;` |
| step sequence | for big machines, S7-1500 has S7-GRAPH (an SFC editor) |
| `Step = 0` box | Compare: `CMP ==` |

## Try it

```sh
node src/cli.mjs lessons/06-sequences/program.st --scenario lessons/06-sequences/scenario.json
```

```text
time (ms)  Run  Step  Red  Green  Yellow
---------  ---  ----  ---  -----  ------
        0    1     0    1      0       0
     4000    1     1    0      1       0
     7000    1     2    0      0       1
     8000    1     0    1      0       0
    12000    1     1    0      1       0
    15000    1     2    0      0       1
    16000    1     0    1      0       0
    16500    0     0    0      0       0

checks: 15 passed, 0 failed
```

Red at 0, green at 4000, yellow at 7000, red again at 8000 ms. The cycle repeats every 8 s until `Run` goes off at 16500 ms and all lamps go dark.

## Exercise

1. Add a 4th step: "red + yellow" for 1 s before green, like some countries use.
2. When `Run` is off, make the yellow lamp blink once per second instead of staying dark. Hint: a `TON` with `PT := T#500ms` that resets itself and toggles a BOOL.
