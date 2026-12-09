import { adminDb } from "@/lib/db/admin";
import type { DishRow, MenuRow } from "@/lib/db/types";
import { calendarDay } from "@/lib/domain/time";
import type { EditableDish, Menu, MenuRepo } from "./repo";

const BUCKET = "menus";

function fail(what: string, error: { message: string }): never {
  throw new Error(`${what}: ${error.message}`);
}

function toMenu(row: MenuRow): Menu {
  return {
    id: row.id,
    restaurantId: row.restaurant_id,
    businessDay: calendarDay(row.business_day),
    status: row.status,
    imageUrl: row.image_url,
  };
}

function toDish(row: DishRow): EditableDish {
  return {
    id: row.id,
    menuId: row.menu_id,
    name: row.name,
    description: row.description,
    emoji: row.emoji,
    category: row.category,
    priceCents: row.price_cents,
    available: row.available,
  };
}

/** Supabase-backed storage for the menu service. Uses the service role. */
export function supabaseMenuRepo(): MenuRepo {
  const db = adminDb();

  async function getMenu(menuId: string): Promise<Menu | null> {
    const { data, error } = await db.from("menus").select("*").eq("id", menuId).maybeSingle();
    if (error) fail("No se pudo leer el menú", error);
    return data ? toMenu(data) : null;
  }

  return {
    getMenu,

    async createMenu(p) {
      const menu = await db
        .from("menus")
        .insert({ restaurant_id: p.restaurantId, business_day: p.businessDay, photo_path: p.photoPath })
        .select("id")
        .single();
      if (menu.error) fail("No se pudo crear el menú", menu.error);
      if (p.dishes.length === 0) return { menuId: menu.data.id };
      const dishes = await db.from("dishes").insert(
        p.dishes.map((d, position) => ({
          menu_id: menu.data.id,
          name: d.name,
          description: d.description,
          emoji: d.emoji,
          category: d.category,
          price_cents: d.priceCents,
          position,
        })),
      );
      if (dishes.error) fail("No se pudieron guardar los platillos", dishes.error);
      return { menuId: menu.data.id };
    },

    async menuOfDish(dishId) {
      const { data, error } = await db.from("dishes").select("menu_id").eq("id", dishId).maybeSingle();
      if (error) fail("No se pudo leer el platillo", error);
      return data ? getMenu(data.menu_id) : null;
    },

    async getDish(dishId) {
      const { data, error } = await db.from("dishes").select("*").eq("id", dishId).maybeSingle();
      if (error) fail("No se pudo leer el platillo", error);
      return data ? toDish(data) : null;
    },

    async latestMenu(restaurantId) {
      const menu = await db
        .from("menus")
        .select("*")
        .eq("restaurant_id", restaurantId)
        .neq("status", "archived")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (menu.error) fail("No se pudo leer el menú", menu.error);
      if (!menu.data) return null;
      const dishes = await db.from("dishes").select("*").eq("menu_id", menu.data.id).order("position");
      if (dishes.error) fail("No se pudieron leer los platillos", dishes.error);
      return { menu: toMenu(menu.data), dishes: dishes.data.map(toDish) };
    },

    async countAvailableDishes(menuId) {
      const { count, error } = await db
        .from("dishes")
        .select("id", { count: "exact", head: true })
        .eq("menu_id", menuId)
        .eq("available", true);
      if (error) fail("No se pudieron contar los platillos", error);
      return count ?? 0;
    },

    async updateDish(dishId, patch) {
      const { error } = await db
        .from("dishes")
        .update({
          ...(patch.name !== undefined ? { name: patch.name } : {}),
          ...(patch.description !== undefined ? { description: patch.description } : {}),
          ...(patch.emoji !== undefined ? { emoji: patch.emoji } : {}),
          ...(patch.category !== undefined ? { category: patch.category } : {}),
          ...(patch.priceCents !== undefined ? { price_cents: patch.priceCents } : {}),
          ...(patch.available !== undefined ? { available: patch.available } : {}),
        })
        .eq("id", dishId);
      if (error) fail("No se pudo actualizar el platillo", error);
    },

    async addDish(menuId, dish) {
      const last = await db
        .from("dishes")
        .select("position")
        .eq("menu_id", menuId)
        .order("position", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (last.error) fail("No se pudieron leer los platillos", last.error);
      const { data, error } = await db
        .from("dishes")
        .insert({
          menu_id: menuId,
          name: dish.name,
          description: dish.description,
          emoji: dish.emoji,
          category: dish.category,
          price_cents: dish.priceCents,
          position: (last.data?.position ?? -1) + 1,
        })
        .select("id")
        .single();
      if (error) fail("No se pudo agregar el platillo", error);
      return { dishId: data.id };
    },

    async removeDish(dishId) {
      const { error } = await db.from("dishes").delete().eq("id", dishId);
      if (error) fail("No se pudo quitar el platillo", error);
    },

    async archiveOpen(restaurantId) {
      const { error } = await db
        .from("menus")
        .update({ status: "archived" })
        .eq("restaurant_id", restaurantId)
        .neq("status", "archived");
      if (error) fail("No se pudo borrar el menú", error);
    },

    async publish(menuId, businessDay) {
      const menu = await getMenu(menuId);
      if (!menu) throw new Error("Ese menú no existe");
      const archived = await db
        .from("menus")
        .update({ status: "archived" })
        .eq("restaurant_id", menu.restaurantId)
        .eq("status", "published")
        .neq("id", menuId);
      if (archived.error) fail("No se pudieron archivar los menús anteriores", archived.error);
      const published = await db
        .from("menus")
        .update({ status: "published", business_day: businessDay })
        .eq("id", menuId);
      if (published.error) fail("No se pudo publicar el menú", published.error);
    },

    async setImageUrl(menuId, imageUrl) {
      const { error } = await db.from("menus").update({ image_url: imageUrl }).eq("id", menuId);
      if (error) fail("No se pudo guardar la imagen del menú", error);
    },

    async uploadImage(menuId, png) {
      const path = `${menuId}.png`;
      const { error } = await db.storage.from(BUCKET).upload(path, png, { contentType: "image/png", upsert: true });
      if (error) fail("No se pudo subir la imagen del menú", error);
      // The version makes WhatsApp fetch the new file instead of a cached one.
      return `${db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl}?v=${Date.now()}`;
    },

    async publishedMenu(restaurantId, businessDay) {
      const menu = await db
        .from("menus")
        .select("id, image_url")
        .eq("restaurant_id", restaurantId)
        .eq("business_day", businessDay)
        .eq("status", "published")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (menu.error) fail("No se pudo leer el menú", menu.error);
      if (!menu.data) return null;
      const dishes = await db.from("dishes").select("*").eq("menu_id", menu.data.id).order("position");
      if (dishes.error) fail("No se pudieron leer los platillos", dishes.error);
      return {
        menuId: menu.data.id,
        imageUrl: menu.data.image_url,
        dishes: dishes.data.map((d) => ({
          id: d.id,
          name: d.name,
          description: d.description,
          priceCents: d.price_cents,
          available: d.available,
        })),
      };
    },

    async imageData(menuId) {
      const menu = await getMenu(menuId);
      if (!menu || menu.status === "archived") return null;
      const restaurant = await db.from("restaurants").select("name").eq("id", menu.restaurantId).single();
      if (restaurant.error) fail("No se pudo leer el restaurante", restaurant.error);
      const dishes = await db
        .from("dishes")
        .select("*")
        .eq("menu_id", menuId)
        .eq("available", true)
        .order("position");
      if (dishes.error) fail("No se pudieron leer los platillos", dishes.error);
      return {
        restaurantName: restaurant.data.name,
        businessDay: menu.businessDay,
        dishes: dishes.data.map((d) => ({
          name: d.name,
          emoji: d.emoji,
          category: d.category,
          priceCents: d.price_cents,
        })),
      };
    },
  };
}
