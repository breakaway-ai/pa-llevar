# Meta Embedded Signup (v4, coexistencia)

Cada fonda conecta **su** número de WhatsApp Business. El código abre el popup, cambia el `code` por un token de sistema, lo cifra y registra el webhook de esa WABA con `override_callback_uri`. No modifica el webhook de la app.

## 1. App de Meta

1. En [developers.facebook.com](https://developers.facebook.com/) usa la app que ya tiene el producto WhatsApp (la misma de `WHATSAPP_APP_SECRET`).
2. Facebook Login for Business → Embedded Signup Builder → crea una configuración **v4** con la variación de WhatsApp Embedded Signup. El id de esa configuración es `META_EMBEDDED_SIGNUP_CONFIG_ID`.
3. La app necesita Advanced Access de `whatsapp_business_management` y `whatsapp_business_messaging` (y `public_profile`) cuando salga de modo desarrollo. En desarrollo basta con que el dueño sea admin o tester de la app.
4. En la configuración de Facebook Login, **Allowed Domains** y **Valid OAuth Redirect URIs** deben incluir el dominio del panel (`https://TU_DOMINIO`). El SDK corre en el origen de la app, no en un redirect nuestro: el código vuelve por `FB.login`, no por una URL de callback de Google.

Variables:

```
META_APP_ID=
META_APP_SECRET=          # el mismo valor que WHATSAPP_APP_SECRET
META_EMBEDDED_SIGNUP_CONFIG_ID=
WHATSAPP_VERIFY_TOKEN=    # el que ya valida GET /api/whatsapp
WHATSAPP_GRAPH_VERSION=v25.0
APP_URL=https://TU_DOMINIO
```

`TOKEN_ENCRYPTION_KEY` es opcional. Si la omites, el cifrado usa `META_APP_SECRET`. Rotar ese secreto sin una llave propia deja los tokens ilegibles: hay que reconectar.

## 2. Webhook de la app, una sola vez

En App Dashboard → WhatsApp → Configuration, el callback de la **app** puede quedarse donde ya está (o vacío mientras cada fonda usa override). No lo cambies desde código.

Suscribe estos campos del objeto WhatsApp Business Account. Suscribir un campo no cambia la URL:

- `messages` (los del cliente; ya debería estar)
- `smb_message_echoes` (lo que el dueño escribe en la app de WhatsApp Business)

Sin `smb_message_echoes` el bot no se entera de que el dueño contestó y no se pausa. `history` y `smb_app_state_sync` no hacen falta para este flujo.

El GET de verificación de nuestro override usa `WHATSAPP_VERIFY_TOKEN` y `GET /api/whatsapp`, el mismo handler de siempre.

## 3. Lo que hace el panel

En **WhatsApp** del panel, «Conectar WhatsApp» llama a `FB.login` con:

```js
{
  config_id: META_EMBEDDED_SIGNUP_CONFIG_ID,
  response_type: "code",
  override_default_response_type: true,
  extras: {
    setup: {},
    featureType: "whatsapp_business_app_onboarding",
    sessionInfoVersion: "3"
  }
}
```

`featureType` es lo que muestra «conectar el WhatsApp Business que ya tienes». No se envía `extras.version`: en v4 la versión sale de la configuración del Builder. v2 y v3 quedaron deprecados el 15 de octubre de 2026.

El servidor, en este orden:

1. `GET /oauth/access_token` con `client_id`, `client_secret` y `code`.
2. Si el popup no mandó `waba_id`, lo saca de `debug_token`.
3. `GET /{waba-id}/phone_numbers`. En coexistencia el evento `FINISH_WHATSAPP_BUSINESS_APP_ONBOARDING` a veces no trae `phone_number_id`.
4. Guarda el token cifrado **antes** de registrar el webhook, porque el `code` es de un solo uso.
5. `POST /{waba-id}/subscribed_apps` sin cuerpo (suscribe la app a esa WABA).
6. El mismo endpoint con `{ override_callback_uri, verify_token }` para que los avisos de esa fonda lleguen a `{APP_URL}/api/whatsapp`.

No se llama `POST /{app-id}/subscriptions` ni `POST /{phone-number-id}/register`. Registrar el número lo saca de la app de WhatsApp Business.

Si el paso 5 o 6 falla, el número ya quedó guardado y el panel muestra **Reintentar webhook**.

## 4. Probar la pausa

1. Conecta un número de prueba que ya esté en la app de WhatsApp Business (versión 2.24.17 o mayor) y confirma el paso en el celular.
2. Escribe al número como cliente. El bot contesta.
3. Contesta desde la app de WhatsApp Business. Llega un `smb_message_echoes`, el hilo muestra «Tú» y el chat queda en pausa (30 minutos, o `BOT_PAUSE_MINUTES`).
4. El siguiente mensaje del cliente se guarda y el bot no responde. **Reanudar bot** lo vuelve a prender antes de tiempo. **Pausar bot** lo apaga aunque nadie haya contestado desde el celular.

Los mensajes salientes usan el token de esa fonda. Una fonda sin fila en `whatsapp_credentials` sigue usando `WHATSAPP_TOKEN`, que es el modo de un solo número del MVP.
