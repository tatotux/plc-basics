# Lesson 02: logic gates and two-hand control

**Goal:** combine inputs with AND, OR, XOR and NOT, and build a press that only moves when it is safe.

## The idea

| Gate | Output is 1 when | ST |
| --- | --- | --- |
| AND | all inputs are 1 | `A AND B` |
| OR | at least one input is 1 | `A OR B` |
| XOR | exactly one of the two is 1 | `A XOR B` |
| NOT | the input is 0 | `NOT A` |

In Ladder, contacts **in series** make an AND and contacts **in parallel** make an OR. A normally closed contact `]/[` is a NOT.

## Real-world example

A small workshop press. To keep hands out of the way, the operator must hold one button with each hand, and the guard door must be closed. A hint lamp says "use both hands" when only one button is held, and a warning lamp shows an open guard.

Real two-hand control (ISO 13851) also requires both buttons pressed within 0.5 s of each other and a safety-rated relay or safety PLC. A normal PLC program must never be the only thing protecting a person. You will add the 0.5 s rule in the lesson 04 exercise.

## Ladder

```text
      LeftHand     RightHand    GuardClosed               Press
 |-----] [-----------] [-----------] [---------------------( )-----|

      LeftHand     RightHand                               UseBothHands
 |--+--] [-----------]/[--+--------------------------------( )-----|
    |                     |
    +--]/[-----------] [--+
      LeftHand     RightHand

      GuardClosed                                          GuardOpen
 |-----]/[-------------------------------------------------( )-----|
```

## Structured Text

```iecst
PROGRAM Lesson02
(* A small press: it only moves with both hands on the buttons and the guard closed. *)
VAR_INPUT
  LeftHand : BOOL;      (* %I0.0 *)
  RightHand : BOOL;     (* %I0.1 *)
  GuardClosed : BOOL;   (* %I0.2  door switch, 1 = closed *)
END_VAR
VAR_OUTPUT
  Press : BOOL;         (* %Q0.0  cylinder valve *)
  UseBothHands : BOOL;  (* %Q0.1  hint lamp *)
  GuardOpen : BOOL;     (* %Q0.2  warning lamp *)
END_VAR

Press := LeftHand AND RightHand AND GuardClosed;
UseBothHands := LeftHand XOR RightHand;
GuardOpen := NOT GuardClosed;

END_PROGRAM
```

## Function block view

```text
 LeftHand ----+-----+
              | AND |
 RightHand ---+  &  +------> Press
              |     |
 GuardClosed -+-----+

 LeftHand ----+-----+
              | XOR +------> UseBothHands
 RightHand ---+ =1  |
              +-----+

 GuardClosed --[NOT]-------> GuardOpen
```

## Siemens TIA Portal

| This course | S7-1200 / S7-1500 |
| --- | --- |
| `LeftHand`, `RightHand`, `GuardClosed` | `%I0.0`, `%I0.1`, `%I0.2` |
| `Press`, `UseBothHands`, `GuardOpen` | `%Q0.0`, `%Q0.1`, `%Q0.2` |
| `]/[` | Normally closed contact |
| AND box `&`, OR box `>=1`, XOR box `X` | FBD: AND logic operation, OR logic operation, EXCLUSIVE OR logic operation |
| `NOT` | Invert RLO (`-|NOT|-`) |

## Try it

```sh
node src/cli.mjs lessons/02-logic-gates/program.st --scenario lessons/02-logic-gates/scenario.json
```

```text
time (ms)  LeftHand  RightHand  GuardClosed  Press  UseBothHands  GuardOpen
---------  --------  ---------  -----------  -----  ------------  ---------
        0         0          0            1      0             0          0
     1000         1          0            1      0             1          0
     2000         1          1            1      1             0          0
     3000         1          1            0      0             0          1
     4000         1          1            1      1             0          0
     5000         0          1            1      0             1          0
     6000         0          0            1      0             0          0

checks: 11 passed, 0 failed
```

At 3000 ms the guard opens while both hands are on the buttons. The press stops at once.

## Exercise

1. Add an `EmergencyStop` input. Wire it as a normally closed button, so `EmergencyStop = 1` means "not pressed". The press must stop when it reads 0.
2. Write `UseBothHands` without XOR, using only AND, OR and NOT. Check that the scenario still passes.
