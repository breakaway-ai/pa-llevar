# Pa' llevar MVP Implementation Plan

Nota de construcción del 4 de diciembre de 2026. El plan ya se ejecutó. El comportamiento vigente está en el código y en el README. Este archivo no es la documentación del producto.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Un bot de WhatsApp que toma pedidos de una fondita y los cobra con CoDi por notificación, más un panel web donde el dueño publica el menú del día desde una foto y ve los pedidos pagados en vivo.

**Architecture:** Una sola app Next.js (App Router) en Vercel. Dos entradas externas: `/api/whatsapp` (mensajes de Meta) y `/api/pey` (avisos de pago). El agente conversa con Claude usando herramientas; el servidor valida platillos y calcula totales. Supabase guarda todo y empuja cambios al panel por Realtime.

**Tech Stack:** Next.js (última versión estable, TypeScript, App Router), Supabase (Postgres, Auth, Realtime, Storage, `@supabase/ssr`), `@anthropic-ai/sdk`, `standardwebhooks`, `zod`, Vitest, Tailwind.

**Spec:** `docs/superpowers/specs/2026-12-04-pa-llevar-design.md`. Referencia del API de pey: `/mnt/project-files/CODI.md` (copiarla a `docs/pey-api.md` en la Tarea 1).

## Global Constraints

- Entrega del MVP: domingo 6 de diciembre de 2026. Entrega al hackatón: 12 de diciembre, 23:59, hora de CDMX.
- Todo texto visible para el usuario va en español de México. Identificadores de código en inglés.
- Dinero siempre en centavos enteros (`*_cents`). Solo se convierte a pesos al llamar a pey (`cents / 100`) y al mostrar.
- El total de un pedido lo calcula el servidor desde la base de datos. Ningún número que venga del modelo se usa como precio o total.
- Un pedido pasa a `paid` solo dentro del manejador del webhook de pey con firma válida, o en la conciliación con `GET /transaction/{id}` que devuelva `PAID`.
- Llaves solo en variables de entorno del servidor. Nada con prefijo `NEXT_PUBLIC_` salvo la URL y la llave pública de Supabase.
- pey: base `https://api.pey.mx`, `Authorization: Bearer ${PEY_API_KEY}`. `concept` máximo 40 caracteres. `expiration` 360. `numRef` de 1 a 7 dígitos.
- Zona horaria de negocio: `America/Mexico_City`.
- El nombre del proyecto no incluye "pey" ni "CoDi".
- Antes de escribir código que llame a Claude, cargar la skill `claude-api`. Modelo por defecto `claude-sonnet-5-5`, configurable con `ANTHROPIC_MODEL`.
- La versión del Graph API de Meta no se fija de memoria: va en `WHATSAPP_GRAPH_VERSION` y se toma de la consola de Meta.
- Las pruebas no llaman a servicios reales: `fetch` y el cliente de Claude se simulan.
- Un commit por tarea como mínimo. Sin identificadores de modelo en commits ni comentarios.

## Variables de entorno

`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, `PEY_API_KEY`, `PEY_WEBHOOK_SECRET`, `WHATSAPP_TOKEN`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_GRAPH_VERSION`, `APP_URL`, `DEMO_CHARGE_CENTS` (opcional).

## Review Focus

1. **Número no mexicano o `wa_id` raro.** `toPhone10` devuelve `null`; el bot explica que la notificación solo llega a números de México y ofrece el QR. No se llama a `/codi/pn`. (Prueba en Tarea 3 y Tarea 6.)
2. **Aviso de pey repetido, o un QR pagado dos veces.** El pedido se marca pagado una vez y el cliente recibe una sola confirmación; el segundo pago del QR queda registrado en `pey_events` con `note = 'extra_payment'`. (Tarea 4.)
3. **El cliente confirma otra vez con un cobro pendiente.** No se crea un segundo cobro; la herramienta devuelve `already_pending` y el bot lo dice. (Tarea 6.)
4. **Platillo agotado, inexistente o cantidad absurda.** `setDraft` rechaza `qty` fuera de 1 a 50, platillos de otro menú y agotados, con el motivo por línea. (Tarea 6.)
5. **Mensaje que no es texto, o no hay menú publicado hoy.** Audio, imagen, sticker y ubicación reciben una respuesta fija; sin menú publicado el bot dice que el menú aún no está listo y no llama al modelo. (Tarea 5 y Tarea 7.)

## Estructura de archivos

```
src/lib/env.ts                 lectura validada de variables (zod)
src/lib/domain/phone.ts        toPhone10
src/lib/domain/money.ts        formatMXN, centsToPesos
src/lib/domain/concept.ts      buildConcept, buildNumRef
src/lib/domain/time.ts         businessDay (America/Mexico_City)
src/lib/db/admin.ts            cliente Supabase con service role (solo servidor)
src/lib/db/server.ts, client.ts clientes con sesión (@supabase/ssr)
src/lib/db/types.ts            tipos generados de la base
src/lib/pey/client.ts          createPush, createQr, getTransaction
src/lib/pey/webhook.ts         verifyPeyWebhook, handlePeyEvent
src/lib/whatsapp/client.ts     sendText, sendImage, downloadMedia
src/lib/whatsapp/inbound.ts    verifyMetaSignature, parseInbound
src/lib/orders/service.ts      setDraft, confirmAndCharge, requestQr, reconcileExpired, markPaid
src/lib/menu/extract.ts        extractMenu (Claude visión)
src/lib/menu/service.ts        createDraftMenu, updateDish, publishMenu, currentMenu
src/lib/bot/agent.ts           runAgent (bucle de herramientas)
src/lib/bot/handle.ts          handleInbound (orquesta todo por mensaje)
src/app/api/whatsapp/route.ts  GET verificación, POST mensajes
src/app/api/pey/route.ts       POST avisos de pago
src/app/api/menu-image/[menuId]/route.tsx  PNG del menú (next/og)
src/app/(panel)/...            login, pedidos, menu, conversaciones, ventas, clientes
supabase/migrations/0001_init.sql
scripts/smoke-charge.ts        cobro real de $0.01 para probar a mano
```

---

### Task 1: Proyecto base

**Files:**
- Create: app Next.js en la raíz, `vitest.config.ts`, `src/lib/env.ts`, `src/lib/env.test.ts`, `.env.example`, `docs/pey-api.md` (copia de `/mnt/project-files/CODI.md`), `docs/superpowers/` (copia de spec y plan)

**Interfaces:**
- Produces: `env` (objeto tipado con todas las variables de la sección anterior; `DEMO_CHARGE_CENTS?: number`, `ANTHROPIC_MODEL` con default `claude-sonnet-5-5`), `getEnv(source: Record<string,string|undefined>): Env` que lanza `Error` listando las variables faltantes. Comandos `npm test` (vitest run) y `npm run typecheck`.

- [ ] **Step 1:** `npx create-next-app@latest . --typescript --tailwind --app --src-dir --eslint --use-npm` y agregar `vitest`, `zod`, `@supabase/supabase-js`, `@supabase/ssr`, `@anthropic-ai/sdk`, `standardwebhooks`.
- [ ] **Step 2: Prueba que falla** en `src/lib/env.test.ts`:

```ts
it('lists every missing variable', () => {
  expect(() => getEnv({})).toThrow(/PEY_API_KEY/);
  expect(() => getEnv({})).toThrow(/WHATSAPP_TOKEN/);
});
it('parses DEMO_CHARGE_CENTS as a number and defaults the model', () => {
  const e = getEnv({ ...fullEnv, DEMO_CHARGE_CENTS: '1', ANTHROPIC_MODEL: undefined });
  expect(e.DEMO_CHARGE_CENTS).toBe(1);
  expect(e.ANTHROPIC_MODEL).toBe('claude-sonnet-5-5');
});
```

- [ ] **Step 3:** Run `npm test`. Expected: FAIL, `getEnv` no existe.
- [ ] **Step 4:** Implementar `getEnv` con zod y exportar `env` perezoso (no evaluar al importar, para que las pruebas no exijan variables).
- [ ] **Step 5:** `npm test && npm run typecheck`. Expected: PASS.
- [ ] **Step 6:** Commit `chore: scaffold Next.js app with env validation`.

### Task 2: Base de datos

**Files:**
- Create: `supabase/migrations/0001_init.sql`, `supabase/seed.sql`, `src/lib/db/admin.ts`, `src/lib/db/server.ts`, `src/lib/db/client.ts`, `src/lib/db/types.ts`

**Interfaces:**
- Produces: tablas (todas con `id uuid pk default gen_random_uuid()`, `created_at timestamptz default now()`):
  - `restaurants(name, wa_phone_number_id text unique, pey_bank_account_id text null)`
  - `memberships(user_id uuid references auth.users, restaurant_id)`
  - `menus(restaurant_id, business_day date, status text check in ('draft','published','archived'), photo_path text, image_url text null)`
  - `dishes(menu_id, name, description text, emoji text, category text, price_cents int check (price_cents > 0), available bool default true, position int)`
  - `customers(restaurant_id, wa_id text, phone10 text null, name text null, unique(restaurant_id, wa_id))`
  - `messages(restaurant_id, customer_id, direction text check in ('in','out'), kind text, body text, wa_message_id text unique null)`
  - `orders(restaurant_id, customer_id, menu_id, number int, service text check in ('mesa','llevar') null, table_label text null, status text check in ('draft','awaiting_payment','paid','delivered','expired','cancelled'), total_cents int default 0, paid_at timestamptz null, unique(restaurant_id, number))`
  - `order_items(order_id, dish_id, dish_name text, unit_price_cents int, qty int check (qty between 1 and 50), notes text null)`
  - `charges(order_id, kind text check in ('pn','qr'), pey_transaction_id text unique null, pey_qr_id text unique null, amount_cents int, status text check in ('pending','paid','expired'), expires_at timestamptz, paid_at timestamptz null)`
  - `pey_events(webhook_id text primary key, type text, payload jsonb, note text null)`
  - Función SQL `next_order_number(p_restaurant uuid) returns int` (máximo + 1, con bloqueo por restaurante).
  - RLS activado en todas. Política de `select` para `authenticated` cuando `restaurant_id` está en sus `memberships` (en `dishes`, `order_items`, `charges` por la tabla padre). Escrituras del panel solo en `menus` y `dishes` y `orders.status` a `delivered`. El servidor usa service role.
  - Realtime: `alter publication supabase_realtime add table orders, messages;`
  - Storage: bucket público `menus`.
- Produces: `adminDb()` (service role, lanza si se importa en cliente), `serverDb()` (cookies), `browserDb()`.

- [ ] **Step 1:** Escribir la migración y `seed.sql` (un restaurante "Fonda Doña Mary" con `wa_phone_number_id` tomado de `current_setting('app.seed_phone_id', true)` o un marcador que se actualiza a mano).
- [ ] **Step 2:** Aplicar al proyecto de Supabase (`apply_migration` del conector o `supabase db push`). Expected: sin errores; `list_tables` muestra las 10 tablas.
- [ ] **Step 3:** Verificar RLS con SQL: como rol `anon`, `select count(*) from orders` devuelve 0 filas visibles aunque existan datos.
- [ ] **Step 4:** Generar `src/lib/db/types.ts` (`generate_typescript_types`) y escribir los tres clientes.
- [ ] **Step 5:** `npm run typecheck`. Expected: PASS. Commit `feat: database schema, RLS and Supabase clients`.

### Task 3: Funciones de dominio

**Files:**
- Create: `src/lib/domain/{phone,money,concept,time}.ts` y sus `.test.ts`

**Interfaces:**
- Produces:
  - `toPhone10(waId: string): string | null`
  - `formatMXN(cents: number): string` (ejemplo `"$1,250.50"`)
  - `centsToPesos(cents: number): number`
  - `buildConcept(orderNumber: number, restaurantName: string, demo: boolean): string` (máximo 40 caracteres, sin acentos ni comillas)
  - `buildNumRef(orderNumber: number): string`
  - `businessDay(now?: Date): string` (`YYYY-MM-DD` en `America/Mexico_City`)

- [ ] **Step 1: Pruebas que fallan**

```ts
expect(toPhone10('5215512345678')).toBe('5512345678');
expect(toPhone10('525512345678')).toBe('5512345678');
expect(toPhone10('5512345678')).toBe('5512345678');
expect(toPhone10('+52 1 55 1234 5678')).toBe('5512345678');
expect(toPhone10('14155550123')).toBeNull();
expect(toPhone10('')).toBeNull();

expect(formatMXN(125050)).toBe('$1,250.50');
expect(centsToPesos(1)).toBe(0.01);

expect(buildConcept(123, "Fonda Doña Mary's", false)).toBe('Pa llevar 123 Fonda Dona Marys');
expect(buildConcept(123, 'Fonda', true)).toBe('DEMO Pa llevar 123 Fonda');
expect(buildConcept(7, 'x'.repeat(80), false).length).toBeLessThanOrEqual(40);

expect(buildNumRef(123)).toBe('123');
expect(buildNumRef(12345678)).toBe('2345678');
expect(buildNumRef(10000000)).toBe('1');   // nunca "0000000" ni vacío

expect(businessDay(new Date('2026-12-05T03:30:00Z'))).toBe('2026-12-04');
```

- [ ] **Step 2:** `npm test src/lib/domain`. Expected: FAIL.
- [ ] **Step 3:** Implementar. `buildNumRef` = `String(orderNumber % 10_000_000 || 1)`.
- [ ] **Step 4:** `npm test src/lib/domain`. Expected: PASS. Commit `feat: domain helpers for phone, money, concept and business day`.

### Task 4: Cliente de pey y webhook de pagos

**Files:**
- Create: `src/lib/pey/client.ts`, `src/lib/pey/webhook.ts`, `src/app/api/pey/route.ts`, pruebas junto a cada uno, `scripts/smoke-charge.ts`

**Interfaces:**
- Consumes: `env`, `adminDb`, `centsToPesos`.
- Produces:
  - `createPush(p: { amountCents: number; phone10: string; concept: string; numRef: string; metadata: Record<string,string>; bankAccountId?: string }): Promise<{ transactionId: string; codiId: string }>`
  - `createQr(p: { amountCents: number; concept: string; numRef: string; metadata: Record<string,string>; bankAccountId?: string }): Promise<{ qrId: string; qrImageBase64: string | null; qrString: string }>` (envía `expiration: 360`, `generateImage: true`)
  - `getTransaction(id: string): Promise<{ status: 'PENDING' | 'PAID'; amountCents: number }>`
  - `class PeyError extends Error { status: number; type: string }` para respuestas no 2xx.
  - `verifyPeyWebhook(rawBody: string, headers: Headers): PeyEvent` (lanza si la firma es inválida)
  - `type PeyEvent = { webhookId: string; type: string; transactionId?: string; codiQrId?: string; amountCents?: number; raw: unknown }`
  - `handlePeyEvent(e: PeyEvent, deps: { markPaid: (chargeId: string) => Promise<void> }): Promise<'paid' | 'duplicate' | 'extra_payment' | 'unknown_charge' | 'amount_mismatch' | 'ignored'>`
- La ruta responde 401 con firma inválida y 200 en todos los demás casos (incluido `unknown_charge`, para que pey no reintente sin fin).

- [ ] **Step 1: Pruebas que fallan del cliente** (con `fetch` simulado): `createPush` hace `POST https://api.pey.mx/codi/pn` con cuerpo `{ amount: 0.01, phoneNumber: '5512345678', concept, expiration: 360, numRef, metadata }` y cabecera `Authorization: Bearer <key>`; una respuesta 400 `{ error: { type: 'INVALID_AMOUNT', message } }` lanza `PeyError` con `type === 'INVALID_AMOUNT'`; `getTransaction` convierte `amount: 102.5` en `amountCents: 10250`.
- [ ] **Step 2: Pruebas que fallan de `handlePeyEvent`** (con base simulada o de prueba):

```ts
// cobro pn pendiente con pey_transaction_id 'T1' y amount_cents 100
expect(await handle(ev({ webhookId: 'w1', type: 'codi.pn.payment_received', transactionId: 'T1', amountCents: 100 }))).toBe('paid');
expect(markPaid).toHaveBeenCalledTimes(1);
expect(await handle(ev({ webhookId: 'w1', /* mismo aviso */ }))).toBe('duplicate');
expect(markPaid).toHaveBeenCalledTimes(1);
// QR ya pagado, llega otro pago con webhookId distinto
expect(await handle(ev({ webhookId: 'w3', type: 'codi.qr.payment_received', codiQrId: 'Q1', amountCents: 100 }))).toBe('extra_payment');
expect(await handle(ev({ webhookId: 'w4', type: 'codi.pn.payment_received', transactionId: 'NOPE', amountCents: 100 }))).toBe('unknown_charge');
expect(await handle(ev({ webhookId: 'w5', type: 'codi.pn.payment_received', transactionId: 'T2', amountCents: 50 }))).toBe('amount_mismatch');
expect(await handle(ev({ webhookId: 'w6', type: 'bank.account.updated' }))).toBe('ignored');
```

- [ ] **Step 3:** `npm test src/lib/pey`. Expected: FAIL.
- [ ] **Step 4:** Implementar. La deduplicación es un `insert` en `pey_events` con `webhook_id` como llave; conflicto significa `duplicate`. `verifyPeyWebhook` usa `new Webhook(env.PEY_WEBHOOK_SECRET).verify(rawBody, headers)` y lee `webhook-id`. La ruta lee el cuerpo con `await req.text()`.
- [ ] **Step 5:** Prueba de la ruta: firma inválida devuelve 401; aviso válido firmado con el mismo secreto devuelve 200.
- [ ] **Step 6:** `scripts/smoke-charge.ts <phone10>`: crea un cobro de 1 centavo con `createPush` e imprime `transactionId`. Se corre a mano con llaves reales.
- [ ] **Step 7:** `npm test src/lib/pey src/app/api/pey`. Expected: PASS. Commit `feat: pey client and signed, idempotent payment webhook`.

### Task 5: Cliente y entrada de WhatsApp

**Files:**
- Create: `src/lib/whatsapp/client.ts`, `src/lib/whatsapp/inbound.ts`, `src/app/api/whatsapp/route.ts`, pruebas junto a cada uno, `src/lib/whatsapp/fixtures/*.json` (cargas de ejemplo de Meta: texto, audio, imagen, estado de entrega)

**Interfaces:**
- Consumes: `env`, `adminDb`, `toPhone10`.
- Produces:
  - `sendText(phoneNumberId: string, toWaId: string, body: string): Promise<{ waMessageId: string }>`
  - `sendImage(phoneNumberId: string, toWaId: string, imageUrl: string, caption?: string): Promise<{ waMessageId: string }>`
  - `verifyMetaSignature(rawBody: string, signatureHeader: string | null): boolean` (HMAC SHA-256 con `WHATSAPP_APP_SECRET`, cabecera `X-Hub-Signature-256: sha256=<hex>`, comparación en tiempo constante)
  - `parseInbound(payload: unknown): InboundMessage[]`
  - `type InboundMessage = { phoneNumberId: string; waId: string; profileName: string | null; waMessageId: string; kind: 'text' | 'audio' | 'image' | 'other'; text: string | null }`
  - La ruta `POST` guarda cada mensaje nuevo y llama a `handleInbound(msg)` dentro de `after()` de `next/server`, luego responde 200 de inmediato. `handleInbound` se importa de `src/lib/bot/handle.ts`; en esta tarea ese archivo exporta una versión que solo guarda el mensaje.

- [ ] **Step 1: Pruebas que fallan**: `parseInbound(textFixture)` devuelve un mensaje con `kind: 'text'` y el `waId` del remitente; `parseInbound(statusFixture)` devuelve `[]`; `parseInbound(audioFixture)[0].kind` es `'audio'`; `verifyMetaSignature` acepta la firma correcta y rechaza una alterada y `null`; `sendText` hace `POST https://graph.facebook.com/${version}/${phoneNumberId}/messages` con `{ messaging_product: 'whatsapp', to, type: 'text', text: { body } }`.
- [ ] **Step 2: Pruebas de la ruta**: `GET ?hub.mode=subscribe&hub.verify_token=<ok>&hub.challenge=42` responde `42`; con token incorrecto responde 403; `POST` con firma inválida responde 401; el mismo `waMessageId` enviado dos veces llama a `handleInbound` una sola vez.
- [ ] **Step 3:** `npm test src/lib/whatsapp src/app/api/whatsapp`. Expected: FAIL.
- [ ] **Step 4:** Implementar. La deduplicación usa la restricción única de `messages.wa_message_id`. El restaurante se resuelve por `restaurants.wa_phone_number_id`; si no existe, se ignora el mensaje. El cliente se crea o actualiza (`customers`) con `phone10 = toPhone10(waId)`.
- [ ] **Step 5:** `npm test src/lib/whatsapp src/app/api/whatsapp`. Expected: PASS. Commit `feat: WhatsApp Cloud API client and inbound webhook`.

### Task 6: Servicio de pedidos y cobros

**Files:**
- Create: `src/lib/orders/service.ts`, `src/lib/orders/service.test.ts`

**Interfaces:**
- Consumes: `createPush`, `createQr`, `getTransaction`, `PeyError`, `buildConcept`, `buildNumRef`, `formatMXN`, `sendText`, `sendImage`, `adminDb`, `env.DEMO_CHARGE_CENTS`.
- Produces:
  - `setDraft(p: { restaurantId: string; customerId: string; items: { dishId: string; qty: number; notes?: string }[]; service?: 'mesa' | 'llevar'; tableLabel?: string }): Promise<DraftResult>`
  - `type DraftResult = { ok: true; orderId: string; lines: { name: string; qty: number; subtotalCents: number }[]; totalCents: number; missing: ('service' | 'table')[] } | { ok: false; errors: { dishId: string; reason: 'not_on_menu' | 'sold_out' | 'bad_qty' }[] }`
  - `confirmAndCharge(p: { restaurantId: string; customerId: string }): Promise<{ status: 'charged'; orderNumber: number; chargedCents: number } | { status: 'already_pending'; orderNumber: number } | { status: 'no_draft' } | { status: 'incomplete'; missing: string[] } | { status: 'no_mexican_phone' } | { status: 'pey_error'; type: string }>`
  - `requestQr(p: { restaurantId: string; customerId: string }): Promise<{ status: 'sent'; orderNumber: number } | { status: 'no_order' } | { status: 'pey_error'; type: string }>` (sube el PNG a Storage `menus/qr/<chargeId>.png` y lo manda con `sendImage`)
  - `markPaid(chargeId: string): Promise<void>` (cobro y pedido a `paid`, `paid_at = now()`, manda al cliente `"✅ Pago recibido por ${formatMXN(total)}. Tu pedido #${n} ya está en preparación."`; no hace nada si el pedido ya está `paid`)
  - `reconcileExpired(restaurantId: string): Promise<number>` (para cada cobro `pending` con `expires_at < now()`: `getTransaction`; si `PAID` llama a `markPaid`, si no marca cobro y pedido `expired`; devuelve cuántos vencieron)
- Reglas: un cliente tiene como máximo un pedido `draft` y uno `awaiting_payment` por restaurante. `setDraft` reemplaza las líneas del borrador. `missing` incluye `'service'` si falta, y `'table'` si `service === 'mesa'` y no hay `tableLabel`. El monto cobrado es `env.DEMO_CHARGE_CENTS ?? totalCents`; `charges.amount_cents` guarda el monto cobrado. `expires_at = now() + 360 s`. Metadata enviada a pey: `{ orderId, restaurantId }`.

- [ ] **Step 1: Pruebas que fallan** (pey y WhatsApp simulados):

```ts
// menú publicado: chilaquiles 8500, torta 6000, agua 2500 (agotada)
const r = await setDraft({ ...ids, items: [{ dishId: chilaquiles, qty: 3 }, { dishId: torta, qty: 2 }], service: 'mesa', tableLabel: '4' });
expect(r).toMatchObject({ ok: true, totalCents: 37500, missing: [] });

expect(await setDraft({ ...ids, items: [{ dishId: agua, qty: 1 }] })).toMatchObject({ ok: false, errors: [{ reason: 'sold_out' }] });
expect(await setDraft({ ...ids, items: [{ dishId: torta, qty: 0 }] })).toMatchObject({ ok: false, errors: [{ reason: 'bad_qty' }] });
expect(await setDraft({ ...ids, items: [{ dishId: torta, qty: 51 }] })).toMatchObject({ ok: false, errors: [{ reason: 'bad_qty' }] });
expect(await setDraft({ ...ids, items: [{ dishId: randomUuid, qty: 1 }] })).toMatchObject({ ok: false, errors: [{ reason: 'not_on_menu' }] });
expect((await setDraft({ ...ids, items: [{ dishId: torta, qty: 1 }], service: 'mesa' }) as any).missing).toEqual(['table']);

// confirmar
expect(await confirmAndCharge(ids)).toMatchObject({ status: 'charged', chargedCents: 37500 });
expect(createPush).toHaveBeenCalledWith(expect.objectContaining({ amountCents: 37500, phone10: '5512345678' }));
expect(await confirmAndCharge(ids)).toMatchObject({ status: 'already_pending' });
expect(createPush).toHaveBeenCalledTimes(1);

// modo demo
// con DEMO_CHARGE_CENTS = 1: chargedCents === 1 y el concepto empieza con 'DEMO'

// cliente con phone10 null
expect(await confirmAndCharge(foreignIds)).toEqual({ status: 'no_mexican_phone' });
expect(createPush).toHaveBeenCalledTimes(1);

// pey responde 400
expect(await confirmAndCharge(otherIds)).toEqual({ status: 'pey_error', type: 'INVALID_PARAMETER' }); // el pedido vuelve a 'draft'

// markPaid dos veces manda una sola confirmación
// reconcileExpired: cobro vencido con getTransaction PENDING deja pedido 'expired'; con PAID lo deja 'paid'
```

- [ ] **Step 2:** `npm test src/lib/orders`. Expected: FAIL.
- [ ] **Step 3:** Implementar. Si no hay base de pruebas disponible, las pruebas usan un repositorio en memoria detrás de una interfaz `OrdersRepo` que el servicio recibe por parámetro con valor por defecto el de Supabase.
- [ ] **Step 4:** Conectar `markPaid` como dependencia de `handlePeyEvent` en `src/app/api/pey/route.ts`.
- [ ] **Step 5:** `npm test src/lib/orders src/app/api/pey`. Expected: PASS. Commit `feat: order drafts, CoDi charges, QR fallback and expiry reconciliation`.

### Task 7: Agente del bot

**Files:**
- Create: `src/lib/bot/agent.ts`, `src/lib/bot/prompt.ts`, `src/lib/bot/agent.test.ts`
- Modify: `src/lib/bot/handle.ts`, `src/lib/bot/handle.test.ts`

**Interfaces:**
- Consumes: `setDraft`, `confirmAndCharge`, `requestQr`, `reconcileExpired`, `currentMenu` (de la Tarea 8; en esta tarea se consulta directo `menus` y `dishes` con una función local `loadPublishedMenu(restaurantId)` que la Tarea 8 reemplaza), `sendText`, `sendImage`, `formatMXN`.
- Produces:
  - `runAgent(ctx: { restaurant: { id: string; name: string }; customerId: string; menu: MenuForBot; history: { role: 'user' | 'assistant'; text: string }[]; demo: boolean }, llm?: LlmClient): Promise<{ reply: string }>`
  - `type MenuForBot = { menuId: string; imageUrl: string | null; dishes: { id: string; name: string; description: string; priceCents: number; available: boolean }[] }`
  - Herramientas que ve el modelo: `set_order` (`items[{dish_id, qty, notes?}]`, `service?`, `table?`), `confirm_and_charge` (sin argumentos), `send_qr` (sin argumentos). Cada resultado de herramienta es el JSON que devuelve el servicio.
  - `handleInbound(msg: InboundMessage): Promise<void>`
- Reglas de `handleInbound`, en orden:
  1. Guarda el mensaje entrante (ya lo hace la Tarea 5) y llama a `reconcileExpired`.
  2. Si `msg.kind !== 'text'`: responde `"Por ahora solo puedo leer mensajes de texto. Escríbeme tu pedido y con gusto lo tomo."` y termina.
  3. Si no hay menú publicado del día: responde `"Hola, el menú de hoy todavía no está listo. Escríbenos en un ratito."` y termina, sin llamar al modelo.
  4. Si el cliente no tiene mensajes entrantes en las últimas 6 horas (aparte de este) y el menú tiene `imageUrl`: manda la imagen con el texto `"Este es el menú de hoy en ${restaurant.name}"`.
  5. Llama a `runAgent` con los últimos 20 mensajes y manda `reply` con `sendText`. Guarda cada mensaje saliente en `messages`.
  6. Si `runAgent` lanza: responde `"Tuve un problema para tomar tu pedido. ¿Me lo repites, por favor?"` y registra el error.
- Reglas del prompt (`prompt.ts`): español de México, cálido y breve; solo ofrece platillos de la lista con sus ids; nunca dice un total que no venga de `set_order`; antes de cobrar repite pedido, mesa o para llevar y total, y espera un sí explícito; llama a `confirm_and_charge` solo tras ese sí; con `already_pending` dice que ya hay un cobro esperando en su app del banco; con `no_mexican_phone` o si el cliente dice que no le llegó la notificación ofrece `send_qr`; en modo demo avisa que el cobro real será de un centavo. Máximo 5 vueltas de herramientas por mensaje.

- [ ] **Step 1: Pruebas que fallan de `runAgent`** con un `LlmClient` guionizado: (a) el modelo pide `set_order` y luego responde texto: se llama a `setDraft` con los ids dados y el `reply` es el texto final; (b) el modelo pide herramientas 6 veces seguidas: se corta en 5 y devuelve un `reply` no vacío; (c) el modelo pide una herramienta desconocida: recibe `{ error: 'unknown_tool' }` y el bucle sigue.
- [ ] **Step 2: Pruebas que fallan de `handleInbound`**: mensaje de audio manda el texto fijo y no llama al modelo; sin menú publicado manda el texto fijo y no llama al modelo; primer mensaje del día manda imagen y después la respuesta; segundo mensaje a los 5 minutos no manda imagen; si `runAgent` lanza se manda el texto de disculpa.
- [ ] **Step 3:** `npm test src/lib/bot`. Expected: FAIL.
- [ ] **Step 4:** Cargar la skill `claude-api` e implementar `LlmClient` real sobre `@anthropic-ai/sdk` con uso de herramientas, más `runAgent` y `handleInbound`.
- [ ] **Step 5:** `npm test src/lib/bot`. Expected: PASS.
- [ ] **Step 6: Prueba manual de punta a punta** (requiere llaves reales en Vercel y un menú sembrado a mano): escribir al número, pedir, confirmar, autorizar el cobro. Expected: llega la confirmación de pago y `orders.status = 'paid'`.
- [ ] **Step 7:** Commit `feat: conversational ordering agent wired to WhatsApp and CoDi charges`.

### Task 8: Menú del día

**Files:**
- Create: `src/lib/menu/extract.ts`, `src/lib/menu/service.ts`, pruebas junto a cada uno, `src/app/api/menu-image/[menuId]/route.tsx`
- Modify: `src/lib/bot/handle.ts` (usar `currentMenu`)

**Interfaces:**
- Consumes: `adminDb`, `businessDay`, `formatMXN`, cliente de Claude.
- Produces:
  - `extractMenu(image: { base64: string; mediaType: 'image/jpeg' | 'image/png' | 'image/webp' }, llm?: LlmClient): Promise<ExtractedDish[]>`
  - `type ExtractedDish = { name: string; description: string; emoji: string; category: string; priceCents: number }`
  - `createDraftMenu(restaurantId: string, photoPath: string, dishes: ExtractedDish[]): Promise<{ menuId: string }>`
  - `updateDish(dishId: string, patch: Partial<{ name: string; description: string; priceCents: number; available: boolean; category: string }>): Promise<void>`, `addDish(menuId, dish)`, `removeDish(dishId)`
  - `publishMenu(menuId: string): Promise<{ imageUrl: string }>` (archiva otros menús publicados del restaurante, pide el PNG a `${APP_URL}/api/menu-image/${menuId}`, lo sube a `menus/<menuId>.png` y guarda `image_url`)
  - `currentMenu(restaurantId: string): Promise<MenuForBot | null>` (menú `published` con `business_day = businessDay()`)
- La extracción fuerza salida estructurada con una herramienta `save_menu`. Descarta platillos sin precio o con precio menor o igual a 0. `description` máximo 80 caracteres; si la foto no trae descripción, el modelo escribe una corta y apetitosa. Lanza `Error('No pude leer platillos en la foto')` si quedan 0.
- La imagen usa `ImageResponse` de `next/og`, 1080 por 1350, con nombre del restaurante, fecha en español, platillos agrupados por categoría con emoji, nombre y precio. Los agotados no aparecen. La ruta no requiere sesión y solo sirve menús `published` o `draft` existentes.

- [ ] **Step 1: Pruebas que fallan**: `extractMenu` con un `LlmClient` que devuelve `[{ name: 'Chilaquiles', priceCents: 8500, ... }, { name: 'Sin precio', priceCents: 0, ... }]` devuelve solo el primero; con lista vacía lanza el error; `publishMenu` deja un solo menú `published` por restaurante; `currentMenu` devuelve `null` si el menú publicado es de ayer; `updateDish(id, { priceCents: -5 })` lanza.
- [ ] **Step 2:** `npm test src/lib/menu`. Expected: FAIL.
- [ ] **Step 3:** Implementar servicio, extracción y ruta de imagen.
- [ ] **Step 4:** `npm test src/lib/menu`. Expected: PASS. Abrir `/api/menu-image/<id>` en el navegador. Expected: PNG legible con todos los precios correctos.
- [ ] **Step 5:** Commit `feat: daily menu extraction from photo, publishing and menu image`.

### Task 9: Panel: acceso y menú

**Files:**
- Create: `src/app/login/page.tsx`, `src/app/(panel)/layout.tsx`, `src/app/(panel)/menu/page.tsx`, `src/app/(panel)/menu/actions.ts`, `src/lib/auth.ts`, `src/proxy.ts` o `src/middleware.ts` según la versión de Next instalada

**Interfaces:**
- Consumes: `serverDb`, `browserDb`, servicio de menú.
- Produces: `requireRestaurant(): Promise<{ userId: string; restaurant: { id: string; name: string } }>` (redirige a `/login` sin sesión; lanza si el usuario no tiene `memberships`). Acciones de servidor: `uploadMenuPhoto(formData)`, `saveDish(...)`, `toggleAvailable(dishId)`, `publish(menuId)`. Cada acción llama primero a `requireRestaurant` y verifica que el recurso sea de ese restaurante.
- Navegación del panel: Pedidos, Menú, Conversaciones, Ventas, Clientes. Diseño para celular primero: el dueño lo usa desde su teléfono.

- [ ] **Step 1:** Prueba que falla: `toggleAvailable` sobre un platillo de otro restaurante lanza `Error('No autorizado')`.
- [ ] **Step 2:** Implementar acceso con correo y contraseña de Supabase Auth, layout y página de menú: botón grande "Subir foto del menú" (acepta cámara), lista editable de platillos con precio, interruptor de agotado, botón "Publicar" y vista previa de la imagen.
- [ ] **Step 3:** Sembrar el usuario de prueba `jurado@pallevar.demo` con membresía en el restaurante de demostración (contraseña en variable, no en el repositorio).
- [ ] **Step 4:** `npm test && npm run typecheck`. Expected: PASS. A mano: subir una foto real de pizarrón, corregir un precio, publicar. Expected: imagen generada en menos de un minuto.
- [ ] **Step 5:** Commit `feat: owner login and daily menu management`.

### Task 10: Panel: pedidos en vivo y conversaciones

**Files:**
- Create: `src/app/(panel)/pedidos/page.tsx`, `src/app/(panel)/pedidos/live.tsx`, `src/app/(panel)/pedidos/actions.ts`, `src/app/(panel)/conversaciones/page.tsx`, `src/app/(panel)/conversaciones/[customerId]/page.tsx`, `public/sounds/paid.mp3`

**Interfaces:**
- Consumes: `requireRestaurant`, `browserDb`, `reconcileExpired`, `formatMXN`.
- Produces: acción `markDelivered(orderId)`. Etiquetas de estado: `awaiting_payment` "Esperando pago", `paid` "Pagado", `delivered` "Entregado", `expired` "Sin pagar". Los borradores no se muestran.

- [ ] **Step 1:** Prueba que falla: `markDelivered` sobre un pedido `awaiting_payment` lanza `Error('El pedido no está pagado')`; sobre uno de otro restaurante lanza `Error('No autorizado')`.
- [ ] **Step 2:** Implementar la lista del día (más reciente arriba) con número, cliente, mesa o para llevar, platillos, total y estado; suscripción Realtime a `orders` filtrada por `restaurant_id`; al pasar un pedido a `paid` suena `paid.mp3` (tras un primer toque del usuario, que habilita el audio) y la tarjeta se resalta; la página llama a `reconcileExpired` cada 30 segundos mediante una acción de servidor.
- [ ] **Step 3:** Implementar conversaciones: lista de clientes con último mensaje y hora, y vista de chat en solo lectura con burbujas de entrada y salida, actualizada por Realtime sobre `messages`.
- [ ] **Step 4:** `npm test && npm run typecheck`. Expected: PASS. A mano: hacer un pedido por WhatsApp con el panel abierto. Expected: aparece "Esperando pago" y cambia a "Pagado" con sonido, sin recargar.
- [ ] **Step 5:** Commit `feat: live orders board and conversation inbox`.

### Task 11: Panel: ventas y clientes

**Files:**
- Create: `src/lib/sales/queries.ts`, `src/lib/sales/queries.test.ts`, `src/app/(panel)/ventas/page.tsx`, `src/app/(panel)/clientes/page.tsx`, `src/app/(panel)/clientes/[customerId]/page.tsx`

**Interfaces:**
- Produces: `salesSummary(restaurantId: string, range: { from: string; to: string }): Promise<{ totalCents: number; orders: number; averageCents: number; byDay: { day: string; totalCents: number }[]; topDishes: { name: string; qty: number; totalCents: number }[] }>`. Solo cuentan pedidos `paid` y `delivered`. El día se calcula sobre `paid_at` en `America/Mexico_City`. `topDishes` trae máximo 5, ordenados por `qty`.

- [ ] **Step 1:** Prueba que falla con datos sembrados: dos pedidos pagados hoy (37500 y 6000) y uno vencido dan `totalCents: 43500`, `orders: 2`, `averageCents: 21750`; un pedido pagado a las 23:30 hora de CDMX cuenta en ese día y no en el siguiente; `topDishes[0]` es el de mayor cantidad.
- [ ] **Step 2:** Implementar consultas y páginas: Ventas con selector "Hoy" y "Últimos 7 días", tres cifras grandes, barras por día y los platillos más vendidos; Clientes con nombre, teléfono, número de pedidos y total gastado, y detalle con historial.
- [ ] **Step 3:** `npm test src/lib/sales`. Expected: PASS. Commit `feat: sales summary and customer history`.

### Task 12: Entrega

**Files:**
- Create: `README.md`, `docs/entrega/descripcion.md` (máximo 500 palabras, con el uso explícito del API de pey), `docs/entrega/instrucciones-de-prueba.md` (máximo 1000 palabras), `docs/entrega/componentes.md` (declaración de componentes previos y de terceros), `src/app/page.tsx` (página pública con qué es, número de WhatsApp del bot, enlace al panel y credenciales de prueba), `src/app/privacidad/page.tsx`

- [ ] **Step 1:** Escribir los tres documentos de entrega. Las instrucciones cubren: escribir al número, pedir, pagar un centavo en modo demo con cualquier banco con CoDi, entrar al panel con el usuario de prueba.
- [ ] **Step 2:** Página pública y aviso de privacidad breve (qué datos se guardan: número, nombre de WhatsApp, mensajes y pedidos; pey no es parte de la relación comercial).
- [ ] **Step 3:** Revisión de seguridad: `git grep -nE "sk-ant|whsec_|EAAG|service_role"` no devuelve nada; ninguna variable secreta con prefijo `NEXT_PUBLIC_`; ejecutar los asesores de seguridad de Supabase y corregir lo que marquen.
- [ ] **Step 4:** `npm test && npm run typecheck && npm run build`. Expected: PASS.
- [ ] **Step 5:** Verificación final en producción desde una ventana privada: la página pública carga, el panel pide acceso, un pedido completo termina pagado. Commit `docs: submission materials and public landing`.

---

## Orden y dependencias

1 → 2 → 3 → 4 y 5 (independientes entre sí) → 6 → 7 → 8 → 9 → 10 → 11 → 12.

Corte por día: viernes Tareas 1 a 6 (termina con `scripts/smoke-charge.ts` cobrando un centavo real). Sábado Tareas 7 a 10. Domingo Tareas 11 y 12, pruebas con varios bancos y video.

## Lo que hace Santiago

- Crear el repositorio privado `pa-llevar` y avisar.
- Capturar las llaves en las variables de entorno de Vercel (nunca en el chat).
- Configurar en la consola de Meta la URL `${APP_URL}/api/whatsapp` con el token de verificación, y en el portal de pey la URL `${APP_URL}/api/pey`.
- Autorizar en su banco los cobros de prueba y grabar el video.
