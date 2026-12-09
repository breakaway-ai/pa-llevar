<p align="center">
  <img src="docs/readme/papel.gif" alt="Guirnalda de papel picado." width="100%">
</p>

# Pa' llevar

<p align="center">
  <img src="docs/readme/cazuela.svg" alt="Cazuela de barro con vapor." width="96">
</p>

Un bot de WhatsApp con inteligencia artificial que toma los pedidos de una fonda y los cobra con CoDi, más un panel web para la cocina. Hecho para el Hackatón México 2026.

- La dueña sube una foto del menú del día y la IA extrae platillos y precios.
- El cliente pide por WhatsApp en lenguaje natural.
- Al confirmar, recibe un cobro CoDi en la app de su banco (notificación push, con QR de respaldo) a través del API de pey.
- El pedido aparece como pagado en el panel en tiempo real.

La entrada al panel es correo y contraseña. Cada fonda puede conectar su propio WhatsApp. La contraseña de la demo no se guarda en este repositorio.

<p align="center">
  <img src="docs/readme/personajes.png" alt="La cocinera de la fonda y un cliente con su celular." width="720">
</p>

## Qué hace

Pa' llevar convierte el WhatsApp de una fonda en un mesero que toma pedidos y cobra con CoDi, sin comisión. Está pensado para fonditas: la dueña no necesita saber de tecnología, y el cliente pide por el mismo WhatsApp de siempre.

1. **Menú del día.** La dueña sube una foto del pizarrón o de la hoja del día. La IA saca platillos y precios, ella los revisa y publica. También se arma una imagen del menú para compartir. Si un platillo se acaba, lo marca como agotado y el bot deja de ofrecerlo.
2. **Pedido por WhatsApp.** El cliente escribe como siempre, por ejemplo "quiero 3 chilaquiles y 2 tortas". El bot arma el pedido, confirma el total y lo toma para llevar.
3. **Cobro con CoDi.** Al confirmar, el cliente recibe el cobro en la app de su banco. Si la notificación no llega o el cobro vence, el bot manda un QR. El pedido solo pasa a pagado cuando Pey avisa el pago y el monto coincide.
4. **Panel de la cocina.** El pedido aparece como pagado en tiempo real, con quién pidió. Desde el panel también se ven las conversaciones, los clientes que regresan y las ventas. Si la dueña contesta un chat desde WhatsApp Business, el bot se pausa en ese chat y ella retoma la conversación.

En la demo del hackatón cada pedido se cobra a un centavo.

<p align="center">
  <img src="docs/readme/menu-fonda.jpg" alt="Pizarrón del menú del día de una fonda." width="420">
</p>

<p align="center">
  <img src="docs/readme/serape.png" alt="" width="100%">
</p>

<p align="center">
  <img src="docs/readme/talavera.png" alt="Cenefa de talavera." width="100%">
</p>

## Entrega del Hackatón México 2026

Todo lo de la entrega está enlazado desde aquí. El número de WhatsApp del bot, el usuario y la contraseña de prueba no están en este repositorio: se entregan al enviar el proyecto, solo para el jurado.

| Qué | Dónde |
| --- | --- |
| Demo pública | https://pa-llevar-five.vercel.app |
| Panel de la fonda | https://pa-llevar-five.vercel.app/login |
| Video de demostración | [Pa llevar.mp4 en Google Drive](https://drive.google.com/file/d/1R4GKVz1qAjJYQvGp2rJ4kTpvSGBIgNnO/view?usp=sharing) |
| Descripción del proyecto | [docs/entrega/descripcion.md](docs/entrega/descripcion.md) |
| Instrucciones para probarlo | [docs/entrega/instrucciones-de-prueba.md](docs/entrega/instrucciones-de-prueba.md) |
| Componentes previos y de terceros | [docs/entrega/componentes.md](docs/entrega/componentes.md) |
| Integrantes | [docs/entrega/integrantes.md](docs/entrega/integrantes.md) |
| Índice de la entrega | [docs/entrega/README.md](docs/entrega/README.md) |

<p align="center">
  <img src="docs/readme/cocinera.png" alt="La cocinera de la fonda." width="220">
</p>

### Documentación del proyecto

| Qué | Dónde |
| --- | --- |
| Diseño visual | [DESIGN.md](DESIGN.md) |
| Probar el cobro sin pey | [docs/pruebas-modo-mock.md](docs/pruebas-modo-mock.md) |
| Referencia del API de pey | [docs/pey-api.md](docs/pey-api.md) |

<p align="center">
  <img src="docs/readme/cempasuchil.png" alt="Guirnalda de cempasúchil." width="100%">
</p>

## Arquitectura

```
WhatsApp ──▶ /api/whatsapp ──▶ bot (AI Gateway + herramientas) ──▶ pedidos ──▶ pey (CoDi push / QR)
                                                                          ▲
banco del cliente ──▶ pey ──▶ /api/pey (webhook firmado) ─────────────────┘──▶ WhatsApp + panel
```

El bot y la lectura del menú usan el AI SDK con Vercel AI Gateway. El modelo por defecto es `anthropic/claude-sonnet-5.5`.

| Carpeta | Qué hay |
| --- | --- |
| `src/lib/pey` | Cliente del API de pey y manejo de webhooks (firma, duplicados, monto). |
| `src/lib/whatsapp` | Cliente de WhatsApp Cloud API, alta por fonda y webhook de entrada. |
| `src/lib/orders` | Pedidos y cobros: borrador, confirmación, cobro, pago, vencimiento. |
| `src/lib/bot` | Agente conversacional: prompt, herramientas y manejo de mensajes. |
| `src/lib/menu` | Lectura del menú por foto, edición, publicación e imagen del menú. |
| `src/lib/sales`, `src/lib/panel` | Consultas del panel: ventas, clientes, pedidos y conversaciones. |
| `src/app/(panel)` | Panel de la fonda: pedidos, menú, chats, ventas, clientes y WhatsApp. |
| `supabase/migrations` | Esquema de Postgres con seguridad por fila. |

La lógica vive en servicios puros con repositorios inyectados: en producción usan Supabase y en las pruebas, memoria. El dinero se maneja en centavos enteros.

<p align="center">
  <img src="docs/readme/cliente.png" alt="Un cliente pidiendo desde su celular." width="200">
</p>

## Desarrollo

```bash
npm install
cp .env.example .env.local   # llena las variables
npm run dev
npm test
npm run typecheck
```

Requiere Node.js 26 o superior.

<p align="center">
  <img src="docs/readme/grecas.png" alt="Greca decorativa." width="100%">
</p>

## Configuración

1. **Supabase**: aplica `supabase/migrations` (incluida `0006_tables_and_pages.sql` y `0007_tabs_tone_and_lock.sql`) y crea un usuario en Authentication. Si no tiene fila en `memberships`, `/onboarding` crea la fonda.
2. **Correo de confirmación**: en Authentication → URL Configuration, Site URL es la URL pública (`https://TU_DOMINIO`, sin barra final) y Redirect URLs incluye `https://TU_DOMINIO/auth/callback` más `http://localhost:3000/auth/callback` para desarrollo. En Vercel, `APP_URL` es esa misma URL. Si `APP_URL` o `NEXT_PUBLIC_SITE_URL` quedan en localhost, el deploy ignora ese valor y usa `https://$VERCEL_PROJECT_PRODUCTION_URL`.
3. **Variables de entorno**: las de `.env.example`. `DEMO_CHARGE_CENTS=1` hace que todo pedido se cobre a un centavo. En un deploy público, `PEY_MODE` se queda en `live`.
4. **WhatsApp**: en el panel, cada fonda conecta su número. El número de demostración puede seguir saliendo con `WHATSAPP_TOKEN` si la fonda no tiene token propio.
5. **pey**: registra el webhook `https://TU_DOMINIO/api/pey` para `codi.pn.payment_received` y `codi.qr.payment_received`, y guarda su secreto en `PEY_WEBHOOK_SECRET`.

Probar el cobro sin llamar a pey: [docs/pruebas-modo-mock.md](docs/pruebas-modo-mock.md).

Prueba rápida de un cobro real de un centavo:

```bash
npx tsx --env-file=.env.local scripts/smoke-charge.ts 5512345678
```

<p align="center">
  <img src="docs/readme/chiles.png" alt="Fila de chiles." width="100%">
</p>

## Seguridad

- Los webhooks de pey y de Meta se verifican por firma antes de procesarse.
- Un pedido solo se marca pagado si el webhook corresponde a un cobro propio y el monto coincide.
- Todas las escrituras pasan por el servidor con la llave de servicio; el navegador solo puede leer las filas de su restaurante (RLS).
- El token de WhatsApp de cada fonda va cifrado en `whatsapp_credentials`. Ningún secreto vive en el repositorio ni en variables `NEXT_PUBLIC_`.

<p align="center">
  <img src="docs/readme/ollas.png" alt="Ollas de barro." width="100%">
</p>

<p align="center">
  <img src="docs/readme/elotes.png" alt="Elotes." width="100%">
</p>

<p align="center">
  <img src="docs/readme/jarritos.png" alt="Jarritos de agua fresca." width="100%">
</p>

<p align="center">
  <img src="docs/readme/papel-abajo.png" alt="Guirnalda de papel picado." width="100%">
</p>
