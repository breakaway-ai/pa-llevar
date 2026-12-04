# Sistema visual de Pa' llevar

Identidad de fondita mexicana: cálida y cercana, limpia y profesional. El panel se usa en el celular, casi siempre con una mano, entre el comal y la caja. Esta guía manda sobre colores sueltos, tipografías de adorno y pantallas nuevas.

El diseño de producto (flujos, CoDi, bot) está en `docs/superpowers/specs/2026-12-04-pa-llevar-design.md`. Esto es solo la capa visual.

## Voz

Español de México, de tú. Frases cortas, como se le habla a quien está en la cocina. Se dice fonda, platillo, menú del día, para llevar, mesa, pedido, cobro. Se conservan los nombres CoDi, WhatsApp y pey.

No uses “usuario”, “dashboard”, “submit” ni un tono de oficina. El botón dice lo que va a pasar: “Publicar menú de hoy”, “Marcar entregado”, “Subir foto del menú”.

## Paleta

Los tokens viven en `src/app/globals.css` (`@theme`). En los componentes se usan las utilidades de Tailwind (`bg-barro`, `text-cacao`). No pongas hex nuevos en TSX.

| Token | Hex | Uso |
| --- | --- | --- |
| `crema` | `#F7F1E8` | Fondo de página. Papel de estraza, no blanco de hospital. |
| `papel` | `#FFFCF7` | Tarjetas y campos. |
| `cacao` | `#2C1810` | Texto principal. Sobre crema y papel pasa AAA. |
| `cacao-suave` | `#5E463A` | Texto secundario, horas, notas. Sobre crema pasa AA. |
| `barro` | `#8C3A1E` | Botón principal, marca, números de paso. Texto blanco encima pasa AAA. |
| `barro-deep` | `#6F2C16` | Títulos y barra del panel. |
| `adobe` | `#A24E28` | Acento del borde punteado en estados vacíos. No es color de texto chico. |
| `maiz` | `#F6E2B3` | Fondos de aviso, pastilla activa de la navegación, burbuja del bot. Siempre con texto `cacao` o `maiz-deep`. |
| `maiz-deep` | `#6E4E0C` | Texto y anillo de foco sobre maíz o crema. |
| `cilantro` | `#146C43` | Pagado, publicar, entregar, WhatsApp, éxito. Texto blanco encima pasa AA. |
| `cilantro-deep` | `#0F5534` | Hover de cilantro. |
| `cilantro-soft` | `#E5F4EC` | Fondo del pedido pagado y del aviso de cocina. Texto `cilantro`. |
| `chile` | `#8F2D2D` | Errores y pedidos cancelados o sin pagar. |
| `chile-soft` | `#F8E4E0` | Fondo de error. Texto `chile`. |
| `line` | `#E4D3C1` | Bordes y estado deshabilitado. |

El maíz y el adobe no se usan como texto sobre crema: no alcanzan contraste. El estado no se comunica solo con color: cada badge lleva palabra (Pagado, Esperando pago, Hay, Agotado).

Excepciones que no pueden leer variables CSS y repiten estos hex: `src/app/icon.svg` y la imagen del menú en `src/lib/menu/image.tsx`.

## Tipografía

- **Fraunces** (`font-display`): títulos, precios, número de pedido, wordmark. Peso 600. Es la letra de la hoja del menú, no una script de cantina.
- **Nunito Sans** (`font-sans`): todo lo demás. Cuerpo 16px, interlineado holgado. Pesos 400, 600, 700 y 800.
- Los precios y las horas usan `tabular-nums`.
- No cargues otra familia. El mono del sistema no hace falta: el correo de prueba va en Nunito con `break-all`.

Escala útil en móvil:

- Hero de la landing: `text-[2.45rem]` / `md:text-6xl`, Fraunces, leading corto.
- Título de sección del panel: `text-[1.85rem]` Fraunces (`PageHeader`).
- Cuerpo: `text-base` (16px, para que iOS no haga zoom al enfocar un campo).
- Meta: `text-sm` en `cacao-suave`.

## Espacio, radio y sombra

- Columna del panel: `max-w-lg`, padding horizontal 16px. En el escritorio sigue siendo una columna de teléfono, centrada. La landing puede abrirse a `max-w-5xl`.
- Entre bloques de una pantalla: `gap-5` (20px). Entre tarjetas: 12–16px.
- Tarjeta (`.card`): radio 1.25rem, borde `line`, sombra `--shadow-card`.
- Botón (`.btn`): alto mínimo 44px, radio 1rem. Las acciones de pulgar (publicar, entrar, subir foto) van a ancho completo y 56px (`h-14`).
- La barra inferior del panel es fija. El `main` reserva `pb-[calc(7.75rem+env(safe-area-inset-bottom))]`. Respeta también `safe-area-inset-top` en la cabecera.
- Una franja barro con un tramo maíz (el mantel) abre las pantallas públicas. No la pongas en el panel: ahí la cabecera ya es barro.

## Componentes

Clases en `src/app/globals.css`. Piezas en `src/components/ui.tsx`, `brand.tsx` e `icons.tsx`. Reutilízalas; no copies una paleta paralela.

| Pieza | Cuándo |
| --- | --- |
| `BrandMark` + `Wordmark` | Landing, login, cabecera del panel, favicon. La marca es una cazuela, no un emoji de caja. |
| `PublicFrame` | Landing, login, privacidad, 404. Incluye el mantel. |
| `PageHeader` | Un `h1` por pantalla del panel, con una línea de contexto. |
| `.btn` + `.btn-primary` | La acción de la fonda (entrar, guardar, subir foto, seguir). |
| `.btn-secondary` | La alternativa (cancelar visualmente, “Entrar al panel” si ya hay WhatsApp, “Ver chat”). |
| `.btn-cilantro` | Lo que ya se puede cobrar o entregar: publicar, marcar entregado, pedir por WhatsApp. |
| `.btn-ghost` | Cancelar, “Entrar” en la landing. |
| `.btn-danger` | Quitar un platillo. Siempre con la palabra “Quitar”, no solo un ícono rojo. |
| `.field` | Inputs de 48px, texto 16px, etiqueta visible arriba. Sin `outline-none`. |
| `.card` | Pedido, platillo, cliente, bloque de ventas. |
| `.alert` | Error, con `role="alert"`. Fondo chile suave y texto chile. |
| `.badge` | Estado del pedido. El texto es el estado; el color lo refuerza. |
| `EmptyState` | Pantalla o bloque sin datos. Lleva título, explicación y, si hay un siguiente paso real, un enlace. |
| `Stat` | Cifra grande y etiqueta. La cifra hero (cobrado del periodo) usa `featured` y ocupa el ancho. |
| `BackLink` | Volver, 44×44, con `aria-label` (“Volver a clientes”). |
| `Avatar` | Iniciales sobre maíz. Decorativo (`aria-hidden`): el nombre va al lado en texto. |
| `PhoneLink` | El teléfono del cliente es un enlace `tel:` para llamar desde el celular. |
| Iconos en `icons.tsx` | Trazo de 1.8, `currentColor`, `aria-hidden`. La navegación no usa emoji. |

Botón deshabilitado: fondo `line`, texto `cacao-suave` (pasa AA). No lo dejes en barro con opacidad: el texto blanco se diluye.

Foco: anillo de 3px `maiz-deep`, offset 3px, en `:focus-visible`. Sobre la cabecera barro (clase `on-barro`) el anillo es maíz. No quites el anillo.

## Navegación del panel

Seis destinos, barra inferior fija, blanco papel, borde `line`: Pedidos, Menú, Chats, Ventas, Clientes y WhatsApp. El activo lleva pastilla maíz, texto barro y `aria-current="page"`. Cada ítem mide al menos 56px de alto; las etiquetas no se parten. Cabecera: cazuela, “PA' LLEVAR” en maíz, nombre de la fonda en Fraunces, “Salir” con borde maíz.

## Estados vacíos

Un panel sin menú y sin pedidos no puede ser una tarjeta blanca con una frase gris. Cada vacío dice qué falta, por qué importa y cuál es el siguiente paso.

| Pantalla | Título | Acción |
| --- | --- | --- |
| Pedidos | La cocina está en calma | Armar el menú de hoy → `/menu` |
| Menú | Hoy todavía no hay menú | El botón de foto ya es la acción; debajo, tres pasos (foto, revisar, publicar). |
| Chats | Nadie ha escrito todavía | Revisar el menú del día → `/menu` |
| Clientes | Todavía no hay clientes | Publicar el menú de hoy → `/menu` |
| Ventas | Todavía no hay ventas en este periodo | Ver pedidos de hoy → `/pedidos` |
| Historial de un cliente | Texto en tarjeta, sin segundo hero | — |
| Chat sin mensajes | Este chat está vacío | — |

El pedido pagado se distingue con borde y fondo `cilantro-soft` y el badge “Pagado”. Entregado, sin pagar y cancelado bajan de peso con fondo crema, sin bajar la opacidad del texto (la opacidad rompe el contraste).

## Pedido, menú, chat

- Pedido: número en Fraunces, mesa o “Para llevar” en barro, badge, renglones `2 × platillo`, nota en `cacao-suave`, total en Fraunces, acción a la derecha.
- Platillo: círculo maíz (emoji del dato, o la inicial), nombre, categoría, precio, interruptor Hay / Agotado de 44px con texto, no solo color. `role="switch"` y `aria-checked` se quedan.
- Chat: burbuja del cliente en papel con borde; burbuja del bot en maíz. Cada una dice “Cliente:” o “Bot:” solo para el lector de pantalla. Pie: “Solo lectura. El bot contesta por ti.”

## Accesibilidad

- `lang="es-MX"` en el documento. Un enlace “Saltar al contenido” al inicio.
- Contraste AA como mínimo en texto de 16px y en texto chico en negrita. Los pares de la tabla ya están medidos para eso.
- Área táctil mínima 44×44. Los campos no bajan de 16px.
- El foco es visible. `prefers-reduced-motion` no anima el salto. En `forced-colors`, botones, tarjetas y campos conservan borde.
- No comuniques estado solo con color ni solo con un emoji.
- Un `h1` por pantalla. El vacío, si la pantalla ya tiene `h1`, usa `h2` (`EmptyState` lo hace; con `compact` usa un párrafo y solo sirve dentro de otra sección titulada).
- Las imágenes del menú llevan `alt`. Los iconos de interfaz son decorativos.

## Pantallas que ya existen, además del panel

El login con Google se descartó. No lo dibujes otra vez.

**Login.** Solo correo y contraseña, en `.card` con `.field` y `.btn-primary`. Si la URL trae `error`, un `.alert` genérico: no menciones a Google.

**Onboarding** (`/onboarding`). `PublicFrame` angosto, `BrandMark`, ceja “Primera vez”, un solo campo (nombre de la fonda) y “Crear mi fonda”. Quien ya tiene fonda no ve esta pantalla.

**WhatsApp** (`/whatsapp`). Título con `PageHeader`. Sin número: `EmptyState`. Con número: `.card` con el teléfono, la cuenta y el texto “Webhook de esta cuenta registrado” o “Falta registrar el webhook”. El botón es `.btn-cilantro` (“Conectar WhatsApp” / “Reconectar WhatsApp”). “Reintentar webhook” es `.btn-secondary`.

**Pausa del bot.** En el hilo, una franja maíz si está en pausa y papel si el bot contesta. El botón dice “Pausar bot” o “Reanudar bot”. En la lista, la pastilla “En pausa” es texto, no solo color.

**Pago simulado.** Aviso en maíz y botón “Simular pago CoDi” con texto `maiz-deep`. Solo aparece si el servidor manda `mockPay`.

## Qué no hacer

- No vuelvas al naranja genérico de Tailwind ni a Geist para la interfaz.
- No uses emoji como iconos de la navegación, de los botones o de los estados. El emoji de un platillo sí: es un dato del menú.
- No bajes la opacidad de una tarjeta entera para “desactivar” un pedido: el texto deja de leerse.
- No abras el panel a un dashboard de varias columnas. La dueña está en el teléfono.
- No cambies textos de negocio (totales, estados, cobro de un centavo, aviso de privacidad) para adornar. Se puede acomodar la jerarquía; no se puede cambiar lo que el producto promete.
