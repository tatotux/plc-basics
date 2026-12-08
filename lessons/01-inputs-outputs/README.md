# Lesson 01: inputs, outputs and the scan cycle

**Goal:** a push button turns on a lamp, and you see why a PLC can miss a very short press.

## The idea

A PLC does not react to a button "instantly". It runs a loop, over and over, called the **scan cycle**:

1. **Read inputs.** Copy the state of every input terminal into memory (the *input image*).
2. **Execute.** Run your program once, from top to bottom, using that copy.
3. **Write outputs.** Copy the results (the *output image*) to the output terminals.

One loop is one **scan**. On a small PLC a scan takes a few milliseconds. Because the inputs are read only once per scan, the whole program sees the same value of `Button`, even if the real button changes in the middle.

## Real-world example

A doorbell button and a light in a control panel. The button is wired to input `%I0.0`, the light to output `%Q0.0`.

## Ladder

```text
      Button                                   Lamp
 |-----] [----------------------------------------( )-----|
      %I0.0                                    %Q0.0
```

`] [` is a normally open contact: it conducts when the input is 1. `( )` is a coil: it writes the result of the rung to the output.

## Structured Text

```iecst
PROGRAM Lesson01
(* A push button turns a lamp on. That's it. *)
VAR_INPUT
  Button : BOOL;   (* Siemens: %I0.0 *)
END_VAR
VAR_OUTPUT
  Lamp : BOOL;     (* Siemens: %Q0.0 *)
END_VAR

Lamp := Button;

END_PROGRAM
```

## Function block view

```text
 Button ----------------------> Lamp
```

No block needed: the output just follows the input.

## Siemens TIA Portal

| This course | S7-1200 / S7-1500 |
| --- | --- |
| `Button : BOOL` input | tag `"Button"` at `%I0.0` |
| `Lamp : BOOL` output | tag `"Lamp"` at `%Q0.0` |
| `] [` | Normally open contact |
| `( )` | Assignment (coil) |
| scan cycle | the main program cycle OB, `OB1 "Main"` |
| input image / output image | process image input (PII) / output (PIQ) |

In SCL (Siemens' name for Structured Text) the line is `"Lamp" := "Button";`.

## Try it

```sh
node src/cli.mjs lessons/01-inputs-outputs/program.st --scenario lessons/01-inputs-outputs/scenario.json
```

This scenario uses a slow scan of 100 ms so you can see the effect. Output:

```text
time (ms)  Button  Lamp
---------  ------  ----
        0       0     0
      500       1     1
     1500       0     0

checks: 5 passed, 0 failed
```

Look at the scenario file: the button is also pressed at 2030 ms and released at 2060 ms. That press lasts 30 ms and falls between two scans (2000 and 2100), so the PLC never sees it. On a real PLC with a 5 ms scan you would need a much shorter pulse to miss it, but it happens with fast sensors. That is why fast counters and interrupts exist.

## Exercise

1. Add a second output `LampOff` that is on when the button is **not** pressed.
2. Run the scenario again with `--scan 10`. Does the short press at 2030 ms show up now?
