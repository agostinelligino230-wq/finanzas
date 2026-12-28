// Lo que usan las funciones de Supabase. Se arma en un solo archivo con «npm run motor»
// (supabase/functions/_shared/motor.js): así el servidor hace exactamente las mismas cuentas que la web.
export { alertaParaAvisar, analizar, limiteFromRow, resumenParaIA, MAX_PREGUNTA } from "./asistente";
export { goalFromRow, metasConMovimientos } from "./ahorro";
export { categoryFromRow, DEFAULT_CATEGORIES } from "./categorias";
export { cobroFromRow, currentCycle, cycleRange } from "./cobro";
export { getDollarQuote } from "./dollar";
export { amountFromRow, dueDateIn, fixedFromRow, fixedPaymentFromRow, fixedRowsFor } from "./fijos";
export { shiftMonth } from "./format";
export { getInflacion } from "./inflacion";
export { fromRow, loadAllRows } from "./movimientos";
export { COMPRA_POR_COMPRA } from "./compras-tarjeta";
export { descripcionDelSueldo } from "./preguntas";
export { avisoDelRepaso, porOrdenar } from "./repaso";
export { conDestino, cuentaFromRow, diaDelSueldo, plataDe } from "./saldos";
export { ordenarPagos } from "./un-pago";
export { cardFromRow, cardItemFromRow, cardPaymentFromRow, statementFromRow } from "./tarjetas";
