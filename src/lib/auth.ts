import { redirect } from "next/navigation";
import { adminDb } from "@/lib/db/admin";
import { serverDb } from "@/lib/db/server";

export type PanelSession = { userId: string; restaurant: { id: string; name: string } };

/** The signed-in user, or /login. */
export async function requireUser(): Promise<{ userId: string }> {
  const supabase = await serverDb();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) redirect("/login");
  return { userId: data.user.id };
}

/** The user's restaurant, if onboarding already created one. */
export async function restaurantFor(userId: string): Promise<{ id: string; name: string } | null> {
  const membership = await adminDb()
    .from("memberships")
    .select("restaurant_id")
    .eq("user_id", userId)
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (membership.error) throw new Error(`No se pudo leer tu restaurante: ${membership.error.message}`);
  if (!membership.data) return null;

  const restaurant = await adminDb()
    .from("restaurants")
    .select("id, name")
    .eq("id", membership.data.restaurant_id)
    .single();
  if (restaurant.error) throw new Error(`No se pudo leer tu restaurante: ${restaurant.error.message}`);
  return restaurant.data;
}

/**
 * The signed-in owner and their restaurant. Sends a first-time user to
 * onboarding. Every panel page and server action starts here.
 */
export async function requireRestaurant(): Promise<PanelSession> {
  const { userId } = await requireUser();
  const restaurant = await restaurantFor(userId);
  if (!restaurant) redirect("/onboarding");
  return { userId, restaurant };
}
