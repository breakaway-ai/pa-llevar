# Pa' llevar — notas para el agente

El MVP (menú por foto, bot, CoDi con pey, panel) ya está en `main`. Léelo antes de cambiarlo. Lo que se agregó después está en [docs/para-santiago.md](docs/para-santiago.md). La interfaz sigue [DESIGN.md](DESIGN.md).

## Google se descartó

No hay login con Google. No agregues «Continuar con Google» ni pidas configurar un cliente de Google. La entrada es correo y contraseña. Si el usuario no tiene membership, `/onboarding` crea la fonda. `/auth/callback` puede seguir en el repo, sin botón ni copia que lo ofrezca. `docs/configuracion-google-oauth.md` está obsoleto: no lo sigas.

## No romper

- No borres el login por correo ni el número único con `WHATSAPP_TOKEN`. Siguen siendo el camino de la demo.
- No llames `POST /{app-id}/subscriptions`. El webhook de cada fonda es `POST /{waba-id}/subscribed_apps` con `override_callback_uri`.
- No llames `POST /{phone-number-id}/register` en el alta por coexistencia.
- No pongas el token de WhatsApp en `restaurants` ni lo mandes al cliente. Vive cifrado en `whatsapp_credentials`, sin políticas de RLS.
- `src/lib/env.ts` valida por funcionalidad. Supabase es lo único obligatorio al arrancar. No vuelvas a exigir Claude, pey y WhatsApp en el mismo schema.
- El bot de WhatsApp usa el AI SDK (`ai`, `ToolLoopAgent`) con AI Gateway como único proveedor: el modelo es un string `provider/model` y no hay respaldo a la API directa de Anthropic. Antes de tocarlo lee `.claude/skills/ai-sdk/SKILL.md` y la doc en `node_modules/ai/docs/`; no escribas API del AI SDK de memoria.
- La lectura del menú por foto todavía sale por Vercel AI Gateway con el SDK de Anthropic (`src/lib/claude.ts`). En Vercel: `AI_GATEWAY_API_KEY` y, si quieres otro modelo, `AI_GATEWAY_MODEL` (default `anthropic/claude-opus-5.5`). Sin llave, el deployment usa OIDC (`getVercelOidcToken` / `VERCEL_OIDC_TOKEN`). `ANTHROPIC_API_KEY` es solo el respaldo directo (`ANTHROPIC_MODEL`, default `claude-opus-5-5`).
- `PEY_MODE=mock` no debe existir como camino en un deploy público sin el header `x-pey-mock-secret`.

## Interfaz

- Identidad de fondita: crema, barro, maíz y cilantro. Tokens en `src/app/globals.css`. Sin hex nuevos en componentes.
- Tipografía: Fraunces para títulos y precios, Nunito Sans para todo lo demás.
- Español de México, de tú. Mobile first: columna `max-w-lg` en teléfono; desde `lg` el panel usa riel lateral y columnas (ver DESIGN.md). Botones de al menos 44px, texto de campos a 16px, sin mayúsculas con tracking ni « · » entre datos.
- Reutiliza `src/components/ui.tsx`, `brand.tsx`, `icons.tsx` y las clases `.btn`, `.card`, `.field`, `.alert`, `.badge`, `.empty`.
- Toda pantalla vacía explica qué falta y ofrece el siguiente paso. Contraste AA, foco visible, estado con texto y no solo color.
- La imagen de WhatsApp (`src/lib/menu/image.tsx`) y `src/app/icon.svg` repiten los hex del sistema porque no leen variables CSS.
- No cambies lógica de negocio, rutas de API, acciones de servidor ni el esquema para acomodar el diseño.

## Dónde está cada cosa

| Tema | Archivo |
| --- | --- |
| Sistema visual | `DESIGN.md`, `src/app/globals.css`, `src/components/` |
| Env por feature | `src/lib/env.ts` |
| Bot (AI SDK + AI Gateway) | `src/lib/bot/agent.ts` (agente y herramientas), `prompt.ts`, `handle.ts`, `repo.ts` |
| Claude para leer el menú | `src/lib/claude.ts`, `src/lib/menu/reader.ts` |
| Mock de pey y webhook firmado | `src/lib/pey/client.ts`, `src/lib/pey/sign.ts`, `src/app/api/dev/pey/confirm/route.ts` |
| Embedded Signup v4 + coexistencia | `src/lib/whatsapp/connect.ts`, `src/app/(panel)/whatsapp/` |
| Pausa por `smb_message_echoes` y por el panel | `src/lib/whatsapp/inbound.ts`, `src/lib/whatsapp/repo.ts`, `src/app/(panel)/conversaciones/` |
| Login por correo y primera fonda | `src/app/login/`, `src/app/onboarding/` |
| Migraciones | `supabase/migrations/0002_whatsapp_pause.sql`, `0004_bot_model_messages.sql` (turnos del bot) |
| Configuración a mano | `docs/configuracion-meta-embedded-signup.md` |
| Probar sin pey | `docs/pruebas-modo-mock.md` |

Los tipos de `src/lib/db/types.ts` se mantienen a mano. Si cambias una columna, actualiza ese archivo y agrega una migración nueva; no reescribas `0001_init.sql`.

## Comandos

```bash
npm test
npm run typecheck
npm run lint
npm run build
```
