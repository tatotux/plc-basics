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
