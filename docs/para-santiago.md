# Para Santiago y su agente

Este documento describe lo que se agregó encima del MVP que ya está en `main`. No reemplaza el flujo de un solo número ni el cobro real con pey: los dos siguen funcionando.

## Qué se hizo

1. **Pago simulado.** `PEY_MODE=mock` crea cobros CoDi falsos (push y QR) sin llamar a `api.pey.mx`. `POST /api/dev/pey/confirm` arma un webhook firmado con `PEY_WEBHOOK_SECRET` y lo pasa por el mismo handler que usa pey (`verify` → idempotencia → `markPaid`). En el tablero de pedidos, cada pedido en «Esperando pago» tiene el botón **Simular pago CoDi**.
2. **WhatsApp por restaurante.** Cada fonda conecta su propio número con Meta Embedded Signup **v4** y coexistencia (`featureType: whatsapp_business_app_onboarding`, `sessionInfoVersion: 3`). No se manda `extras.version`: v2 y v3 están deprecados y la versión la define la configuración del Embedded Signup Builder (`META_EMBEDDED_SIGNUP_CONFIG_ID`). El token se guarda cifrado en `whatsapp_credentials`. El número, el WABA y el teléfono visible quedan en `restaurants`. El webhook se registra **por WABA** con `override_callback_uri`. No se llama `POST /{app-id}/subscriptions` ni `POST /{phone-number-id}/register` (en coexistencia el número se queda en la app de WhatsApp Business).
3. **Pausa del bot.** Un `smb_message_echoes` (el dueño contestó desde la app) guarda el mensaje como suyo y pausa ese chat `BOT_PAUSE_MINUTES` (30 por defecto). En el hilo hay un botón **Pausar bot** / **Reanudar bot** que pausa hasta que se reanude, aunque no haya llegado un eco.
4. **Variables por funcionalidad.** `src/lib/env.ts` solo exige Supabase para arrancar. Claude, pey y WhatsApp se validan cuando se usan. Sin credencial de Claude el panel abre; falla al leer una foto del menú o al contestar un chat.
5. **Claude por Vercel AI Gateway.** El bot y el lector del menú siguen en `@anthropic-ai/sdk`, con `baseURL` `https://ai-gateway.vercel.sh`. La foto (jpeg, png o webp) y la salida estructurada (`zodOutputFormat` → `output_config.format`) van por ese mismo cliente.
6. **Onboarding, sin Google.** El login con Google se descartó: no hay botón ni hay que crear un cliente de OAuth. Se entra con correo y contraseña. Si el usuario no tiene fila en `memberships`, `/onboarding` crea el restaurante y la membresía. La demo del jurado sigue entrando con el usuario de prueba. `/auth/callback` puede quedar en el repo, pero no forma parte de la interfaz.

## Arquitectura

```
WhatsApp del cliente ──▶ /api/whatsapp ──▶ bot (si el chat no está en pausa)
WhatsApp Business app ──▶ smb_message_echoes ──▶ pausa de ese customer
Embedded Signup (popup) ──▶ server action ──▶ token cifrado + POST /{waba}/subscribed_apps
                                              override_callback_uri = {APP_URL}/api/whatsapp

PEY_MODE=live   pedidos ──▶ api.pey.mx ──▶ /api/pey
PEY_MODE=mock   pedidos ──▶ ids mock_* ──▶ /api/dev/pey/confirm (firma) ──▶ el mismo /api/pey
```

| Pieza | Dónde |
| --- | --- |
| Validación de env | `src/lib/env.ts` |
| Bot con AI SDK y AI Gateway | `src/lib/bot/agent.ts`, `src/lib/bot/prompt.ts` |
| Cliente de Claude para el menú (gateway u API directa) | `src/lib/claude.ts`, `src/lib/menu/reader.ts` |
| Cobro falso y firma | `src/lib/pey/client.ts`, `src/lib/pey/sign.ts`, `src/lib/pey/mock.ts` |
| Confirmar un cobro a mano | `src/app/api/dev/pey/confirm/route.ts` y el botón en Pedidos |
| Embedded Signup | `src/lib/whatsapp/connect.ts`, `src/app/(panel)/whatsapp/` |
| Token cifrado | `src/lib/crypto/secret.ts`, tabla `whatsapp_credentials` |
| Envío con el token de la fonda | `src/lib/whatsapp/send.ts` (si no hay token propio, usa `WHATSAPP_TOKEN`) |
| Ecos y pausa | `parseOwnerEchoes` en `src/lib/whatsapp/inbound.ts`, `saveOwnerEcho` en `src/lib/whatsapp/repo.ts` |
| Login por correo | `src/app/login/login-form.tsx` |
| Primera fonda | `src/app/onboarding/` |
| Migración | `supabase/migrations/0002_whatsapp_pause.sql` |

El número viejo de una sola fonda sigue: si `restaurants.wa_phone_number_id` está puesto y no hay fila en `whatsapp_credentials`, los mensajes salen con `WHATSAPP_TOKEN`.

`whatsapp_credentials` tiene RLS encendido y **ninguna** política, y `anon` / `authenticated` no tienen permisos. Solo la service role lee el ciphertext. El panel nunca manda el token al navegador.

## Cómo probar en modo mock

1. En `.env.local`: `PEY_MODE=mock` y un `PEY_WEBHOOK_SECRET` (puede ser el de prueba; no hace falta `PEY_API_KEY`).
2. Aplica la migración `0002` si vas a pausar chats o conectar WhatsApp. El cobro simulado usa las tablas que ya existen (`charges`, `orders`, `pey_events`).
3. Publica un menú, pide por WhatsApp (o inserta un pedido en `awaiting_payment` con un `charges` pendiente) y en **Pedidos** pulsa **Simular pago CoDi**. El pedido pasa a pagado y, si hay WhatsApp, el cliente recibe el aviso de pago.
4. Por curl, con el servidor corriendo:

```bash
curl -s -X POST "$APP_URL/api/dev/pey/confirm" \
  -H "content-type: application/json" \
  -H "x-pey-mock-secret: $PEY_WEBHOOK_SECRET" \
  -d '{"orderId":"UUID-DEL-PEDIDO"}'
```

También acepta `{"chargeId":"..."}`. Responde 404 si `PEY_MODE` no es `mock`, y 401 si el header no es el secreto del webhook. No lo dejes en `mock` en un deploy público: cualquiera con el secreto puede marcar cobros como pagados.

`getTransaction` en mock siempre dice `PENDING`, así que un cobro simulado solo se paga por el webhook (el botón o el curl), no por la conciliación.

## Variables nuevas

| Variable | Cuándo hace falta |
| --- | --- |
| `PEY_MODE` | `live` (default) o `mock` |
| `META_APP_ID` | Conectar el número de una fonda |
| `META_APP_SECRET` | Igual. Es el mismo secreto que `WHATSAPP_APP_SECRET`; con uno basta. Si los dos están y no coinciden, la firma falla a propósito |
| `META_EMBEDDED_SIGNUP_CONFIG_ID` | El configuration id v4 del Embedded Signup Builder |
| `TOKEN_ENCRYPTION_KEY` | Opcional. Si no está, el token se cifra con `META_APP_SECRET`. Si rotas el secreto de Meta sin esta llave, hay que reconectar los números |
| `BOT_PAUSE_MINUTES` | Opcional, default 30 |
| `APP_URL` | Al registrar el `override_callback_uri` (`https://TU_DOMINIO`, sin barra final) |
| `WHATSAPP_VERIFY_TOKEN` | El override lo manda en el GET de verificación. Tiene que ser el que revisa `/api/whatsapp` |

Supabase sigue siendo obligatorio. Claude solo al extraer el menú o contestar. `PEY_API_KEY` solo con `PEY_MODE=live`. `WHATSAPP_TOKEN` solo si esa fonda no tiene token propio.

## Claude: gateway y respaldo

El id de modelo del gateway es `proveedor/modelo`, con punto en la versión. El que usa el repo es `anthropic/claude-opus-5.5`, el equivalente de `claude-opus-5-5` en `GET https://ai-gateway.vercel.sh/v1/models` (visión y salida estructurada). No inventes otro slug: si cambias de modelo, copia el `id` de ese catálogo.

Orden de credenciales. Gana la primera que exista:

1. `AI_GATEWAY_API_KEY`. La llamada sale por el gateway.
2. OIDC de Vercel, si no hay llave. En un deployment el token llega en cada request (`x-vercel-oidc-token`) y el código lo lee con `getVercelOidcToken()` de `@vercel/oidc`. En local, `vercel env pull` deja `VERCEL_OIDC_TOKEN`. No hace falta crear esa variable en el dashboard.
3. `ANTHROPIC_API_KEY`. Respaldo directo a `api.anthropic.com`, sin gateway. El modelo es `ANTHROPIC_MODEL` (default `claude-opus-5-5`).

El modelo del gateway es `AI_GATEWAY_MODEL`. Si no está, se reutiliza `ANTHROPIC_MODEL` cuando ya trae forma `proveedor/modelo`. Si `ANTHROPIC_MODEL` es `claude-opus-5-5` o no está, el gateway usa `anthropic/claude-opus-5.5`. Otro id directo (con guiones) no se traduce: hay que poner `AI_GATEWAY_MODEL`.

En Vercel, para el camino del gateway:

| Variable | Valor |
| --- | --- |
| `AI_GATEWAY_API_KEY` | La llave del AI Gateway. Si la omites, el deployment usa OIDC. |
| `AI_GATEWAY_MODEL` | `anthropic/claude-opus-5.5`. Opcional: ese es el default. |

Respaldo, solo si no hay llave ni OIDC:

| Variable | Valor |
| --- | --- |
| `ANTHROPIC_API_KEY` | La llave de Anthropic. |
| `ANTHROPIC_MODEL` | `claude-opus-5-5`. Opcional: ese es el default del modo directo. |

## Pasos manuales que el código no puede hacer

- Aplicar `supabase/migrations/0002_whatsapp_pause.sql` en el proyecto de Supabase.
- Google OAuth no se usa. `docs/configuracion-google-oauth.md` quedó obsoleto; no configures un cliente de Google.
- [Embedded Signup](configuracion-meta-embedded-signup.md): configuración v4, dominios, y el campo `smb_message_echoes` en el webhook de la app (eso no cambia la URL del webhook).
- En Vercel, las variables de arriba. `PEY_MODE=live` en producción.

## Qué no hay que romper

- No borres el login por correo y no vuelvas a agregar «Continuar con Google». La demo del jurado entra con correo.
- No apuntes el webhook de la app de Meta a otro lado desde el código. Cada WABA lleva su override.
- No llames a `/{phone-number-id}/register` en el flujo de coexistencia.
- Las escrituras del panel siguen en el servidor con la service role. No abras políticas de escritura para el navegador.
