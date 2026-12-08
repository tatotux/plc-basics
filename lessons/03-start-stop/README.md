# Lesson 03: start/stop with latching (seal-in), SR and RS

**Goal:** make a motor stay on after you let go of the start button, and decide what wins when both buttons are pressed.

## The idea

Push buttons are momentary: they are 1 only while your finger is on them. To keep a motor running, the program must **remember** that Start was pressed. There are two common ways:

- **Seal-in (latching) rung.** The motor output is used as a contact in parallel with Start. Once the motor is on, it keeps itself on until Stop breaks the rung. This is the oldest trick in relay logic, and it still works the same in a PLC.
- **A latch block.** `RS` and `SR` are flip-flops with a set input and a reset input.

The question is what happens if both buttons are pressed together:

| Block | Inputs | Both pressed | Use it for |
| --- | --- | --- | --- |
| `RS` | `S`, `R1` | off (reset wins) | motors, heaters, anything that must stop |
| `SR` | `S1`, `R` | on (set wins) | rare: alarms you must not lose |

The input with the **1** in its name is the one that wins. Remember that and you will never mix them up.

## Real-world example

A conveyor motor with a green Start button and a red Stop button. In a real panel the Stop button is **normally closed**: the input reads 1 when nobody presses it. If the wire breaks, the input drops to 0 and the motor stops. That is fail-safe wiring. In this lesson Stop is normally open to keep the logic easy to read; the exercise asks you to switch it.

## Ladder

```text
      Start         Stop                                Motor
 |--+--] [--+--------]/[--------------------------------( )-----|
    |       |
    +--] [--+
      Motor            <- seal-in contact

      Start                                    +---------+
 |-----] [-------------------------------------| S   RS  |
                                               |         |    RsMotor
      Stop                                     |      Q1 |----( )----|
 |-----] [-------------------------------------| R1      |
                                               +---------+
```

## Structured Text

```iecst
PROGRAM Lesson03
(* Start/stop for a motor, written three ways. *)
VAR_INPUT
  Start : BOOL;     (* %I0.0  green button, normally open *)
  Stop : BOOL;      (* %I0.1  red button *)
END_VAR
VAR_OUTPUT
  Motor : BOOL;     (* %Q0.0  seal-in circuit *)
  RsMotor : BOOL;   (* %Q0.1  RS latch: stop wins *)
  SrMotor : BOOL;   (* %Q0.2  SR latch: start wins *)
END_VAR
VAR
  StopWins : RS;
  StartWins : SR;
END_VAR

(* 1. Seal-in: the motor keeps itself on until Stop is pressed *)
Motor := (Start OR Motor) AND NOT Stop;

(* 2. RS latch: if both buttons are pressed, R1 (reset) wins *)
StopWins(S := Start, R1 := Stop);
RsMotor := StopWins.Q1;

(* 3. SR latch: if both buttons are pressed, S1 (set) wins *)
StartWins(S1 := Start, R := Stop);
SrMotor := StartWins.Q1;

END_PROGRAM
```

## Function block view

```text
           +-------+                     +-------+
 Start ----| S  RS |         Start ------| S1 SR |
           |    Q1 |--> RsMotor          |    Q1 |--> SrMotor
 Stop -----| R1    |         Stop -------| R     |
           +-------+                     +-------+
```

## Siemens TIA Portal

| This course | S7-1200 / S7-1500 |
| --- | --- |
| `Start`, `Stop` | `%I0.0`, `%I0.1` |
| `Motor`, `RsMotor`, `SrMotor` | `%Q0.0`, `%Q0.1`, `%Q0.2` |
| seal-in rung | same rung in LAD, or `"Motor" := ("Start" OR "Motor") AND NOT "Stop";` in SCL |
| set/reset coils | Set output `-(S)-`, Reset output `-(R)-` |
| latch boxes | `SR` and `RS` flip-flop boxes in LAD/FBD |

Watch out: Siemens names these boxes the other way around from IEC. In TIA Portal, `SR` has inputs `S` and `R1` (reset wins) and `RS` has `R` and `S1` (set wins). The rule still holds: **the input with the 1 wins**. Always read the pin names, not the box name.

## Try it

```sh
node src/cli.mjs lessons/03-start-stop/program.st --scenario lessons/03-start-stop/scenario.json
```

```text
time (ms)  Start  Stop  Motor  RsMotor  SrMotor
---------  -----  ----  -----  -------  -------
        0      0     0      0        0        0
     1000      1     0      1        1        1
     1200      0     0      1        1        1
     3000      0     1      0        0        0
     3200      0     0      0        0        0
     5000      1     1      0        0        1
     5500      0     0      0        0        1
     6500      0     1      0        0        0
     6700      0     0      0        0        0

checks: 16 passed, 0 failed
```

At 5000 ms both buttons are pressed. The seal-in rung and the RS latch turn the motor off. The SR latch keeps it on, and it is still on after both buttons are released, until Stop is pressed alone at 6500 ms.

## Exercise

1. Change `Stop` to a normally closed button: rename it `StopNC`, make the program stop the motor when `StopNC = 0`, and update the scenario so `StopNC` is `true` at time 0.
2. Add a `Running` lamp output that is on while any of the three motor outputs is on.
