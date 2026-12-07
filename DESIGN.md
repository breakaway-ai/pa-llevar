# Pa' llevar — Design system

Sistema visual y de interfaz para el panel y las pantallas públicas. La identidad es de **fondita mexicana**: cálida y cercana, limpia y profesional. El dueño usa el celular con una mano, entre el comal y la caja; en la caja o en una tablet de la cocina, el mismo panel se abre a columnas.

Los flujos de producto viven en el código (`src/lib` y `src/app`). Este documento cubre **voz, tokens, layout, componentes, movimiento y accesibilidad**. `docs/superpowers/` son notas de construcción del 4 de diciembre de 2026, no la documentación vigente.

| Dónde implementar | Archivo |
| --- | --- |
| Tokens y clases CSS | [`src/app/globals.css`](src/app/globals.css) |
| Componentes compartidos | [`src/components/ui.tsx`](src/components/ui.tsx), [`brand.tsx`](src/components/brand.tsx), [`icons.tsx`](src/components/icons.tsx) |
| Layout del panel | [`src/app/(panel)/layout.tsx`](src/app/(panel)/layout.tsx), [`panel-nav.tsx`](src/app/(panel)/panel-nav.tsx), [`loading.tsx`](src/app/(panel)/loading.tsx) |
| Fuentes y `lang` | [`src/app/layout.tsx`](src/app/layout.tsx) |

---

## Principios

1. **Teléfono primero, pantalla grande después** — Se diseña a 360px con una columna. Desde `lg` (1024px) el panel gana riel lateral y columnas por pantalla; el teléfono no cambia por eso.
2. **Tokens, no hex sueltos** — Color, sombra, tipografía y curva de movimiento solo desde `@theme` en `globals.css` o utilidades Tailwind (`bg-barro`, `text-title`, `ease-salida`). Transparencias con `color-mix()` o `/NN` sobre un token.
3. **Estado con palabras** — Badges, switches y avisos llevan texto legible; el color refuerza, no sustituye.
4. **Vacíos con siguiente paso** — Sin datos grises anónimos: qué falta, por qué importa y un enlace o botón real.
5. **Todo responde al dedo** — Cada control tiene hover, presionado, foco, deshabilitado y ocupado. Ningún cambio de estado es instantáneo ni se anima de más.
6. **No tocar negocio por UI** — Jerarquía y copy de pantalla sí; totales, estados de pago, webhooks y esquema no.

---

## Voz y tono

- **Idioma:** español de México, de tú.
- **Léxico:** fonda, platillo, menú del día, para llevar, mesa, pedido, cobro.
- **Marcas:** conservar CoDi, WhatsApp, pey.
- **Evitar:** “usuario”, “dashboard”, “submit”, tono de oficina.
- **Botones:** verbo + resultado — “Publicar menú de hoy”, “Marcar entregado”, “Subir foto del menú”.
- **Metadatos:** cada dato en su propio elemento (nombre, hora, categoría). Nunca unidos con “ · ”.
- **Flechas:** un icono (`IconBack`) junto al texto, nunca “←” pegado al enlace.

El login con Google **no** forma parte del sistema visual ni de los flujos documentados.

---

## Paleta

Definición en `globals.css` (`@theme`). En TSX usa utilidades Tailwind derivadas del token (p. ej. `crema` → `bg-crema`).

| Token | Hex | Uso |
| --- | --- | --- |
| `crema` | `#F7F1E8` | Fondo de página (papel de estraza). |
| `papel` | `#FFFCF7` | Tarjetas, campos, barra de navegación. |
| `cacao` | `#2C1810` | Texto principal (AAA sobre crema/papel). |
| `cacao-suave` | `#5E463A` | Secundario, horas, notas (AA sobre crema). |
| `cacao-tenue` | `#7A6558` | Placeholder, borde de campo, switch apagado (5.4:1 sobre papel). No para texto de cuerpo. |
| `barro` | `#8C3A1E` | CTA principal, marca, acentos. |
| `barro-deep` | `#6F2C16` | Títulos, cabecera del panel, banda “Pruébalo”; `theme-color` del viewport. |
| `adobe` | `#A24E28` | Borde punteado de vacíos; no texto pequeño. |
| `maiz` | `#F6E2B3` | Avisos, nav activa, burbuja del bot. Con `cacao` o `maiz-deep`. |
| `maiz-deep` | `#6E4E0C` | Texto y anillo de foco sobre maíz/crema. |
| `cilantro` | `#146C43` | Éxito, pagado, publicar, WhatsApp. |
| `cilantro-deep` | `#0F5534` | Hover cilantro. |
| `cilantro-soft` | `#E5F4EC` | Fondo pedido pagado / aviso cocina. |
| `chile` | `#8F2D2D` | Error, cancelado, sin pagar. |
| `chile-soft` | `#F8E4E0` | Fondo de error. |
| `line` | `#E4D3C1` | Divisores y bordes de tarjeta, botón deshabilitado. No sirve como borde de campo (1.4:1). |
| `rosa` | `#B5175F` | Rosa mexicano: etiquetas sobre los títulos de la landing, papel picado y serape. No para botones ni estados. |

**Contraste:** `maiz` y `adobe` no son color de texto sobre `crema`. Sobre `barro-deep`, el texto es `papel` o `maiz`. Pedidos entregados/cancelados no usan opacidad global en la tarjeta (rompe contraste).

**Excepciones sin CSS variables** (mismos hex): [`src/app/icon.svg`](src/app/icon.svg), imagen del menú en [`src/lib/menu/image.tsx`](src/lib/menu/image.tsx), `themeColor` en [`src/app/layout.tsx`](src/app/layout.tsx).

### Fondo de página

`body` usa `crema` más dos gradientes radiales (adobe y maíz) del alto de una pantalla, sin repetirse. No reemplazar por blanco plano en pantallas nuevas.

### Adornos mexicanos

Solo en pantallas públicas y siempre `aria-hidden`; nunca cargan información.

- **`PapelPicado`** (`brand.tsx`): guirnalda a todo el ancho bajo el encabezado de la landing y antes del pie. Si hay dos en la misma página, cada una lleva su `id`.
- **`.serape`**: franja de rayas en tokens, como separador corto (p. ej. sobre “Con tecnología de”).
- **`.logo-mono`**: logos de terceros (`public/logos/`) en un solo color con `mask-image` y `--logo`; el color viene de `text-*`. El PNG de CoDi usa `[mask-mode:luminance]`.

### Sombra

| Token | Uso |
| --- | --- |
| `--shadow-card` | Sombra de 1px bajo `.card`: la tarjeta se define por su borde, no por la sombra. |
| `--shadow-lift` | Lo que flota sobre el contenido: el CTA fijo de publicar, el ticket del hero. |

---

## Tipografía

Cargada en `layout.tsx` (Google Fonts):

| Rol | Familia | Clase Tailwind | Pesos |
| --- | --- | --- | --- |
| Títulos, precios, cifras, wordmark | Fraunces | `font-display` | 500–700 |
| Todo lo demás | Nunito Sans | `font-sans` (default) | 400–800 |

- Precios, horas y teléfonos: `tabular-nums`.
- No agregar otras familias.
- Correos largos: Nunito con `break-all` (no monospace).
- Títulos con `text-wrap: balance`; párrafos con `pretty` (ya en la capa base).
- **Sin mayúsculas con tracking.** Etiquetas, encabezados de columna y nav: Nunito, un paso más chico, en altas y bajas.

### Escala (fluida de 360px a 1280px)

| Token / clase | Tamaño | Uso |
| --- | --- | --- |
| `text-hero` | 2.5rem → 4.5rem | `h1` de la landing |
| `text-title` | 1.75rem → 2.25rem | `h1` de cada pantalla — `PageHeader`, login, 404 |
| `text-section` | 1.5rem → 2.25rem | `h2` de secciones de la landing, “Historial” |
| `text-figure` | 1.6rem → 2rem | Cifras de `Stat`, número conectado |
| `text-xl` | 1.25rem | `h2` dentro del panel (columnas del tablero, tarjetas) |
| `text-base` | 16px | Cuerpo y campos (mínimo) |
| `text-sm` | 14px | Meta, ledes secundarios, notas |
| `text-xs` | 12px | Solo etiquetas de la nav del teléfono y horas en listas. Nada más chico. |

---

## Espaciado, radio y layout

### Puntos de corte

| Ancho | Panel | Landing |
| --- | --- | --- |
| < 768px | Una columna `max-w-lg`, nav inferior | Una columna |
| `md` 768px | `max-w-3xl`; tablero a 2 columnas | Pasos a 2 columnas |
| `lg` 1024px | Riel lateral (13.5rem) + contenido, `max-w-6xl`; nav inferior desaparece | Hero a 12 columnas (texto 7, ticket 5); pasos a 4 |
| `xl` 1280px | `max-w-7xl`; tablero a 3 columnas; Menú en una columna de `max-w-3xl`; Ventas en 2 columnas | Igual, el contenedor se queda en `max-w-6xl` y crecen los márgenes |

El contenedor tiene tope: en 1920px crecen los márgenes, no las columnas.

| Regla | Valor |
| --- | --- |
| Entre bloques de pantalla | `gap-5` (20px) |
| Entre tarjetas | 12–16px; entre columnas del tablero 20px |
| Entre secciones de la landing | `gap-14` / `md:gap-20` |
| Radio tarjeta (`.card`) | `1.25rem`; banda de landing `2rem` |
| Radio botón (`.btn`) | `1rem` |
| Botón | `min-height` 44px; `.btn-lg` 52px para el CTA de pulgar (publicar, entrar, conectar) |
| Campo (`.field`) | altura 48px (`3rem`), radio `0.85rem`, borde `cacao-tenue` |
| Medida de texto | ledes `max-w-[60ch]`; párrafo del hero `46ch` |

### Safe area

- Cabecera panel: `pt-[env(safe-area-inset-top)]`.
- `main` del panel: `pb-[calc(6.5rem+env(safe-area-inset-bottom))]` en teléfono por la nav fija; `lg:pb-16`.
- Nav inferior: `pb-[env(safe-area-inset-bottom)]`.
- CTA fijo de publicar (Menú, teléfono): `bottom-[calc(5rem+env(safe-area-inset-bottom))]`, sobre la nav.
- `html`: `scroll-padding-top` / `scroll-padding-bottom` para anclajes y nav.
- `html` y `body`: `overflow-x: clip` (nunca `hidden` ni `100vw`).

### Mantel (solo público)

Franja `barro` con tramo `maiz` (~2/5 del ancho) al inicio de `PublicFrame`. **No** en el panel (cabecera ya es barro).

### Cabecera del panel

Fondo `barro-deep`, borde inferior `maiz` 4px, clase `on-barro` (anillo de foco en maíz). Marca + “Pa' llevar” (Nunito 12px, maíz, sin mayúsculas) + nombre de fonda en Fraunces. En teléfono, a la derecha: atajo de WhatsApp (icono 44×44 con `aria-label`) y “Salir”. Desde `lg`, solo “Salir”.

---

## Clases utilitarias (CSS)

Definidas en `@layer components` de `globals.css`:

| Clase | Uso |
| --- | --- |
| `.btn` + variantes + tamaños | Ver tabla de botones abajo |
| `.field` | Inputs de texto |
| `.label` | `<label>` que envuelve un campo: 14px, bold, columna con 6px de separación |
| `.card` | Contenedores elevados. Una lista de filas va en **una** `.card` con `divide-y`; nunca tarjeta dentro de tarjeta |
| `.tap` | Filas y áreas tocables sin forma de botón (chats, clientes, platillo) |
| `.alert` | Errores (`role="alert"` en componente `Alert`) |
| `.notice` | Avisos informativos en maíz (pago simulado, advertencias de conexión, variables faltantes) |
| `.badge` | Píldoras de estado |
| `.empty` | Contenedor de `EmptyState` |
| `.text-link` | Enlaces con subrayado (dentro de `.on-barro` se vuelve maíz) |
| `.skip-link` | Saltar al contenido |

### Botones

| Variante | Cuándo |
| --- | --- |
| `.btn-primary` | Acción principal de la fonda |
| `.btn-secondary` | Contorno: alternativa, reconectar, ver chat |
| `.btn-cilantro` | Dinero y servicio: cobrar, entregar, publicar, conectar WhatsApp. Nunca al lado de un primario |
| `.btn-maiz` | Herramienta de demostración: “Simular pago CoDi” |
| `.btn-ghost` | Cancelar suave, “Entrar” en la landing, “Agregar platillo” dentro de la lista |
| `.btn-danger` | Quitar platillo (siempre con texto “Quitar”) |
| `.btn-lg` / `.btn-sm` | 52px para el CTA de pulgar; `sm` para acciones en cabeceras (sigue midiendo 44px) |
| `:disabled` | Fondo `line`, texto `cacao-suave`, sin hundirse — **no** barro con opacidad |
| `[aria-busy="true"]` | Cursor de progreso; el texto cambia (“Guardando…”, “Leyendo el menú…”) |

En teléfono, el CTA de pulgar va a todo el ancho; desde `sm` se ajusta a su texto (`sm:w-auto sm:self-start`), salvo en formularios angostos (login, onboarding).

```tsx
<button type="submit" className="btn btn-cilantro btn-lg w-full">
  Publicar menú de hoy
</button>
```

### Foco

`:focus-visible`: anillo 3px `maiz-deep`, offset 3px, aparece sin transición. En `.on-barro`, anillo `maiz`. Los campos además oscurecen su borde a `barro`. No usar `outline-none` en controles interactivos.

---

## Movimiento

Poco y con significado. Solo se animan `transform`, `opacity` y colores; nunca `transition: all`, ni `width`, `height`, `top` o `left`.

| Qué | Cómo | Duración |
| --- | --- | --- |
| Hover de botón, fila, nav | color de fondo/borde/texto | 150–160ms `ease` |
| Presionar (`:active`) | `.btn` baja 1px y escala 0.98; `.tap` 0.99; icono de nav 0.9 | 120ms `ease-salida` |
| Switch Hay/Agotado | la perilla se desliza con `translate-x`; el riel cambia de color | 200ms `ease-salida` |
| Pedido o mensaje nuevo | `motion-safe:animate-rise`: aparece subiendo 6px | 260ms `ease-salida` |
| Carga de pantalla del panel | `loading.tsx`: bloques con `motion-safe:animate-pulse` | — |

**Landing** ([`src/app/_landing/animations.tsx`](src/app/_landing/animations.tsx)): más expresiva que el panel.

- **GSAP + ScrollTrigger** (`LandingMotion`): entrada del hero (`data-hero`, `data-hero-card`), aparición al hacer scroll (`data-reveal`, `data-step`, `data-bubble`), línea de los pasos ligada al scroll (`data-step-line`) y vaivén del papel picado (`data-papel`). Solo `gsap.from()` dentro de `matchMedia("(prefers-reduced-motion: no-preference)")`: sin JS o con movimiento reducido todo queda visible y quieto.
- **Motion** (`motion/react`): resortes de hover y tap en tarjetas (`LiftCard`) y logos (`LogoHover`), y el cambio formulario → “Solicitud enviada” con `AnimatePresence`. `MotionConfig reducedMotion="user"`.
- El panel no usa GSAP ni Motion.

`--ease-salida` = `cubic-bezier(0.2, 0.8, 0.2, 1)`. Con `prefers-reduced-motion: reduce` se apagan transiciones, animaciones, el hundido al presionar y el scroll suave. Sin script, todo el contenido es visible.

### Alto contraste forzado

`forced-colors`: bordes en `.btn`, `.card`, `.field`, `.badge`, `.empty`, `.notice`.

---

## Componentes React

Importar desde `@/components/ui`, `@/components/brand`, `@/components/icons`.

### Marca

- **`BrandMark`** — Cazuela (SVG), `aria-hidden`. Tamaño por prop `size`.
- **`Wordmark`** — “Pa' llevar” en Fraunces.

### Layout público

- **`PublicFrame`** — Mantel + contenedor `max-w-6xl`; `narrow` para login/onboarding (`max-w-md`, centrado vertical).
- **`SiteFooter`** — Cazuela + hackatón a la izquierda, privacidad o inicio a la derecha (en columna en teléfono).

### Panel

- **`PageHeader`** — Un `h1` (`text-title`) por pantalla + lede opcional (`60ch`).
- **`BackLink`** — 44×44, `aria-label` descriptivo.
- **`EmptyState`** — Título (`h2` o `p` si `compact`), icono en círculo maíz, acción opcional con `.btn-primary`.
- **`Stat`** — Métrica dentro de `<dl>`; `featured` invierte a `barro-deep`/papel con cifra de 2.5rem.
- **`Alert`** — Envuelve `.alert`.
- **`Avatar`** — Iniciales en maíz; decorativo (`aria-hidden`).
- **`PhoneLink`** — `tel:` con prefijo +52 para 10 dígitos.

### Iconos (`icons.tsx`)

- ViewBox 24×24, `strokeWidth={1.8}`, `currentColor`, `aria-hidden`.
- Nav del panel: `IconReceipt`, `IconMenu`, `IconChat`, `IconChart`, `IconPeople`, `IconPhone`. Acciones: `IconBack`, `IconCamera`, `IconBell`, `IconPlus`.
- No emoji en navegación, botones, etiquetas ni placeholders. El emoji de un platillo es dato de la fonda y solo aparece en su círculo y en la imagen de WhatsApp.

---

## Navegación del panel

Un solo `<nav aria-label="Secciones del panel">` que cambia de forma:

- **Teléfono y tablet (< `lg`):** barra inferior fija con cinco ítems — Pedidos · Menú · Chats · Ventas · Clientes. WhatsApp (configuración de una vez) vive en la cabecera. Ítem de 64px de alto, etiqueta 12px, icono en pastilla de 48×32 que se pinta `maiz` al estar activo.
- **Escritorio (`lg`+):** riel lateral fijo bajo la cabecera con los seis ítems, fila de 48px, icono + texto 16px. Activo: fondo `maiz`, texto `barro-deep`. Hover: fondo `papel`.
- Activo siempre con `aria-current="page"`; inactivo en `cacao-suave`.

---

## Patrones de contenido

### Badges de pedido

Definidos en [`order-card.tsx`](src/app/(panel)/order-card.tsx):

| Estado | Label | Clases |
| --- | --- | --- |
| `awaiting_payment` | Esperando pago | `bg-maiz text-maiz-deep` |
| `paid` | Pagado | `bg-cilantro text-papel` |
| `delivered` | Entregado | `bg-line text-cacao` |
| `expired` | Sin pagar | `bg-chile-soft text-chile` |
| `cancelled` | Cancelado | `bg-chile-soft text-chile` |

El pedido es una comanda (`.ticket` en `globals.css`): papel con bordes perforados arriba y abajo, líneas punteadas (`.ticket-rule`) y el estado como sello girado con borde y texto del color de la tabla. Pendientes y pagados llevan sombra (`.drop-shadow-ticket`); entregado, sin pagar y cancelado van en papel más apagado (`.ticket-settled`), sin sombra y sin bajar opacidad del texto.

### Tablero de pedidos

Tres grupos, en este orden: **Esperando pago** · **Por entregar** (pagados) · **Cerrados** (entregado, sin pagar, cancelado). Cada `h2` lleva el conteo en un badge. Dentro de cada grupo se respeta el orden del servidor (más viejo primero). Teléfono: grupos apilados. `md`: dos columnas y Cerrados abajo a todo el ancho. `xl`: tres columnas. Grupo vacío: una línea punteada con texto (“Nada por entregar.”). La agrupación es solo de lectura: la reconciliación y el estado `aria-live` no cambian.

Sobre el tablero, una sola franja `cilantro-soft` con el estado en vivo.

### Pedido (tarjeta)

Fila 1: número en Fraunces + mesa/para llevar en `barro-deep`, badge a la derecha. Fila 2: cliente y hora, cada uno en su elemento. Líneas en rejilla `qty ×` | nombre, notas debajo del nombre en `cacao-suave`. Pie: total Fraunces y la acción.

### Platillo (menú)

Todos los platillos en una `.card` con divisores. Fila: círculo maíz (emoji del dato o inicial), nombre y precio en la misma línea, categoría como píldora y descripción debajo, switch Hay/Agotado 44px con texto (`role="switch"`, `aria-checked`). Tocar la fila abre el formulario en su lugar. “Agregar platillo” es la última fila. El CTA “Publicar menú de hoy” se queda fijo sobre la nav en teléfono.

### Listas (chats, clientes)

Una `.card` con `divide-y`, filas `.tap` de 72px mínimo, `max-w-3xl`. Chats: avatar, nombre + pastilla “En pausa”, último mensaje, hora arriba a la derecha. Clientes: avatar, nombre, teléfono; a la derecha el gasto en Fraunces y los pedidos debajo.

### Chat

Hilo centrado a `max-w-2xl`. Cliente: burbuja `papel` con borde, a la izquierda. Bot: burbuja `maiz`, a la derecha. Dueño: `cilantro-soft` con “Tú”. Burbujas hasta 85% del ancho (75% desde `sm`). Prefijos “Cliente:” / “Bot:” solo para lectores de pantalla. Pie: “Si contestas desde la app de WhatsApp Business, el bot se pausa en este chat.”

### Pausa del bot

Franja maíz si pausa, papel si activo, con la nota a la izquierda y “Pausar bot” / “Reanudar bot” (`aria-pressed`) a la derecha.

### Pago simulado (dev)

`.notice` + botón `.btn-maiz` “Simular pago CoDi”; solo si el servidor expone `mockPay`.

---

## Landing

Orden: cabecera fija (marca + “Para fonditas de México” desde `sm` + “Entrar”) → hero → Cómo funciona → Pruébalo → pie.

- **Hero:** `h1` en `text-hero` a `14ch`, un párrafo, dos botones `.btn-lg` (WhatsApp en cilantro si hay número; panel en contorno, o en primario si no hay número). A la derecha, el **ticket de cocina**: la tarjeta de un pedido pagado tal como la ve la cocina, ligeramente girada sobre una placa maíz. Es la firma de la página; ilustra, no es un pedido real (`aria-hidden`). Desde `lg` el hero ocupa la primera pantalla.
- **Cómo funciona:** lista ordenada sin tarjetas. Número grande en Fraunces `barro`; en `lg` cuatro columnas con una regla de 2px arriba.
- **Pruébalo:** banda `barro-deep` (`.on-barro`) de radio 2rem. Pasos a la izquierda con marcadores maíz; datos de prueba en caja maíz y la nota de CoDi a la derecha.

---

## Estados vacíos

| Pantalla | Título orientativo | Acción |
| --- | --- | --- |
| Pedidos | La cocina está en calma | Armar el menú de hoy → `/menu` |
| Menú | Hoy todavía no hay menú | Foto + pasos debajo |
| Chats | Nadie ha escrito todavía | Revisar menú → `/menu` |
| Clientes | Todavía no hay clientes | Publicar menú → `/menu` |
| Ventas | Todavía no hay ventas en este periodo | Ver pedidos → `/pedidos` |
| WhatsApp | (sin número) | `EmptyState` + conectar |

---

## Pantallas especiales

| Ruta | Marco | Notas |
| --- | --- | --- |
| Login | `PublicFrame` narrow, `.card` | Solo correo/contraseña; `.alert` genérico si `?error`; “Entrar” en `.btn-lg` |
| Onboarding | `PublicFrame` narrow | Un campo, “Crear mi fonda”. Sin ceja: el lede ya dice que es la primera vez |
| WhatsApp | `PageHeader`, `max-w-2xl` | `.btn-cilantro .btn-lg` conectar; secundario reintentar webhook; variables faltantes en `.notice` |
| 404 / privacidad | `PublicFrame` | Misma voz y tokens; privacidad a `max-w-2xl` |

---

## Accesibilidad (checklist)

- [ ] `lang="es-MX"` en `<html>`
- [ ] Enlace “Saltar al contenido” visible al foco
- [ ] Un `h1` por ruta; vacíos con `h2` o `p` (`compact`)
- [ ] Contraste AA en cuerpo y labels; bordes de campo ≥ 3:1
- [ ] Controles ≥ 44×44; inputs ≥ 16px; ningún texto bajo 12px
- [ ] `:focus-visible` visible en todos los interactivos
- [ ] Estado no solo por color
- [ ] Un solo landmark de navegación del panel
- [ ] `prefers-reduced-motion` respetado
- [ ] `alt` en imágenes de menú; iconos UI decorativos con `aria-hidden`
- [ ] Imágenes del menú generadas: texto real en plantilla, no solo imagen decorativa sin alternativa

---

## Anti-patrones

- Naranjas genéricos de Tailwind o Geist en la UI del producto.
- Hex o `rgb()` sueltos en componentes o en clases.
- Emoji como iconos de nav, botones, placeholders o estados de pedido.
- Cejas en mayúsculas con tracking (“PARA FONDITAS…”) o etiquetas en versalitas.
- Metadatos unidos con “ · ”; flechas “←/→” pegadas al texto del enlace.
- Tarjeta dentro de tarjeta; una tarjeta por fila en listas largas.
- Columnas en el panel **en teléfono**. (Desde `lg` sí: es la misma pantalla con más espacio, no un “dashboard” nuevo.)
- `transition: all`, animar tamaño o posición, animaciones decorativas en bucle.
- Opacidad en tarjeta completa para “desactivar”.
- Botón “Continuar con Google” o copy OAuth de Google.
- Cambiar promesas de negocio (cobro demo, privacidad, estados de pago) por estética.

---

## Checklist para pantallas nuevas

1. ¿Usa tokens / clases de `globals.css` y componentes de `ui.tsx`?
2. ¿`PageHeader` o equivalente con un solo `h1`?
3. ¿Vacío con explicación y siguiente paso?
4. ¿CTA principal identificable y ≥ 44px (52px si es de pulgar)?
5. ¿Se ve bien a 360, 768, 1024 y 1440? ¿Qué gana la pantalla desde `lg`?
6. ¿Cada control tiene hover, presionado, foco, deshabilitado y ocupado?
7. ¿Safe area y padding inferior si está dentro del panel?
8. ¿Copy en español de México, de tú?
9. ¿Sin cambios de API, server actions o esquema solo por layout?

---

## Mantenimiento

Al añadir un token de color, tamaño o una clase `.btn-*` nueva:

1. Declarar en `@theme` o `@layer components` en `globals.css`.
2. Documentar en la tabla de paleta, escala o botones de este archivo.
3. Si un asset no puede usar variables CSS, duplicar el hex y listarlo en **Excepciones**.

Las primeras líneas de `globals.css` son el sello de Hallmark (decisiones y críticas de la última revisión de diseño). Se pueden actualizar; no las borres sin revisar el diseño de nuevo.

Documento canónico: **`DESIGN.md`** (raíz).
