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
