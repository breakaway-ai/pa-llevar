# Pa' llevar — notas para el agente

El MVP (menú por foto, bot, CoDi con pey, panel) ya está en `main`. Léelo antes de cambiarlo. Lo que se agregó después está en [docs/para-santiago.md](docs/para-santiago.md).

## No romper

- No borres el login por correo ni el número único con `WHATSAPP_TOKEN`. Siguen siendo el camino de la demo.
- No llames `POST /{app-id}/subscriptions`. El webhook de cada fonda es `POST /{waba-id}/subscribed_apps` con `override_callback_uri`.
- No llames `POST /{phone-number-id}/register` en el alta por coexistencia.
- No pongas el token de WhatsApp en `restaurants` ni lo mandes al cliente. Vive cifrado en `whatsapp_credentials`, sin políticas de RLS.
- `src/lib/env.ts` valida por funcionalidad. Supabase es lo único obligatorio al arrancar. No vuelvas a exigir Anthropic, pey y WhatsApp en el mismo schema.
- `PEY_MODE=mock` no debe existir como camino en un deploy público sin el header `x-pey-mock-secret`.

## Dónde está cada cosa

| Tema | Archivo |
| --- | --- |
| Env por feature | `src/lib/env.ts` |
| Mock de pey y webhook firmado | `src/lib/pey/client.ts`, `src/lib/pey/sign.ts`, `src/app/api/dev/pey/confirm/route.ts` |
| Embedded Signup v4 + coexistencia | `src/lib/whatsapp/connect.ts`, `src/app/(panel)/whatsapp/` |
| Pausa por `smb_message_echoes` y por el panel | `src/lib/whatsapp/inbound.ts`, `src/lib/whatsapp/repo.ts`, `src/app/(panel)/conversaciones/` |
| Google y onboarding | `src/app/login/`, `src/app/auth/callback/route.ts`, `src/app/onboarding/` |
| Migración | `supabase/migrations/0002_whatsapp_pause.sql` |
| Configuración a mano | `docs/configuracion-google-oauth.md`, `docs/configuracion-meta-embedded-signup.md` |
| Probar sin pey | `docs/pruebas-modo-mock.md` |

Los tipos de `src/lib/db/types.ts` se mantienen a mano. Si cambias una columna, actualiza ese archivo y agrega una migración nueva; no reescribas `0001_init.sql`.

## Comandos

```bash
npm test
npm run typecheck
npm run lint
npm run build
```
