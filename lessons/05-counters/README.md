# Lesson 05: counters and edge detection

**Goal:** count boxes on a conveyor, and learn why you need edges.

## The idea

A photo eye stays 1 for the whole time a box is in front of it. That is many scans. If you write "when the sensor is 1, add 1", you add 1 on **every scan**, not once per box.

The fix is an **edge**: a signal that is 1 for exactly one scan when the input changes.

| Block | Q is 1 for one scan when |
| --- | --- |
| `R_TRIG` | `CLK` goes from 0 to 1 (rising edge) |
| `F_TRIG` | `CLK` goes from 1 to 0 (falling edge) |

Counters already have edge detection built in:

| Counter | Counts | Inputs | Q is 1 when |
| --- | --- | --- | --- |
| `CTU` | up on each rising edge of `CU` | `R` resets `CV` to 0 | `CV >= PV` |
| `CTD` | down on each rising edge of `CD` | `LD` loads `PV` into `CV` | `CV <= 0` |

## Real-world example

A packing line puts 5 boxes on each pallet. A photo eye counts boxes, a lamp says "batch done", and the operator presses Reset when the pallet is taken away.

## Ladder

```text
      PartSensor          +-----------+
 |-------] [--------------| CU  CTU  Q|--------------------( )-----|
                          |           |                  BatchDone
      Reset               |           |
 |-------] [--------------| R         |
                    5 ----| PV     CV |---- Count
                          +-----------+

      PartSensor          +-----------------+
 |-------|P|--------------| ADD             |
         rising edge      | Edges + 1       |
                          | -> Edges        |
                          +-----------------+
```

## Structured Text

```iecst
PROGRAM Lesson05
(* Count boxes on a conveyor. A batch is 5 boxes. *)
VAR_INPUT
  PartSensor : BOOL;   (* %I0.0  photo eye, 1 while a box passes *)
  Reset : BOOL;        (* %I0.1 *)
END_VAR
VAR_OUTPUT
  Count : INT;         (* %QW64 or an HMI tag *)
  BatchDone : BOOL;    (* %Q0.0 *)
END_VAR
VAR
  Counter : CTU;
  PartEdge : R_TRIG;
  Edges : INT;         (* counted by hand with an edge *)
  WrongCount : INT;    (* the classic bug: no edge *)
END_VAR

(* The CTU block has its own edge detection on CU *)
Counter(CU := PartSensor, R := Reset, PV := 5);
Count := Counter.CV;
BatchDone := Counter.Q;

(* Doing it by hand: R_TRIG is on for one scan only *)
PartEdge(CLK := PartSensor);
IF PartEdge.Q THEN
  Edges := Edges + 1;
END_IF;

(* Wrong: this adds 1 on every scan while the box is in front of the sensor *)
IF PartSensor THEN
  WrongCount := WrongCount + 1;
END_IF;

END_PROGRAM
```

## Function block view

```text
              +---------+
 PartSensor --| CU  CTU |
 Reset -------| R     Q |--> BatchDone
 5 -----------| PV   CV |--> Count
              +---------+
```

## Siemens TIA Portal

| This course | S7-1200 / S7-1500 |
| --- | --- |
| `CTU`, `CTD` | Count up, Count down (IEC counters, instance of type `IEC_COUNTER`) |
| up/down counter | `CTUD` (not in this course) |
| `R_TRIG`, `F_TRIG` | same names in SCL; in LAD the contacts `-|P|-` and `-|N|-` |
| `Count : INT` | an INT tag, for example `%MW10`, or a field in a data block |

In SCL: `"PartCounter".CTU(CU := "PartSensor", R := "Reset", PV := 5);`

## Try it

```sh
node src/cli.mjs lessons/05-counters/program.st --scenario lessons/05-counters/scenario.json
```

```text
time (ms)  PartSensor  Reset  Count  BatchDone
---------  ----------  -----  -----  ---------
        0           0      0      0          0
     1000           1      0      1          0
     1200           0      0      1          0
     2000           1      0      2          0
     2200           0      0      2          0
     3000           1      0      3          0
     3200           0      0      3          0
     4000           1      0      4          0
     4200           0      0      4          0
     5000           1      0      5          1
     5200           0      0      5          1
     6000           1      0      6          1
     6200           0      0      6          1
     7500           0      1      0          0
     7700           0      0      0          0
     8500           1      0      1          0
     8700           0      0      1          0

at the end: Edges = 7, WrongCount = 140

checks: 11 passed, 0 failed
```

Seven boxes pass, each in front of the sensor for 200 ms. `Count` and `Edges` follow the real number of boxes. `WrongCount` ends at 140: with a 10 ms scan, each box is seen for 20 scans, and 7 × 20 = 140. That is the bug edges fix.

`Count` keeps going past 5 (it shows 6 at 6000 ms). `CTU` does not stop at `PV`; `Q` just tells you that `PV` was reached.

## Exercise

1. Use `CTD` instead: load 5 at the start of each pallet and count down to 0.
2. Add a falling-edge counter with `F_TRIG` and check that it gives the same total.
