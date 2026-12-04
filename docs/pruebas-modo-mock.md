# Cómo probar el cobro sin pey

Con `PEY_MODE=mock` no se llama a `api.pey.mx` y no hace falta `PEY_API_KEY`. Sí hace falta `PEY_WEBHOOK_SECRET`: el cobro falso se confirma con un webhook firmado igual al de pey.

Detalle del flujo, el curl y el botón del panel: [para-santiago.md](para-santiago.md#cómo-probar-en-modo-mock).

Atajo:

```bash
# .env.local
PEY_MODE=mock
PEY_WEBHOOK_SECRET=whsec_...

# con el servidor corriendo, un pedido que ya tiene cobro pendiente
curl -s -X POST "http://localhost:3000/api/dev/pey/confirm" \
  -H "content-type: application/json" \
  -H "x-pey-mock-secret: $PEY_WEBHOOK_SECRET" \
  -d '{"orderId":"UUID-DEL-PEDIDO"}'
```

La respuesta `{ "result": "paid" }` es la del handler real. En **Pedidos**, el mismo camino es el botón **Simular pago CoDi**, que solo se pinta en modo mock y exige sesión del dueño de esa fonda.

`PEY_MODE=live` es el cobro de verdad. El endpoint de desarrollo responde 404.
