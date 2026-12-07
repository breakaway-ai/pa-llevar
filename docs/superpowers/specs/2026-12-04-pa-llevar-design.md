# Pa' llevar: diseño

Nota de construcción del 4 de diciembre de 2026. El comportamiento vigente está en el código y en el README. Este archivo no es la documentación del producto.

Fecha: 2026-12-04.

## Intención

Plataforma para fonditas y restaurantes pequeños de México cuyo menú cambia cada día. El restaurante tiene un bot de WhatsApp que atiende a sus clientes y cobra con CoDi a través del API de pey, y un panel web para el dueño. Se presenta al Hackatón México 2026 (entrega 12 de diciembre de 2026, 23:59, hora de CDMX). El MVP debe quedar listo el domingo 6 de diciembre.

Criterios del jurado: uso de CoDi y del API de pey 30%, impacto 25%, ejecución técnica 15%, experiencia 15%, originalidad 15%.

## Metas

- Recorrido completo demostrable: foto del menú, pedido por WhatsApp, cobro CoDi autorizado, pedido pagado en el panel.
- El cobro llega por notificación CoDi al mismo número desde el que escribe el cliente, sin escanear ni teclear nada.
- Demo pública que el jurado pueda probar con su propio banco.

## No metas

Entrega a domicilio, facturación, propinas, pago con tarjeta, reembolsos automáticos, inventario, varias sucursales, apps móviles, notas de voz.

## Anti metas

- Que la IA invente platillos, precios o totales.
- Que un pedido se marque pagado sin aviso verificado de pey, o que se confirme dos veces.
- Cobrar a favor de una cuenta que no sea del titular de las credenciales (prohibido por los términos de pey).
- Llaves en el repositorio o en código del cliente.

## Decisiones de Santiago

- Nombre: Pa' llevar. Equipo: Santiago y Claude.
- Stack: Next.js en Vercel y Supabase. WhatsApp Cloud API de Meta. Claude como modelo.
- Un restaurante en la demo, con datos preparados para varios.
- Siempre se paga antes de preparar.
- Pedido sin pagar: el cobro vence a los 6 minutos y el pedido queda sin pagar. Sin reintento automático.
- Sin código previo.

## Flujo del dueño

1. Sube una foto del menú (pizarrón, hoja a mano).
2. La IA extrae platillos, precios y descripciones. El dueño revisa y corrige.
3. Publica. Se genera una imagen atractiva del menú del día.
4. Puede marcar un platillo como agotado en cualquier momento.

## Flujo del cliente

1. Escribe al WhatsApp del restaurante.
2. Recibe la imagen del menú del día.
3. Pide en lenguaje natural ("quiero 3 chilaquiles y 2 tortas, mesa 4" o "para llevar").
4. El bot confirma pedido y total.
5. El cliente confirma y recibe la notificación CoDi de su banco.
6. Al autorizar, el bot confirma que el pago se recibió y que el pedido está en preparación.

## Panel

- Pedidos en tiempo real: qué, quién, mesa o para llevar, monto, estado del pago.
- Aviso sonoro de cada pedido pagado.
- Conversaciones del bot, en solo lectura.
- Ventas del día y de los últimos 7 días, platillos más vendidos.
- Clientes con su historial de pedidos.
- Menú del día: subir foto, editar, publicar, agotado.

## Enfoques considerados

1. **Agente con herramientas y servidor que calcula (elegido).** El modelo conversa y llama herramientas; el servidor valida platillos y calcula totales. Evita precios inventados.
2. Flujo rígido de botones de WhatsApp. Más predecible, pero pierde el pedido en lenguaje natural, que es lo que pide el producto.
3. El modelo arma el pedido y el total en texto libre. Más rápido de hacer, pero puede equivocarse en el dinero.

Imagen del menú: plantilla renderizada con el texto real (elegido por Claude) en lugar de un modelo de imagen, porque los modelos de imagen escriben mal los precios. La IA aporta descripciones cortas y un emoji por platillo.

## Decisiones de Claude (pendientes de objeción)

- Supabase Auth con correo y contraseña; un usuario de prueba para el jurado.
- Dinero en centavos enteros.
- Modo demo: variable `DEMO_CHARGE_CENTS`; si existe, cada cobro es por ese monto y el concepto y el bot lo dicen.
- QR CoDi de respaldo cuando el cliente lo pide o el número no es mexicano.
- Vencimiento sin cron: se concilia al listar pedidos y al llegar un mensaje.
- Mensajes que no son texto (audio, imagen, sticker) reciben una respuesta fija.

## API de pey usada

`POST /codi/pn`, `POST /codi/qr`, `GET /transaction/{id}`, webhooks `codi.pn.payment_received` y `codi.qr.payment_received` firmados con Standard Webhooks. Referencia completa en `/mnt/project-files/CODI.md`.
