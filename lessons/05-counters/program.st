PROGRAM Lesson05
(* Count boxes on a conveyor. A batch is 5 boxes. *)
VAR_INPUT
  PartSensor : BOOL;   (* %I0.0  photo eye, 1 while a box passes *)
  Reset : BOOL;        (* %I0.1 *)
END_VAR
VAR_OUTPUT
  Count : INT;         (* %QW64 or an HMI tag *)
  BatchDone : BOOL;    (* %Q0.0 *)
END_VAR
VAR
  Counter : CTU;
  PartEdge : R_TRIG;
  Edges : INT;         (* counted by hand with an edge *)
  WrongCount : INT;    (* the classic bug: no edge *)
END_VAR

(* The CTU block has its own edge detection on CU *)
Counter(CU := PartSensor, R := Reset, PV := 5);
Count := Counter.CV;
BatchDone := Counter.Q;

(* Doing it by hand: R_TRIG is on for one scan only *)
PartEdge(CLK := PartSensor);
IF PartEdge.Q THEN
  Edges := Edges + 1;
END_IF;

(* Wrong: this adds 1 on every scan while the box is in front of the sensor *)
IF PartSensor THEN
  WrongCount := WrongCount + 1;
END_IF;

END_PROGRAM
