# Lesson 04: timers TON, TOF and TP

**Goal:** delay things, keep things on for a while, and make one clean pulse.

## The idea

| Timer | Name | What Q does |
| --- | --- | --- |
| `TON` | on-delay | turns on after `IN` has been on for `PT`. If `IN` drops early, it starts over. |
| `TOF` | off-delay | follows `IN` on at once, and stays on for `PT` after `IN` turns off. |
| `TP` | pulse | a rising edge on `IN` gives one pulse of exactly `PT`. More edges during the pulse are ignored. |

All three also have `ET` (elapsed time). Times are written like `T#500ms`, `T#2s` or `T#1m30s`.

## Real-world examples

- **Stairwell light (TOF).** You press the button, the light comes on, and it stays on 5 s after you let go.
- **Delayed alarm (TON).** A thermostat contact must stay high for 2 s before the alarm turns on. Short spikes are ignored.
- **Horn pulse (TP).** When the alarm starts, the horn sounds for 1 s, once, so it does not drive everyone crazy.

## Ladder

```text
      StairButton        +-----------+                    StairLight
 |-------] [-------------| IN  TOF  Q|--------------------( )-----|
                  T#5s --| PT     ET |
                         +-----------+

      HighTemp           +-----------+                    Alarm
 |-------] [-------------| IN  TON  Q|--------------------( )-----|
                  T#2s --| PT     ET |
                         +-----------+

      Alarm              +-----------+                    Horn
 |-------] [-------------| IN  TP   Q|--------------------( )-----|
                  T#1s --| PT     ET |
                         +-----------+
```

## Structured Text

```iecst
PROGRAM Lesson04
(* Three timers: a stairwell light, a delayed alarm and a short horn pulse. *)
VAR_INPUT
  StairButton : BOOL;   (* %I0.0 *)
  HighTemp : BOOL;      (* %I0.1  thermostat contact *)
END_VAR
VAR_OUTPUT
  StairLight : BOOL;    (* %Q0.0 *)
  Alarm : BOOL;         (* %Q0.1  red beacon *)
  Horn : BOOL;          (* %Q0.2 *)
END_VAR
VAR
  StairTimer : TOF;     (* light stays on 5 s after the button is released *)
  AlarmDelay : TON;     (* temperature must stay high for 2 s *)
  HornPulse : TP;       (* horn sounds for 1 s, once *)
END_VAR

StairTimer(IN := StairButton, PT := T#5s);
StairLight := StairTimer.Q;

AlarmDelay(IN := HighTemp, PT := T#2s);
Alarm := AlarmDelay.Q;

HornPulse(IN := Alarm, PT := T#1s);
Horn := HornPulse.Q;

END_PROGRAM
```

## Function block view

```text
               +--------+
 StairButton --| IN TOF |--> StairLight
        T#5s --| PT     |
               +--------+

               +--------+           +--------+
 HighTemp -----| IN TON |--+------->| IN TP  |--> Horn
        T#2s --| PT     |  |  T#1s->| PT     |
               +--------+  |        +--------+
                           +--> Alarm
```

## Siemens TIA Portal

| This course | S7-1200 / S7-1500 |
| --- | --- |
| `TON`, `TOF`, `TP` | Generate on-delay, Generate off-delay, Generate pulse (IEC timers) |
| instance `AlarmDelay : TON` | an instance data block of type `IEC_TIMER` (or a multi-instance in an FB) |
| `T#2s` | same literal: `T#2s` |
| time accumulator | `TONR` (keeps ET when IN drops; not in this course) |

In SCL: `"AlarmDelay".TON(IN := "HighTemp", PT := T#2s); "Alarm" := "AlarmDelay".Q;`

## Try it

```sh
node src/cli.mjs lessons/04-timers/program.st --scenario lessons/04-timers/scenario.json
```

```text
time (ms)  StairButton  StairLight  HighTemp  Alarm  Horn
---------  -----------  ----------  --------  -----  ----
        0            0           0         0      0     0
     1000            1           1         0      0     0
     1300            0           1         0      0     0
     6300            0           0         0      0     0
     8000            0           0         1      0     0
     9000            0           0         0      0     0
    10000            0           0         1      0     0
    12000            0           0         1      1     1
    13000            0           0         1      1     0
    14000            0           0         0      0     0

checks: 10 passed, 0 failed
```

- The button is released at 1300 ms, so the light goes off at 6300 ms.
- `HighTemp` is on from 8000 to 9000 ms. That is only 1 s, so no alarm.
- It comes back at 10000 ms and stays on. The alarm starts at 12000 ms, and the horn sounds from 12000 to 13000 ms.

## Exercise

1. Make the stairwell light a `TP` instead of a `TOF`. What changes if someone holds the button for 10 s?
2. Two-hand rule from lesson 02: the press may only start if the second hand arrives less than 0.5 s after the first. Hint: start a `TON` with `PT := T#500ms` when exactly one hand is on, and block `Press` if that timer is done.
