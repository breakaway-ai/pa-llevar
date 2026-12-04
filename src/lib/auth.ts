import { redirect } from "next/navigation";
import { adminDb } from "@/lib/db/admin";
import { serverDb } from "@/lib/db/server";

export type PanelSession = { userId: string; restaurant: { id: string; name: string } };

/**
 * The signed-in owner and their restaurant. Redirects to /login without a
 * session. Every panel page and server action starts here.
 */
export async function requireRestaurant(): Promise<PanelSession> {
  const supabase = await serverDb();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) redirect("/login");

  // The user id is verified above, so the membership can be read with the service role.
  const membership = await adminDb()
    .from("memberships")
    .select("restaurant_id")
    .eq("user_id", data.user.id)
    .order("created_at")
    .limit(1)
    .maybeSingle();
  if (membership.error) throw new Error(`No se pudo leer tu restaurante: ${membership.error.message}`);
  if (!membership.data) throw new Error("Tu usuario no está ligado a ningún restaurante");

  const restaurant = await adminDb()
    .from("restaurants")
    .select("id, name")
    .eq("id", membership.data.restaurant_id)
    .single();
  if (restaurant.error) throw new Error(`No se pudo leer tu restaurante: ${restaurant.error.message}`);
  return { userId: data.user.id, restaurant: restaurant.data };
}
