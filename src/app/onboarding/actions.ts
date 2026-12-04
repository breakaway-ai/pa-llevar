"use server";

import { redirect } from "next/navigation";
import { requireUser, restaurantFor } from "@/lib/auth";
import { adminDb } from "@/lib/db/admin";

export type OnboardingResult = { error: string };

/** Creates the restaurant and the owner's membership the first time they sign in. */
export async function createRestaurant(formData: FormData): Promise<OnboardingResult | void> {
  const { userId } = await requireUser();
  if (await restaurantFor(userId)) redirect("/pedidos");

  const name = String(formData.get("name") ?? "").trim();
  if (name.length < 2 || name.length > 80) {
    return { error: "Escribe el nombre de la fonda, de 2 a 80 caracteres." };
  }

  const db = adminDb();
  const restaurant = await db.from("restaurants").insert({ name }).select("id").single();
  if (restaurant.error || !restaurant.data) {
    return { error: "No se pudo crear la fonda. Intenta de nuevo." };
  }

  const membership = await db.from("memberships").insert({
    user_id: userId,
    restaurant_id: restaurant.data.id,
  });
  if (membership.error) {
    await db.from("restaurants").delete().eq("id", restaurant.data.id);
    return { error: "No se pudo ligar tu usuario a la fonda. Intenta de nuevo." };
  }

  redirect("/pedidos");
}
