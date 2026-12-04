# Google OAuth en Supabase

El código ya llama a `signInWithOAuth({ provider: "google" })` y cambia el código en `GET /auth/callback`. Falta crear el cliente en Google y prenderlo en Supabase. Sin eso, el botón «Continuar con Google» abre un error de proveedor.

El correo y la contraseña no se tocan. Un usuario de la demo que ya tiene `memberships` entra igual que antes. Un usuario nuevo, de Google o de correo, cae en `/onboarding` y ahí se crea su fonda.

## 1. Cliente en Google Cloud

1. En [Google Cloud Console](https://console.cloud.google.com/apis/credentials) crea un **OAuth client ID** de tipo **Web application**.
2. En **Authorized JavaScript origins** agrega el origen del panel, sin path:
   - `http://localhost:3000` para local
   - `https://TU_DOMINIO` para el deploy
3. En **Authorized redirect URIs** agrega la callback de Supabase, no la de la app:
   - `https://TU_PROYECTO.supabase.co/auth/v1/callback`
4. Copia el Client ID y el Client Secret.

Si la pantalla de consentimiento está en «Testing», agrega los correos del jurado como test users o publícala. Si no, Google rechaza a cualquiera que no esté en la lista.

## 2. Proveedor en Supabase

1. Authentication → Sign In / Providers → **Google**. Actívalo y pega el Client ID y el Client Secret.
2. Authentication → URL Configuration:
   - **Site URL**: `https://TU_DOMINIO` (en local, `http://localhost:3000`).
   - **Redirect URLs**: `https://TU_DOMINIO/auth/callback` y `http://localhost:3000/auth/callback`.
3. El `redirectTo` del botón es `{origen}/auth/callback`. Si esa URL no está en la lista, Supabase la rechaza.

No hace falta un trigger SQL. Al volver, `/auth/callback` mira `memberships`. Si no hay fila, manda a `/onboarding`, que inserta `restaurants` y `memberships` con la service role.

## 3. Probar

1. Entra a `/login` → Continuar con Google.
2. La primera vez debes ver «Tu fonda». Escribe el nombre y entra a Pedidos.
3. Cierra sesión y vuelve a entrar: ya no pide el nombre, abre Pedidos de esa fonda.
4. Un usuario creado a mano en Authentication, sin membership, también pasa por onboarding. Si ya tenía membership, no.
