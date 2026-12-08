# IEC 61131-3 to Siemens S7-1200 / S7-1500 cheat sheet

This course uses plain IEC 61131-3 names. Siemens TIA Portal follows the same standard, with its own names and addresses. Use this page to translate.

## Languages

| IEC 61131-3 | TIA Portal | Notes |
| --- | --- | --- |
| Ladder Diagram (LD) | LAD | |
| Function Block Diagram (FBD) | FBD | |
| Structured Text (ST) | SCL | Same syntax, plus quotes for tags (see below) |
| Sequential Function Chart (SFC) | GRAPH | S7-1500 (and S7-300/400), not S7-1200 |
| Instruction List (IL) | STL | S7-1500 (and S7-300/400), not S7-1200 |

## Addresses

| What | IEC / this course | Siemens | Example |
| --- | --- | --- | --- |
| Digital input bit | `%IX0.0` (OpenPLC) | `%I0.0` | byte 0, bit 0 |
| Digital output bit | `%QX0.0` (OpenPLC) | `%Q0.0` | |
| Memory bit (internal) | `%MX0.0` | `%M0.0` | a "marker" or "flag" |
| Analog input word | `%IW0` (OpenPLC) | `%IW64` | first onboard AI on an S7-1200 |
| Analog output word | `%QW0` (OpenPLC) | `%QW64` | depends on the module |
| Memory word / double word | `%MW10`, `%MD20` | `%MW10`, `%MD20` | 16 and 32 bits |
| Data block | | `"MyDB".Field` or `%DB1.DBX0.0` | use symbolic names when you can |

Bits go 0..7 inside a byte: `%I0.7` is followed by `%I1.0`.

In SCL, global tags go in double quotes and local variables start with `#`:

```text
"Lamp" := "Button";        // global tags
#Count := #Count + 1;      // local variables of a block
```

## Data types

| Type | Size | Range | Notes |
| --- | --- | --- | --- |
| `BOOL` | 1 bit | 0 / 1 | |
| `INT` | 16 bits | -32768..32767 | the simulator wraps on overflow, like the PLC |
| `DINT` | 32 bits | about ±2.1 billion | |
| `REAL` | 32 bits | floating point | use for scaled analog values |
| `TIME` | 32 bits | up to `T#24D_20H_31M_23S_647MS` | written as `T#500ms`, `T#2s` |

## Ladder instructions

| Symbol | IEC name | TIA Portal name |
| --- | --- | --- |
| `-] [-` | normally open contact | Normally open contact |
| `-]/[-` | normally closed contact | Normally closed contact |
| `-( )-` | coil | Assignment |
| `-(S)-` / `-(R)-` | set / reset coil | Set output / Reset output |
| `-|P|-` / `-|N|-` | rising / falling edge contact | Scan operand for positive / negative signal edge |
| `-|NOT|-` | | Invert RLO |

## Function blocks

| IEC 61131-3 | Inputs → outputs | TIA Portal | Instance type |
| --- | --- | --- | --- |
| `TON` | IN, PT → Q, ET | Generate on-delay | `IEC_TIMER` |
| `TOF` | IN, PT → Q, ET | Generate off-delay | `IEC_TIMER` |
| `TP` | IN, PT → Q, ET | Generate pulse | `IEC_TIMER` |
| (none) | IN, R, PT → Q, ET | `TONR` Time accumulator | `IEC_TIMER` |
| `CTU` | CU, R, PV → Q, CV | Count up | `IEC_COUNTER` |
| `CTD` | CD, LD, PV → Q, CV | Count down | `IEC_COUNTER` |
| `CTUD` | (not in the simulator) | Count up and down | `IEC_COUNTER` |
| `R_TRIG` / `F_TRIG` | CLK → Q | same names (SCL) | `R_TRIG` / `F_TRIG` |
| `SR` | S1, R → Q1 (set wins) | `RS` box (S1 wins) | LAD/FBD box |
| `RS` | S, R1 → Q1 (reset wins) | `SR` box (R1 wins) | LAD/FBD box |

Yes, the last two rows are swapped. In IEC, `SR` is set-dominant. In TIA Portal the `SR` box has inputs `S` and `R1` and is reset-dominant. In both, **the input with the 1 wins**, so read the pins, not the name.

Calling a timer in SCL with a single-instance data block:

```text
"AlarmDelay".TON(IN := "HighTemp", PT := T#2s);
"Alarm" := "AlarmDelay".Q;
```

Inside a function block you would use a multi-instance: `#AlarmDelay(IN := ..., PT := ...);`.

## Compare, math and conversion

| This course (ST) | TIA Portal |
| --- | --- |
| `=`, `<>`, `<`, `>`, `<=`, `>=` | `CMP ==`, `CMP <>`, `CMP <`, `CMP >`, `CMP <=`, `CMP >=` |
| `+`, `-`, `*`, `/`, `MOD` | `ADD`, `SUB`, `MUL`, `DIV`, `MOD` |
| `x := y` | `MOVE` |
| `INT_TO_REAL(x)`, `REAL_TO_INT(x)` | `CONVERT`, or the same functions in SCL |
| `LIMIT(mn, x, mx)`, `MIN`, `MAX`, `ABS` | `LIMIT`, `MIN`, `MAX`, `ABS` |
| scaling by hand | `NORM_X` then `SCALE_X` |

## Program structure

| Idea | TIA Portal |
| --- | --- |
| the program that runs every scan | `OB1 "Main"` (Program cycle OB) |
| input image / output image | Process image input (PII) / output (PIQ) |
| scan time too long | the CPU has a maximum cycle time (150 ms by default) and goes to STOP if it is exceeded |
| reusable logic with memory | Function block (FB) with an instance DB |
| reusable logic without memory | Function (FC) |
| global data | Global data block (DB) |
