# Cartera

App personal para seguir mi cartera: valor, rentabilidad y peso real de cada posición, aviso de concentración y fichas de tesis por acción. Es una PWA: se usa en el navegador y se instala en el móvil como una app.

La app da información y avisos. No da recomendaciones de compra o venta.

## Qué hay en la v1

- **Resumen**: valor total, rentabilidad, reparto núcleo / acciones / liquidez, aviso si una posición supera el umbral (15 % por defecto) o si la liquidez baja del mínimo, y tesis que toca revisar.
- **Posiciones**: núcleo de largo plazo y acciones por separado, con participaciones, precio medio, valor, rentabilidad y peso. Importación de operaciones por CSV.
- **Ficha**: gráfico del último año con tu precio medio, tesis (por qué la tengo, qué la rompería, cuándo revisaría una venta, fecha de revisión), diario de revisiones y operaciones.
- **Ajustes**: liquidez, liquidez mínima y umbral de concentración.
- **Value**: laboratorio de value investing (ver abajo).

Precios: Yahoo Finance (acciones de EE. UU. con el ticker, ETF europeos con el símbolo de Xetra, p. ej. `VUAA.DE`), convertidos a euros. Finnhub como respaldo opcional. Los fondos (Magallanes) llevan precio manual.

## Laboratorio value

Adapta a value investing la idea «la IA lee, el código decide, la persona firma».

- `src/lib/value/companies.ts`: 14 fichas con esquema fijo. Los datos llevan fuente y fecha; los escenarios son supuestos.
- `src/lib/value/engine.ts`: motor de reglas sin IA (valor por escenarios, descuento exigido, señales de trampa, cartera ficticia frente a VUAA, peso real).
- `src/lib/value/analyst.ts`: instrucciones para la IA y validación de lo que devuelve. En la app todavía no hay analista conectado, porque necesita una clave de API de pago.
- `value-page/`: la misma pantalla como página suelta (`npm run build:value-page`).

No envía órdenes ni recomienda comprar o vender. Las posiciones reales nunca van en el repositorio.

## Puesta en marcha

1. **Supabase** (gratis): crea un proyecto en [supabase.com](https://supabase.com), abre *SQL Editor* y ejecuta `supabase/migrations/0001_init.sql` y después `0002_value.sql`.
2. En *Authentication → Users* pulsa *Add user* y crea tu usuario con tu email. Solo pueden entrar usuarios creados ahí.
3. En *Authentication → URL Configuration* pon como *Site URL* la dirección de la app en Vercel.
4. **Vercel** (gratis): importa este repositorio y añade las variables de `.env.example`.
5. En el móvil, abre la web y elige *Añadir a pantalla de inicio*.

Sin variables de Supabase la app arranca en modo demo con datos inventados.

## Desarrollo

```bash
npm install
npm run dev     # http://localhost:3000
npm test        # cálculos de la cartera
npm run build
```

Stack: Next.js 16 (App Router, Cache Components), TypeScript, Tailwind CSS 4, Supabase (Postgres + login por enlace mágico con RLS).
