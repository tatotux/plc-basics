# Lesson 08: from the simulator to real hardware

**Goal:** take a program that works here and run it on a real board: an Arduino with [arduino-lab](https://github.com/tatotux/arduino-lab), or a real PLC runtime with [OpenPLC](https://autonomylogic.com/).

## The program

A plant watering controller. With `Auto` on, the pump runs while the soil is dry. If the pump has run for 10 s and the soil still reads dry, the sensor is probably broken or out of the pot, so the pump stops and a fault lamp comes on. That one timer is the difference between a toy and something you can leave alone.

On many cheap soil sensors a **higher** reading means **drier** soil. Check yours: read it in dry and in wet soil, and set the limit (700 here) between the two.

```iecst
PROGRAM Lesson08
(* Plant watering: pump while the soil is dry, but never longer than 10 s in one go. *)
VAR_INPUT
  Auto : BOOL;          (* %I0.0   Arduino D2, OpenPLC %IX0.0 *)
  SoilRaw : INT;        (* %IW64   Arduino A0, OpenPLC %IW0   higher = drier on many cheap sensors *)
END_VAR
VAR_OUTPUT
  Pump : BOOL;          (* %Q0.0   Arduino D8 to a relay module, OpenPLC %QX0.0 *)
  SensorFault : BOOL;   (* %Q0.1   Arduino D13, OpenPLC %QX0.1 *)
END_VAR
VAR
  Dry : BOOL;
  MaxRun : TON;
END_VAR

Dry := SoilRaw > 700;

(* If the pump has run 10 s and the soil still reads dry, something is wrong *)
MaxRun(IN := Auto AND Dry, PT := T#10s);
SensorFault := MaxRun.Q;

Pump := Auto AND Dry AND NOT MaxRun.Q;

END_PROGRAM
```

```sh
node src/cli.mjs lessons/08-real-hardware/program.st --scenario lessons/08-real-hardware/scenario.json
```

```text
time (ms)  Auto  SoilRaw  Pump  SensorFault
---------  ----  -------  ----  -----------
        0     1      400     0            0
     2000     1      800     1            0
     5000     1      500     0            0
     7000     1      900     1            0
    17000     1      900     0            1
    18000     0      900     0            0

checks: 9 passed, 0 failed
```

From 7000 ms the sensor reads dry and never changes, like a sensor that fell out of the pot. The pump stops at 17000 ms and `SensorFault` turns on. Turning `Auto` off clears the fault.

## Ladder

```text
      Auto       +--------------+       +-----------+
 |-----] [-------| SoilRaw > 700|---+---| IN  TON  Q|------------------( )--|
                 +--------------+   |   |           |               SensorFault
                                    |   | PT T#10s  |
                                    |   +-----------+
                                    |     MaxRun.Q                     Pump
                                    +-------]/[-------------------------( )--|
```

## Path 1: Arduino Uno with arduino-lab

[arduino-lab](https://github.com/tatotux/arduino-lab) is a block editor that runs the same kind of scan cycle in the browser and then writes the Arduino sketch for you. Build this diagram:

| Block in arduino-lab | Settings | Connect to |
| --- | --- | --- |
| Switch | pin D2 | AND #1, input A |
| Potentiometer | pin A0 (stands in for the soil sensor) | Compare, input A |
| Constant | value 700 | Compare, input B |
| Compare | `>` | AND #1, input B |
| AND #1 | | TON input, and AND #2 input A |
| On delay (TON) | 10000 ms | NOT, and LED on D13 (`SensorFault`) |
| NOT | | AND #2, input B |
| AND #2 | | Digital output D8 (`Pump`) |

Press **Simulate**, turn the switch on and move the potentiometer above 700. Then open **Code**, download `sketch.ino` or compile it, and upload it to the board.

Wiring:

- Switch between D2 and GND (the input uses `INPUT_PULLUP`).
- Soil sensor or potentiometer: 5V, GND, signal to A0.
- D8 to the input of a relay module (or a transistor driver). The pump goes on the relay contacts with its own power supply. **Never** power a pump straight from an Arduino pin.
- D13 already has the onboard LED for the fault.

## Path 2: a real PLC runtime with OpenPLC

[OpenPLC](https://autonomylogic.com/) is a free, open-source PLC. You write the program in the OpenPLC Editor (Ladder, ST, FBD and others) and run it on a Raspberry Pi or a Linux PC with OpenPLC Runtime, or compile it for an Arduino board straight from the editor. The editor also has a simulator target, so you can test with nothing plugged in.

1. Install the [OpenPLC Editor](https://github.com/Autonomy-Logic/openplc-editor) and create a project with one Structured Text program.
2. Copy the variables and the body of `program.st` into it.
3. Give each I/O variable an address. OpenPLC uses standard IEC addresses: `%IX0.0` for the first digital input, `%QX0.0` for the first digital output, `%IW0` for the first analog input. In OpenPLC you put located variables in a plain `VAR` block:

```iecst
VAR
  Auto AT %IX0.0 : BOOL;
  SoilRaw AT %IW0 : INT;
  Pump AT %QX0.0 : BOOL;
  SensorFault AT %QX0.1 : BOOL;
END_VAR
```

4. Pick the target (simulator, an Arduino board, or a Raspberry Pi running OpenPLC Runtime), then upload. The editor shows which physical pin each address uses on your board.

The simulator in this repo also accepts `AT %IX0.0` in declarations, so you can keep one file for both.

Check the analog range your target reports: read the raw value with the sensor in dry soil and in wet soil, then adjust the 700 limit to match.

## Path 3: Siemens S7-1200

If you have access to a real Siemens PLC (at school or work), here is the same program in TIA Portal terms:

| This course | S7-1200 |
| --- | --- |
| `Auto` | `%I0.0` |
| `SoilRaw` | `%IW64` (0..27648) |
| `Pump`, `SensorFault` | `%Q0.0`, `%Q0.1` |
| `MaxRun : TON` | `IEC_TIMER` instance |
| `SoilRaw > 700` | `CMP >`, with the limit rescaled to 0..27648 (700/1023 × 27648 ≈ 18918) |

See the full [Siemens cheat sheet](../../docs/siemens-cheatsheet.md).

## Before you power anything

- Test every program in the simulator first, then on the bench with LEDs instead of motors.
- Keep mains voltage away from your breadboard. Use a relay module rated for the load, or ask someone who is qualified.
- Add a manual way to turn the pump off that does not depend on the program.

## Exercise

1. Add a `Reset` input so the fault stays on (latched) until someone presses it, even if `Auto` is switched off. Hint: lesson 03.
2. Add a minimum pause of 30 s between two watering runs so the water has time to soak in.
