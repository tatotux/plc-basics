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
