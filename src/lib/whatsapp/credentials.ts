import { adminDb } from "@/lib/db/admin";
import { decryptSecret } from "@/lib/crypto/secret";
import { requireWhatsAppToken } from "@/lib/env";

/**
 * Token for sending on this phone number. A restaurant that connected its own
 * number uses the stored token; the legacy single-number setup falls back to
 * WHATSAPP_TOKEN.
 */
export async function accessTokenFor(phoneNumberId: string): Promise<string> {
  const db = adminDb();
  const restaurant = await db
    .from("restaurants")
    .select("id")
    .eq("wa_phone_number_id", phoneNumberId)
    .maybeSingle();
  if (restaurant.error) throw new Error(`No se pudo buscar el número de WhatsApp: ${restaurant.error.message}`);
  if (restaurant.data) {
    const credential = await db
      .from("whatsapp_credentials")
      .select("access_token")
      .eq("restaurant_id", restaurant.data.id)
      .maybeSingle();
    if (credential.error) throw new Error(`No se pudo leer el token de WhatsApp: ${credential.error.message}`);
    if (credential.data?.access_token) return decryptSecret(credential.data.access_token);
  }
  return requireWhatsAppToken();
}
