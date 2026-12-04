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

El trabajo nuevo (pago simulado, WhatsApp por restaurante, pausa del bot, env por funcionalidad, Google y onboarding) está descrito para quien siga el repo en [docs/para-santiago.md](docs/para-santiago.md) y en [CLAUDE.md](CLAUDE.md).

Al tocar ese código:

- No exijas todas las variables de entorno a la vez. Supabase es obligatorio; Anthropic, pey y WhatsApp se validan cuando se usan (`src/lib/env.ts`).
- No cambies el webhook a nivel app de Meta. Cada WABA se suscribe con `override_callback_uri`.
- No registres el número (`/register`) en el flujo de coexistencia.
- El token de WhatsApp va cifrado en `whatsapp_credentials`, nunca al navegador.
- Aplica `supabase/migrations/0002_whatsapp_pause.sql` antes de probar la conexión o la pausa. No edites `0001_init.sql`.
