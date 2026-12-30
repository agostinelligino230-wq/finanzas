# Prismy

App de finanzas personales para Argentina: carga tus movimientos sola (mails y notificaciones de bancos y billeteras), los ordena por mes o de cobro a cobro, y te dice cómo venís.

- **Web:** React 19 · TypeScript · Vite · Tailwind CSS · PWA (`src/`), publicada en Vercel.
- **App:** Expo / React Native (`mobile/`, ver `mobile/AGENTS.md`).
- **Servidor:** Supabase: base de datos (`supabase/migrations/`) y funciones (`supabase/functions/`).
- **`shared/`:** las cuentas y reglas que usan la web, la app y el servidor. Si algo se calcula, va acá.

## Pantallas

| Ruta | Qué es |
|------|--------|
| `/` | Inicio: disponible, ingresos y gastos contra el mes anterior, cómo venís, meta y mes a mes |
| `/asistente` | Cuánto podés gastar y cuánto tenés que ahorrar este mes, alertas, límites por categoría y preguntas con IA |
| `/movimientos` | Todos los movimientos, con filtros |
| `/graficos` | Gastos por categoría y evolución |
| `/gastos-fijos` | Gastos fijos y tarjetas del mes |
| `/tarjetas` | Tarjetas, cuotas y resúmenes |
| `/ahorro` | Metas de ahorro, que se suman solas |
| `/sugerencias` | Guía de presupuesto con tus números |
| `/conectar` | Gmail, Mercado Pago y celular |

## Comandos

```bash
npm install
npm run dev        # desarrollo (necesita VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY, ver .env.example)
npm run typecheck  # tipos
npm test           # pruebas de las cuentas (tests/)
npm run build      # build de producción → dist/
npm run motor      # regenera supabase/functions/_shared/motor.js después de tocar shared/
```

## Asistente

Las cuentas las hace `shared/asistente.ts` (sin IA), y es lo mismo que usan la web, los avisos al celular y el chat. El servidor no puede leer `shared/` directo: usa `supabase/functions/_shared/motor.js`, que se genera con `npm run motor`.

La IA (Gemini) solo explica esos números. Arranca apagada: cada persona la activa y ve qué se manda. Van totales, categorías, fijos, metas y los diez gastos más grandes; nunca nombres de terceros, CBU, notas, fotos ni lugares (`resumenParaIA`).

Es la pestaña del centro, con la cantidad de avisos encima. No hay botones flotantes: lo que se carga a mano entra por «Cargar», en las tarjetas de Ingresos y Gastos de Inicio.

Usa los secretos que ya existen (`GEMINI_API_KEY` y `CRON_SECRET`). Opcionales: `GEMINI_MODEL_ASISTENTE`, `ASISTENTE_IA=off` para apagar el chat, `ASISTENTE_TOPE_DIARIO` (20 preguntas por persona) y `ASISTENTE_TOPE_MENSUAL` (1000 en toda la app).

## Diseño

- **Pensada para el teléfono.** La web usa la misma barra de abajo que la app; en computadora se abre a dos columnas.
- **Colores:** verde para lo que entra y para confirmar, violeta para lo que sale y para lo elegido. El ámbar es solo para advertencias. Los tokens están en `src/styles.css` y `mobile/src/lib/theme.ts`: si cambia uno, cambia el otro.
- **Oscuro de entrada.** Se pasa a claro desde el perfil (arriba a la derecha) y queda guardado en cada dispositivo.
- **Perfil:** nombre y foto en `user_settings` (`019_perfil.sql`). La foto se achica a 256 × 256 antes de subirla. Sin foto propia se usa la de Google, o la inicial.
- **Comparaciones:** el mes en curso se compara con el anterior a la misma altura, no contra el mes entero (`shared/comparar.ts`).
- **Movimiento:** desde el perfil se elige «Completas», «Suaves» o «Ninguna». Hasta que la persona elige, si el teléfono pide menos movimiento van las suaves.

## Bienvenida y metas

Al entrar por primera vez se pregunta cuánto entra por mes (aproximado, se puede saltear), qué día se cobra y si hay una meta. Con el ingreso se muestra cómo repartirlo; con la meta, cuánto separar por mes.

Una meta puede tener un plan aceptado: para qué mes, desde cuándo y cuánto por mes (`shared/metas.ts`). Mientras esté vigente, el límite del mes reserva esa cuota, la guía de presupuesto se ajusta y los avisos ayudan a cumplirla: gasto de más, ingreso extra, lo que falta separar y si hay que rehacer el plan. Una meta también puede arrancar cuando termina otra.

Todo se dice en totales del mes, nunca por día.

## Lo que se hace solo

- **Naranja X** avisa cada compra: el pago del resumen suma solo la diferencia (`shared/compras-tarjeta.ts`). Se calcula al mostrar, así que también corrige lo ya cargado; en la base queda lo que se pagó.
- **Un pago, un solo gasto:** si una transferencia o un consumo es el pago de un fijo ya marcado, suma una sola vez (`shared/un-pago.ts`). También se calcula al mostrar. Si hay más de una posibilidad, Inicio lo pregunta (`shared/preguntas.ts`) y la respuesta queda en `movements.paid_via`.
- **Saldos y reserva:** la persona pone una vez cuánto hay en cada cuenta y desde ahí se mueve con cada aviso (`shared/saldos.ts`, `account_balances`). Lo que queda sale de esos saldos, sin lo apartado. Al corregir un saldo, lo que no se puede explicar entra como «Sin identificar».
- **Pases entre cuentas propias:** no suman. La primera vez se pregunta si es el sueldo; con el sí, los próximos entran solos y uno hecho hasta 7 días antes cuenta para el mes que empieza.
- **Ahorro:** lo que entra en la categoría Ahorro va a las metas, en orden, o a la que nombre el movimiento (`metasConMovimientos`).
- **Límites y sugerencias:** salen de los ingresos y gastos reales. Un límite puesto a mano manda sobre el automático.
- **Inflación:** los promedios de otros meses se pasan a precios de hoy con el índice del INDEC (`shared/inflacion.ts`). Sin ese dato, se compara sin ajustar.

## Alertas en el celular

Se prenden con «Avisarme en el celular», en Asistente. Avisan si la persona gasta de más, cuando entra un movimiento por mail y antes de un vencimiento.

- **iPhone:** funcionan desde la web agregada a la pantalla de inicio (iOS 16.4 o más nuevo). Hay que abrirla desde ese ícono.
- **Android y computadora:** funcionan desde el navegador.
- **App instalada:** salen por Expo.

En la web no hay que configurar nada: `avisos-web` crea sola la clave que firma los avisos y la guarda en `web_push_key`, que solo lee el servidor. No hay que borrarla: las alertas que ya están prendidas dejarían de llegar hasta que cada persona las prenda otra vez. Los avisos viajan cifrados (`_shared/webpush.ts`) y los recibe `public/avisos-sw.js`.

## Conectar Gmail y Mercado Pago

Al volver de Google o Mercado Pago el permiso queda pendiente. La app lo confirma sola con un código y la sesión abierta, y el servidor lo guarda únicamente si es la misma persona que empezó (`supabase/functions/_shared/conexion.ts`). Así, pasarle el enlace a otro no sirve para leer su cuenta. Si la web se usa desde otro dominio, hay que sumarlo al secreto `APP_ORIGENES`.

## Publicación

Al entrar un cambio a `main`, `.github/workflows/publicar.yml` corre los controles, aplica las migraciones que falten y publica las funciones. La web la publica Vercel.

Se prende una sola vez: crear un token en Supabase (Account → Access Tokens) y guardarlo en GitHub (Settings → Secrets and variables → Actions) con el nombre `SUPABASE_ACCESS_TOKEN`. El repositorio es público: el token va solo ahí, nunca en un archivo. Sin el token, el workflow avisa y no publica nada.

Las migraciones nuevas se llaman `NNN_nombre.sql` y no llevan `begin` ni `commit`: cada una entra completa o no entra. La primera vez se dan por hechas la 001 a la 015.

La app del celular no se actualiza sola: necesita un build nuevo. Se arma en la nube de Expo, desde `mobile/` y con la sesión iniciada:

```bash
npm ci
npx eas-cli@latest build --platform android --profile preview
```

Devuelve un enlace para instalar el APK. Las claves públicas (`EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_ANON_KEY`) están cargadas en el entorno `preview` de Expo, y la firma de Android también vive ahí: si se pierde, los celulares tienen que desinstalar la app para poder actualizarla.

### Empezar de cero (una sola vez, 31/12/2026)

`.github/workflows/empezar-de-cero.yml` borra los datos de todas las personas y deja las cuentas, las conexiones y las notificaciones. No se puede deshacer, no corre antes de ese día y no corre dos veces. Desde el 31/12, Gmail y Mercado Pago se leen desde esa fecha (`supabase/functions/_shared/arranque.ts`).

## Integración continua

`.github/workflows/cosmos-build.yml` corre tipos, pruebas, control del motor y build en cada push.
