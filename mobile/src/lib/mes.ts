import { useState } from "react";
import { currentCycle, type Cobro } from "../../../shared/cobro";

// El mes que se está mirando. La app puede quedar abierta días en el teléfono: si estaba en el de ahora y empezó otro, pasa sola al nuevo.
export function useMes(cobro?: Cobro | null) {
  const actual = currentCycle(cobro);
  const [month, setMonth] = useState(actual);
  const [visto, setVisto] = useState(actual);
  if (visto !== actual) {
    setVisto(actual);
    if (month === visto) setMonth(actual);
  }
  return [month, setMonth] as const;
}
