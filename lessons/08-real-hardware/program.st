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
