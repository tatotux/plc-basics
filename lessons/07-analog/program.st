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
