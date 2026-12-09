"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireRestaurant } from "@/lib/auth";
import { isDemoAccount } from "@/lib/demo-account";
import { serverDb } from "@/lib/db/server";
import { encryptSecret, decryptSecret } from "@/lib/crypto/secret";
import { adminDb } from "@/lib/db/admin";
import { requireMetaSignup, whatsAppGraphVersion } from "@/lib/env";
import {
  exchangeEmbeddedSignupCode,
  listPhoneNumbers,
  MetaError,
  subscribeWabaWebhook,
  subscriptionAlreadyGone,
  unsubscribeWabaApp,
  wabaIdFromToken,
} from "@/lib/whatsapp/connect";

export type ConnectResult = { ok: true; warning?: string } | { ok: false; error: string };

const UNIQUE_VIOLATION = "23505";

function message(err: unknown): string {
  if (err instanceof MetaError) return err.message;
  if (err instanceof Error) return err.message;
  return "No se pudo conectar WhatsApp";
}

async function rememberWebhook(restaurantId: string, error: string | null): Promise<void> {
  const { error: updateError } = await adminDb()
    .from("whatsapp_credentials")
    .update({
      webhook_error: error,
      webhook_override_at: error ? null : new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("restaurant_id", restaurantId);
  if (updateError) throw new Error(updateError.message);
}

/** Saves the business token, then registers this WABA's webhook override. */
export async function completeEmbeddedSignup(input: {
  code: string;
  wabaId?: string;
  phoneNumberId?: string;
}): Promise<ConnectResult> {
  const { restaurant } = await requireRestaurant();
  const supabase = await serverDb();
  const { data } = await supabase.auth.getUser();
  if (isDemoAccount(data.user?.email)) {
    return { ok: false, error: "En la cuenta de demostración el WhatsApp se queda como está." };
  }
  if (!input.code) return { ok: false, error: "Faltó el código de Meta. Intenta conectar de nuevo." };

  let config: ReturnType<typeof requireMetaSignup>;
  try {
    config = requireMetaSignup();
  } catch (err) {
    return { ok: false, error: message(err) };
  }

  try {
    const { accessToken } = await exchangeEmbeddedSignupCode(input.code, config);
    const hinted = input.wabaId && /^[0-9]+$/.test(input.wabaId) ? input.wabaId : null;
    const wabaId = hinted ?? (await wabaIdFromToken(accessToken, config));
    if (!wabaId) {
      return { ok: false, error: "Meta no indicó la cuenta de WhatsApp. Intenta conectar de nuevo." };
    }
    const numbers = await listPhoneNumbers(wabaId, accessToken, config.graphVersion);
    const phone = numbers.find((item) => item.id === input.phoneNumberId) ?? numbers[0];
    if (!phone) return { ok: false, error: "Esa cuenta no tiene un número de WhatsApp." };

    const db = adminDb();
    const updated = await db
      .from("restaurants")
      .update({
        wa_phone_number_id: phone.id,
        wa_waba_id: wabaId,
        wa_display_phone: phone.displayPhone,
        wa_connected_at: new Date().toISOString(),
      })
      .eq("id", restaurant.id);
    if (updated.error) {
      if (updated.error.code === UNIQUE_VIOLATION) {
        return { ok: false, error: "Ese número ya está conectado a otra fonda." };
      }
      throw new Error(updated.error.message);
    }

    const saved = await db.from("whatsapp_credentials").upsert(
      {
        restaurant_id: restaurant.id,
        access_token: encryptSecret(accessToken),
        updated_at: new Date().toISOString(),
        webhook_error: null,
        webhook_override_at: null,
      },
      { onConflict: "restaurant_id" },
    );
    if (saved.error) throw new Error(saved.error.message);

    try {
      await subscribeWabaWebhook({
        wabaId,
        token: accessToken,
        graphVersion: config.graphVersion,
        callbackUrl: `${config.appUrl}/api/whatsapp`,
        verifyToken: config.verifyToken,
      });
      await rememberWebhook(restaurant.id, null);
    } catch (err) {
      const warning = message(err);
      await rememberWebhook(restaurant.id, warning);
      revalidatePath("/whatsapp");
      return { ok: true, warning: `El número quedó guardado, pero el webhook no se registró: ${warning}` };
    }

    revalidatePath("/whatsapp");
    return { ok: true };
  } catch (err) {
    console.error("[whatsapp] no se pudo conectar el número", err);
    return { ok: false, error: message(err) };
  }
}

/** Registers the per-WABA webhook again, using the token already stored. */
export async function retryWebhook(): Promise<ConnectResult> {
  const { restaurant } = await requireRestaurant();
  let config: ReturnType<typeof requireMetaSignup>;
  try {
    config = requireMetaSignup();
  } catch (err) {
    return { ok: false, error: message(err) };
  }

  const db = adminDb();
  const [restaurantRow, credential] = await Promise.all([
    db.from("restaurants").select("wa_waba_id").eq("id", restaurant.id).maybeSingle(),
    db.from("whatsapp_credentials").select("access_token").eq("restaurant_id", restaurant.id).maybeSingle(),
  ]);
  if (restaurantRow.error || credential.error) return { ok: false, error: "No se pudo leer la conexión" };
  if (!restaurantRow.data?.wa_waba_id || !credential.data?.access_token) {
    return { ok: false, error: "Esta fonda todavía no tiene un número conectado." };
  }

  try {
    await subscribeWabaWebhook({
      wabaId: restaurantRow.data.wa_waba_id,
      token: decryptSecret(credential.data.access_token),
      graphVersion: config.graphVersion,
      callbackUrl: `${config.appUrl}/api/whatsapp`,
      verifyToken: config.verifyToken,
    });
    await rememberWebhook(restaurant.id, null);
  } catch (err) {
    const warning = message(err);
    await rememberWebhook(restaurant.id, warning).catch(() => {});
    revalidatePath("/whatsapp");
    return { ok: false, error: warning };
  }
  revalidatePath("/whatsapp");
  return { ok: true };
}

function withoutSecret(text: string, secret: string): string {
  const clean = secret ? text.split(secret).join("").trim() : text.trim();
  return clean || "No se pudo avisar a Meta";
}

/**
 * Drops this fonda’s WhatsApp link: unsubscribe the WABA,
 * then delete the token and the number. Chats and orders stay. The phone is
 * not deregistered, and the app-level webhook is not touched. A Meta failure
 * still clears the local link so the number is not stuck.
 */
export async function disconnectWhatsApp(): Promise<ConnectResult> {
  const { restaurant } = await requireRestaurant();
  const supabase = await serverDb();
  const { data } = await supabase.auth.getUser();
  if (isDemoAccount(data.user?.email)) {
    return { ok: false, error: "En la cuenta de demostración el WhatsApp se queda conectado." };
  }
  const db = adminDb();
  const [restaurantRow, credential] = await Promise.all([
    db
      .from("restaurants")
      .select("wa_waba_id, wa_phone_number_id")
      .eq("id", restaurant.id)
      .maybeSingle(),
    db.from("whatsapp_credentials").select("access_token").eq("restaurant_id", restaurant.id).maybeSingle(),
  ]);
  if (restaurantRow.error || credential.error) return { ok: false, error: "No se pudo leer la conexión" };
  const wabaId = restaurantRow.data?.wa_waba_id ?? null;
  const phoneId = restaurantRow.data?.wa_phone_number_id ?? null;
  const stored = credential.data?.access_token ?? null;
  if (!wabaId && !phoneId && !stored) return { ok: false, error: "Esta fonda no tiene un número conectado." };

  let partial = false;
  if (wabaId && stored) {
    let token = "";
    try {
      token = decryptSecret(stored);
      await unsubscribeWabaApp({ wabaId, token, graphVersion: whatsAppGraphVersion() });
    } catch (err) {
      if (!subscriptionAlreadyGone(message(err))) {
        partial = true;
        console.error("[whatsapp] no se pudo quitar la suscripción", withoutSecret(message(err), token));
      }
    }
  } else if (wabaId) {
    partial = true;
  }

  const removed = await db.from("whatsapp_credentials").delete().eq("restaurant_id", restaurant.id);
  if (removed.error) return { ok: false, error: "No se pudo borrar el token de WhatsApp" };
  const cleared = await db
    .from("restaurants")
    .update({
      wa_phone_number_id: null,
      wa_waba_id: null,
      wa_display_phone: null,
      wa_connected_at: null,
    })
    .eq("id", restaurant.id);
  if (cleared.error) return { ok: false, error: "No se pudo soltar el número" };

  revalidatePath("/whatsapp");
  revalidatePath("/ajustes");
  redirect(partial ? "/whatsapp?desconectado=parcial" : "/whatsapp?desconectado=1");
}
