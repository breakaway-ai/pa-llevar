# Instrucciones para probar Pa' llevar

Tiempo estimado: 5 minutos. Costo: un centavo por pedido (modo demostración).

## Lo que necesitas

- Un celular con WhatsApp.
- La app de un banco mexicano con CoDi activado en ese mismo número (BBVA, Banorte, Santander, Citibanamex, HSBC, Nu, etc.). Para activarlo: en la app de tu banco busca "CoDi" y registra tu dispositivo.
- Un navegador para ver el panel de la fonda.

Datos de acceso:

- Demo pública: https://pa-llevar-five.vercel.app
- WhatsApp del bot: el número se entrega al enviar el proyecto, solo para el jurado.
- Panel: https://pa-llevar-five.vercel.app/login
- Usuario y contraseña de prueba: se entregan al enviar el proyecto, solo para el jurado. No están en este repositorio.

## 1. Abre el panel (la vista de la fonda)

1. Entra a https://pa-llevar-five.vercel.app/login con el usuario de prueba.
2. Llegas a **Pedidos**.
3. Deja esta pestaña abierta. Lo ideal es verla en una computadora mientras pides desde el celular.

## 2. Haz un pedido por WhatsApp (la vista del cliente)

1. Escríbele al bot: **"Hola, ¿qué hay de comer hoy?"**. Te responde con el menú del día.
2. Pide con tus palabras, por ejemplo: **"Quiero dos chilaquiles verdes y un agua de jamaica"**.
3. El bot repite el pedido, para llevar, con el total, y te dice quién cobra: el nombre del titular y la CLABE terminación. También te dice que el cobro de demostración es de **$0.01**. Contesta **"sí"**.

Puedes probar que entiende lenguaje natural: cambia de opinión ("mejor quita el agua"), pregunta ("¿qué lleva la torta?") o pide algo que no está en el menú.

## 3. Paga con CoDi

1. Al confirmar, llega una **notificación de cobro CoDi** a la app de tu banco por **$0.01**. El concepto dice "DEMO" y el número de pedido. El dinero entra a la CLABE de la fonda, la que el bot te nombró.
2. Ábrela y autoriza el pago.
3. En unos segundos el bot te escribe **"✅ Pago recibido"** con tu número de pedido.

**Si no te llega la notificación** (tu número no está ligado a CoDi o tu banco tarda): escribe **"mándame el QR"**. El bot envía un código QR CoDi. La imagen dice quién cobra y que el cobro de demostración es de $0.01. Escanéalo desde la app de tu banco, o desde otro celular.

El cobro vence a los 6 minutos. Si vence, el bot te lo dice y puedes volver a confirmar.

Si en **Ajustes** la CLABE todavía está en validación, el bot no manda cobro ni QR. Confirma el pedido y te dice que lo pagas en la caja al recoger. En el panel ese pedido sale como **En caja**, con el botón **Cobrado en efectivo**.

## 4. Mira qué pasó en el panel

- **Pedidos**: tu pedido apareció como "Esperando pago" y cambió a **"Pagado"** sin recargar la página. Toca **"Marcar entregado"**.
- **Chats**: la conversación completa entre tú y el bot.
- **Ventas**: el total cobrado hoy, ticket promedio y platillos más vendidos. Cambia a "Últimos 7 días".
- **Clientes**: tu número con sus pedidos y lo gastado.

## 5. Prueba el menú con foto (opcional)

1. En **Menú**, toca **"Subir otra foto del menú"** y toma una foto de cualquier menú escrito (una hoja a mano sirve).
2. En unos segundos aparecen los platillos y precios que leyó la IA. Corrige lo que quieras, marca alguno como "Agotado".
3. Toca **"Publicar menú de hoy"**. Abajo ves la imagen que el bot manda a los clientes.
4. Vuelve a preguntarle al bot qué hay de comer: ya responde con el menú nuevo.

Nota: el panel de prueba es compartido por todo el jurado, así que el menú puede haber cambiado desde la última vez que lo viste.

## Qué revisar del uso de CoDi

- El cobro se genera con `POST /codi/pn` al número de WhatsApp del cliente, y con `POST /codi/qr` como respaldo. Siempre lleva el `bankAccountId` de la CLABE de la fonda. Sin estado `ACTIVE` no se crea el cobro: el pedido se paga en la caja.
- Antes de cobrar, el cliente ve el nombre de quien recibe, los últimos 4 de la CLABE y que el cobro de demostración es de $0.01.
- El pedido solo se marca pagado cuando llega el webhook firmado de pey (`codi.pn.payment_received` o `codi.qr.payment_received`) y el monto coincide, o cuando la fonda marca un pedido de caja como cobrado en efectivo.
- Un pago duplicado o un webhook repetido no cambia nada.
- Si el webhook no llega, el sistema consulta `GET /transaction/{id}` antes de vencer el cobro.

## Problemas comunes

| Qué pasa | Qué hacer |
| --- | --- |
| El bot no contesta | Espera 10 segundos y vuelve a escribir. Solo entiende mensajes de texto. |
| No llega el cobro al banco | Revisa que CoDi esté activado en tu app, o pide el QR. |
| "Todavía no hay menú de hoy" | Entra al panel, sección Menú, y toca "Publicar menú de hoy". |
| Mi número no es de México | El cobro push necesita un celular mexicano de 10 dígitos. Pide el QR. |

## Correr el código (opcional)

```bash
npm install
npm test          # pruebas unitarias
npm run typecheck
npm run build
```

Las variables de entorno necesarias están en `.env.example`. El esquema de la base está en `supabase/migrations/`.
