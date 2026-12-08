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
