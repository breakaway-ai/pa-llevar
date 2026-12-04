import { adminDb } from "@/lib/db/admin";

export type WhatsAppStatus = {
  phoneNumberId: string | null;
  wabaId: string | null;
  displayPhone: string | null;
  connectedAt: string | null;
  webhookAt: string | null;
  webhookError: string | null;
};

/** Public connection state. The access token is never selected. */
export async function whatsappStatus(restaurantId: string): Promise<WhatsAppStatus> {
  const db = adminDb();
  const [restaurant, credential] = await Promise.all([
    db
      .from("restaurants")
      .select("wa_phone_number_id, wa_waba_id, wa_display_phone, wa_connected_at")
      .eq("id", restaurantId)
      .single(),
    db
      .from("whatsapp_credentials")
      .select("webhook_override_at, webhook_error")
      .eq("restaurant_id", restaurantId)
      .maybeSingle(),
  ]);
  if (restaurant.error) throw new Error(`No se pudo leer WhatsApp: ${restaurant.error.message}`);
  if (credential.error) throw new Error(`No se pudo leer WhatsApp: ${credential.error.message}`);

  return {
    phoneNumberId: restaurant.data.wa_phone_number_id,
    wabaId: restaurant.data.wa_waba_id,
    displayPhone: restaurant.data.wa_display_phone,
    connectedAt: restaurant.data.wa_connected_at,
    webhookAt: credential.data?.webhook_override_at ?? null,
    webhookError: credential.data?.webhook_error ?? null,
  };
}
