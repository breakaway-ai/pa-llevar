# Pa' llevar

Un bot de WhatsApp con inteligencia artificial que toma los pedidos de una fonda y los cobra con CoDi, más un panel web para la cocina. Construido para el Hackatón México 2026.

- La dueña sube una foto del menú del día y la IA extrae platillos y precios.
- El cliente pide por WhatsApp en lenguaje natural.
- Al confirmar, recibe un cobro CoDi en la app de su banco (notificación push, con QR de respaldo) a través del API de pey.
- El pedido aparece como pagado en el panel en tiempo real.

Material de entrega: [descripción](docs/entrega/descripcion.md), [instrucciones de prueba](docs/entrega/instrucciones-de-prueba.md), [componentes](docs/entrega/componentes.md), [guion del video](docs/entrega/guion-video.md).

## Arquitectura

```
WhatsApp ──▶ /api/whatsapp ──▶ bot (Claude + herramientas) ──▶ pedidos ──▶ pey (CoDi push / QR)
                                                                  ▲
banco del cliente ──▶ pey ──▶ /api/pey (webhook firmado) ─────────┘──▶ WhatsApp + panel (Realtime)
```

| Carpeta | Qué hay |
| --- | --- |
| `src/lib/pey` | Cliente del API de pey y manejo de webhooks (firma, duplicados, monto). |
| `src/lib/whatsapp` | Cliente de WhatsApp Cloud API y webhook de entrada. |
| `src/lib/orders` | Pedidos y cobros: borrador, confirmación, cobro, pago, vencimiento. |
| `src/lib/bot` | Agente conversacional: prompt, herramientas y manejo de mensajes. |
| `src/lib/menu` | Lectura del menú por foto, edición, publicación e imagen del menú. |
| `src/lib/sales`, `src/lib/panel` | Consultas del panel: ventas, clientes, pedidos y conversaciones. |
| `src/app/(panel)` | Panel de la fonda: pedidos, menú, chats, ventas y clientes. |
| `supabase/migrations` | Esquema de Postgres con seguridad por fila. |

La lógica vive en servicios puros con repositorios inyectados: en producción usan Supabase y en las pruebas, memoria. El dinero se maneja en centavos enteros.

## Desarrollo

```bash
npm install
cp .env.example .env.local   # llena las variables
npm run dev
npm test
npm run typecheck
```

Requiere Node.js 22 o superior.

Lo que se agregó después del MVP (cobro simulado, WhatsApp de cada fonda, pausa del bot y onboarding) está en [docs/para-santiago.md](docs/para-santiago.md). El login con Google se descartó: se entra con correo y contraseña.

## Configuración

1. **Supabase**: aplica `supabase/migrations` y crea un usuario en Authentication. Liga el usuario a su restaurante con una fila en `memberships`.
2. **Variables de entorno**: las de `.env.example`. `DEMO_CHARGE_CENTS=1` hace que todo pedido se cobre a un centavo.
3. **WhatsApp**: en la consola de Meta, apunta el webhook a `https://TU_DOMINIO/api/whatsapp` con el token de `WHATSAPP_VERIFY_TOKEN` y suscríbete a `messages`. Guarda el Phone Number ID en `restaurants.wa_phone_number_id`.
4. **pey**: registra el webhook `https://TU_DOMINIO/api/pey` para `codi.pn.payment_received` y `codi.qr.payment_received`, y guarda su secreto en `PEY_WEBHOOK_SECRET`.

Prueba rápida de un cobro real de un centavo:

```bash
npx tsx --env-file=.env.local scripts/smoke-charge.ts 5512345678
```

## Seguridad

- Los webhooks de pey y de Meta se verifican por firma antes de procesarse.
- Un pedido solo se marca pagado si el webhook corresponde a un cobro propio y el monto coincide.
- Todas las escrituras pasan por el servidor con la llave de servicio; el navegador solo puede leer las filas de su restaurante (RLS).
- Ningún secreto vive en el repositorio ni en variables `NEXT_PUBLIC_`.
