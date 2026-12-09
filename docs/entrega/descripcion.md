# Pa' llevar

Pa' llevar convierte el WhatsApp de una fonda en un mesero que toma pedidos y cobra con CoDi, sin comisión. El dueño sube una foto del menú del día, la IA lo lee y publica una imagen para los clientes. El cliente pide en lenguaje natural ("quiero 3 chilaquiles y 2 tortas"), el bot confirma el total, dice que es para llevar y manda el cobro CoDi por Pey. Al autorizarlo en su banco, recibe la confirmación y el pedido aparece pagado en el panel, con quién pidió, las conversaciones y las ventas.

El cobro usa el API de Pey así. POST /codi/pn envía la notificación al mismo número de WhatsApp. Si no llega o el cobro vence, POST /codi/qr pide el código y Pa' llevar arma la imagen del QR. El pedido solo pasa a pagado cuando llega el webhook firmado codi.pn.payment_received o codi.qr.payment_received y el monto coincide. Si ese aviso no llega, consultamos GET /transaction/{id} antes de dar el cobro por vencido. En la demo cada pedido se cobra a un centavo.
