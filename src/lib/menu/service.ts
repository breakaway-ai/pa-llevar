import type { MenuForBot } from "@/lib/bot/prompt";
import { businessDay } from "@/lib/domain/time";
import type { ExtractedDish } from "./extract";
import type { DishPatch, Menu, MenuRepo } from "./repo";

export type MenuDeps = {
  repo: MenuRepo;
  /** Renders the menu image as PNG. */
  renderImage: (menuId: string) => Promise<Buffer>;
  now?: () => Date;
  /**
   * Runs work that must not hold up the owner, like redrawing the image after an edit.
   * In the app it is Next's `after()`; by default (tests) it simply waits.
   */
  defer?: (task: () => Promise<unknown>) => void | Promise<unknown>;
};

function cleanPatch(patch: DishPatch): DishPatch {
  const out: DishPatch = { ...patch };
  if (out.name !== undefined) {
    out.name = out.name.trim();
    if (!out.name) throw new Error("El platillo necesita un nombre");
  }
  if (out.priceCents !== undefined && (!Number.isInteger(out.priceCents) || out.priceCents <= 0)) {
    throw new Error("El precio debe ser mayor a cero");
  }
  if (out.description !== undefined) out.description = out.description.trim();
  if (out.emoji !== undefined) out.emoji = out.emoji.trim();
  if (out.category !== undefined) out.category = out.category.trim();
  return out;
}

export function createMenuService(deps: MenuDeps) {
  const { repo } = deps;
  const today = () => businessDay((deps.now ?? (() => new Date()))());

  /** Renders and stores the image. A menu without image still works, so failures are not fatal. */
  async function refreshImage(menuId: string): Promise<string | null> {
    let imageUrl: string | null = null;
    try {
      imageUrl = await repo.uploadImage(menuId, await deps.renderImage(menuId));
    } catch (err) {
      console.error(`[menu] no se pudo generar la imagen del menú ${menuId}`, err);
    }
    await repo.setImageUrl(menuId, imageUrl);
    return imageUrl;
  }

  // ponytail: two quick edits can redraw in parallel; the later render reads newer dishes, but uploads may land out of order. Queue per menu if that shows up.
  async function afterChange(menu: Menu): Promise<void> {
    if (menu.status !== "published") return;
    const redraw = () => refreshImage(menu.id);
    await (deps.defer ? deps.defer(redraw) : redraw());
  }

  async function createDraftMenu(
    restaurantId: string,
    photoPath: string | null,
    dishes: ExtractedDish[],
  ): Promise<{ menuId: string }> {
    return repo.createMenu({
      restaurantId,
      businessDay: today(),
      photoPath,
      dishes: dishes.map((d) => ({ ...d, ...cleanPatch(d) }) as ExtractedDish),
    });
  }

  async function updateDish(dishId: string, patch: DishPatch): Promise<void> {
    const clean = cleanPatch(patch);
    const menu = await repo.menuOfDish(dishId);
    if (!menu) throw new Error("Ese platillo ya no existe");
    await repo.updateDish(dishId, clean);
    await afterChange(menu);
  }

  async function addDish(menuId: string, dish: ExtractedDish): Promise<{ dishId: string }> {
    const clean = { ...dish, ...cleanPatch(dish) } as ExtractedDish;
    const menu = await repo.getMenu(menuId);
    if (!menu) throw new Error("Ese menú no existe");
    const created = await repo.addDish(menuId, clean);
    await afterChange(menu);
    return created;
  }

  async function removeDish(dishId: string): Promise<void> {
    const menu = await repo.menuOfDish(dishId);
    if (!menu) return;
    await repo.removeDish(dishId);
    await afterChange(menu);
  }

  /** Makes this the restaurant's menu of today and builds the image customers receive. */
  async function publishMenu(menuId: string): Promise<{ imageUrl: string | null }> {
    const menu = await repo.getMenu(menuId);
    if (!menu) throw new Error("Ese menú no existe");
    if ((await repo.countAvailableDishes(menuId)) === 0) {
      throw new Error("El menú necesita al menos un platillo disponible");
    }
    await repo.publish(menuId, today());
    return { imageUrl: await refreshImage(menuId) };
  }

  /** The menu customers can order from right now, if one was published today. */
  function currentMenu(restaurantId: string): Promise<MenuForBot | null> {
    return repo.publishedMenu(restaurantId, today());
  }

  return { createDraftMenu, updateDish, addDish, removeDish, publishMenu, currentMenu };
}

export type MenuService = ReturnType<typeof createMenuService>;
