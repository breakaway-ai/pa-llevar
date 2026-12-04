# Pa' llevar

**Tu fonda toma pedidos y cobra sola por WhatsApp.**

## El problema

En una fonda, a la hora de la comida la misma persona cocina, sirve, contesta el WhatsApp y cobra. Los pedidos por mensaje se pierden, cobrar por transferencia obliga a pedir comprobante y revisar el banco con las manos ocupadas, y las terminales y las apps de reparto cobran comisión sobre un menú de 85 pesos. La mayoría termina cobrando solo en efectivo.

## Qué hace

Pa' llevar es un mesero y cajero con inteligencia artificial que vive en el WhatsApp de la fonda.

1. **La dueña sube una foto del menú del día** (el pizarrón o la hoja escrita a mano). La IA lee platillos y precios, ella los corrige y publica.
2. **El cliente pide como siempre**: "dos de chilaquiles verdes y un agua, para llevar". El bot entiende lenguaje natural, resuelve dudas del menú, arma el pedido, pregunta si es en mesa o para llevar y confirma el total.
3. **El cliente paga con CoDi**. Al confirmar, le llega la solicitud de cobro a la app de su banco, directo a su número de celular. La autoriza y listo. Sin CLABE ni comprobante.
4. **La cocina ve el pedido pagado**. En el panel, el pedido cambia a "Pagado" con un sonido, en tiempo real. El bot le confirma al cliente y le da su número de pedido.

El panel web, pensado para el celular, incluye además las conversaciones, las ventas, los platillos más vendidos y el historial por cliente.

## Cómo usa el API de pey

El cobro CoDi es el centro del producto, no un botón al final.

- **`POST /codi/pn` (notificación push)**: es el camino principal. El número de WhatsApp del cliente es el mismo número al que se le envía el cobro, así que pagar no requiere salir de la conversación más que para autorizar en el banco.
- **`POST /codi/qr`**: es el respaldo. Si el cliente no tiene su número ligado a CoDi o el cobro vence, el bot genera un QR con `generateImage` y lo manda como imagen por WhatsApp.
- **Webhooks `codi.pn.payment_received` y `codi.qr.payment_received`**: verificamos la firma (Standard Webhooks), descartamos duplicados, validamos el monto contra el cobro y solo entonces marcamos el pedido como pagado, avisamos al cliente y a la cocina.
- **`GET /transaction/{id}`**: cuando un cobro push llega a su vencimiento sin webhook, consultamos su estatus antes de darlo por vencido, para no perder un pago por un aviso que no llegó.

## Por qué importa

CoDi es gratis e instantáneo, pero casi nadie lo usa porque nadie se lo pide. Pa' llevar pone el cobro CoDi en el canal que la fonda y sus clientes ya usan todos los días. La fonda no instala nada, no paga comisión y recibe su dinero al momento. El cliente no descarga otra app.

En la demo pública cada pedido se cobra a un centavo para que cualquiera pueda probarlo.
