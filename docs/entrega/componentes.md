# Declaración de componentes previos y de terceros

## Componentes previos

**No hay componentes previos.** Todo el código, el diseño, los textos y la base de datos de Pa' llevar se construyeron durante el Periodo de Construcción del Hackatón México 2026. El primer commit del repositorio es del 4 de diciembre de 2026 y el historial completo está disponible para verificación.

El proyecto no se ha presentado en otros concursos, programas ni aceleradoras.

## Servicios de terceros

| Servicio | Para qué se usa |
| --- | --- |
| API de pey | Dar de alta la CLABE de la fonda, generar cobros CoDi (push y QR) solo hacia una cuenta `ACTIVE`, consultar `GET /bank-account/{id}` y las transacciones, y recibir webhooks de pago. |
| WhatsApp Cloud API (Meta) | Recibir y enviar los mensajes del bot. |
| Vercel AI Gateway (AI SDK, modelo Claude) | Entender los pedidos en lenguaje natural y leer la foto del menú. |
| Supabase | Base de datos Postgres, autenticación del panel, almacenamiento de imágenes y tiempo real. |
| Vercel | Alojamiento de la aplicación. |

## Software libre

| Paquete | Licencia |
| --- | --- |
| Next.js, React | MIT |
| Tailwind CSS | MIT |
| @supabase/supabase-js, @supabase/ssr | MIT |
| ai (AI SDK de Vercel) | Apache-2.0 |
| standardwebhooks | MIT |
| zod | MIT |
| Vitest, TypeScript, ESLint, tsx (solo desarrollo) | MIT / Apache-2.0 |
| Tipografías Fraunces y Nunito Sans | SIL Open Font License |
| Twemoji (emojis de la imagen del menú) | CC-BY 4.0 (gráficos) |

## Herramientas de inteligencia artificial

El código se escribió con ayuda de Claude Code. El equipo revisó el resultado y responde por él.
