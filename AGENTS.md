<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Pa' llevar, después del MVP

El trabajo nuevo (pago simulado, WhatsApp por restaurante, pausa del bot, env por funcionalidad y onboarding) está descrito para quien siga el repo en [docs/para-santiago.md](docs/para-santiago.md) y en [CLAUDE.md](CLAUDE.md).

**Google se descartó.** No hay botón «Continuar con Google» ni hay que configurar OAuth de Google. El login es correo y contraseña. `/onboarding` sigue: si el usuario no tiene membership, crea la fonda. `/auth/callback` puede quedarse, pero no se muestra en la interfaz. `docs/configuracion-google-oauth.md` ya no se usa.

Al tocar ese código:

- No exijas todas las variables de entorno a la vez. Supabase es obligatorio; Claude, pey y WhatsApp se validan cuando se usan (`src/lib/env.ts`).
- Claude pasa por Vercel AI Gateway (`baseURL` `https://ai-gateway.vercel.sh`). En Vercel pon `AI_GATEWAY_API_KEY`; el modelo default es `AI_GATEWAY_MODEL=anthropic/claude-opus-5.5`. Si no hay llave, un deployment usa OIDC (`VERCEL_OIDC_TOKEN` lo lee `getVercelOidcToken`). `ANTHROPIC_API_KEY` queda como respaldo directo, con `ANTHROPIC_MODEL` (default `claude-opus-5-5`).
- No cambies el webhook a nivel app de Meta. Cada WABA se suscribe con `override_callback_uri`.
- No registres el número (`/register`) en el flujo de coexistencia.
- El token de WhatsApp va cifrado en `whatsapp_credentials`, nunca al navegador.
- Aplica `supabase/migrations/0002_whatsapp_pause.sql` antes de probar la conexión o la pausa. No edites `0001_init.sql`.
- No vuelvas a poner el login con Google.

## Sistema visual

La interfaz sigue `docs/design.md` y `CLAUDE.md`. Léelos antes de crear o retocar pantallas.

- Colores y tipo solo desde los tokens de `src/app/globals.css`: crema, barro, maíz, cilantro, cacao. Fraunces en títulos y precios; Nunito Sans en el resto.
- Componentes compartidos: `src/components/ui.tsx`, `brand.tsx`, `icons.tsx`, y las clases `.btn`, `.card`, `.field`, `.alert`, `.empty`.
- Mobile first, español de México, áreas táctiles de 44px y contraste AA. Un estado vacío siempre trae explicación y, si existe, el siguiente paso.
- Onboarding, conectar WhatsApp y la pausa del bot usan ese mismo sistema. El diseño no autoriza cambios de API, de acciones de servidor ni del esquema.
