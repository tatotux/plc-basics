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
