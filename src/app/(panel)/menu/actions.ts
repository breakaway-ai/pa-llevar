"use server";

import { revalidatePath } from "next/cache";
import { requireRestaurant } from "@/lib/auth";
import { menuPanel } from "@/lib/menu";

export type ActionResult = { ok: true } | { ok: false; error: string };

const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
type PhotoType = (typeof PHOTO_TYPES)[number];

/** Runs a panel operation for the signed-in owner and reports failures as text the UI can show. */
async function run(work: (restaurantId: string) => Promise<unknown>): Promise<ActionResult> {
  const { restaurant } = await requireRestaurant();
  try {
    await work(restaurant.id);
  } catch (err) {
    console.error("[panel/menu]", err);
    return { ok: false, error: err instanceof Error ? err.message : "Algo salió mal" };
  }
  revalidatePath("/menu");
  return { ok: true };
}

export async function uploadMenuPhoto(formData: FormData): Promise<ActionResult> {
  return run(async (restaurantId) => {
    const file = formData.get("photo");
    if (!(file instanceof File) || file.size === 0) throw new Error("Elige una foto del menú");
    if (!PHOTO_TYPES.includes(file.type as PhotoType)) throw new Error("La foto debe ser JPG, PNG o WebP");
    const base64 = Buffer.from(await file.arrayBuffer()).toString("base64");
    await menuPanel().uploadPhoto(restaurantId, { base64, mediaType: file.type as PhotoType });
  });
}

export async function startBlankMenu(): Promise<ActionResult> {
  return run((restaurantId) => menuPanel().startBlank(restaurantId));
}

export async function saveDish(input: {
  dishId?: string;
  menuId?: string;
  name: string;
  description?: string;
  category?: string;
  emoji?: string;
  pesos: number;
}): Promise<ActionResult> {
  return run((restaurantId) =>
    menuPanel().saveDish(restaurantId, {
      dishId: input.dishId,
      menuId: input.menuId,
      name: input.name,
      description: input.description,
      category: input.category,
      emoji: input.emoji,
      priceCents: Math.round(Number(input.pesos) * 100),
    }),
  );
}

export async function toggleAvailable(dishId: string): Promise<ActionResult> {
  return run((restaurantId) => menuPanel().toggleAvailable(restaurantId, dishId));
}

export async function removeDish(dishId: string): Promise<ActionResult> {
  return run((restaurantId) => menuPanel().removeDish(restaurantId, dishId));
}

export async function publish(menuId: string): Promise<ActionResult> {
  return run((restaurantId) => menuPanel().publish(restaurantId, menuId));
}

export async function discardMenu(): Promise<ActionResult> {
  return run((restaurantId) => menuPanel().discard(restaurantId));
}
