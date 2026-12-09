import type { ExtractedDish, MenuPhoto } from "./extract";
import type { DishPatch, EditableDish, Menu, MenuRepo } from "./repo";
import type { MenuService } from "./service";

export type MenuPanelDeps = {
  repo: MenuRepo;
  service: MenuService;
  readPhoto: (photo: MenuPhoto) => Promise<ExtractedDish[]>;
};

export type DishInput = DishPatch & { dishId?: string; menuId?: string };

const DENIED = "No autorizado";

/**
 * What the owner can do with the menu from the panel. Every operation takes the
 * restaurant of the signed-in user and refuses resources of any other.
 */
export function createMenuPanel({ repo, service, readPhoto }: MenuPanelDeps) {
  async function ownMenu(restaurantId: string, menuId: string): Promise<Menu> {
    const menu = await repo.getMenu(menuId);
    if (!menu || menu.restaurantId !== restaurantId) throw new Error(DENIED);
    return menu;
  }

  async function ownDish(restaurantId: string, dishId: string): Promise<EditableDish> {
    const dish = await repo.getDish(dishId);
    if (!dish) throw new Error(DENIED);
    await ownMenu(restaurantId, dish.menuId);
    return dish;
  }

  return {
    /** The menu the owner is working on: today's draft or the published one. */
    editableMenu(restaurantId: string) {
      return repo.latestMenu(restaurantId);
    },

    async uploadPhoto(restaurantId: string, photo: MenuPhoto): Promise<{ menuId: string }> {
      const dishes = await readPhoto(photo);
      return service.createDraftMenu(restaurantId, null, dishes);
    },

    /** A draft with no dishes, for owners who type the menu instead of taking a photo. */
    startBlank(restaurantId: string): Promise<{ menuId: string }> {
      return service.createDraftMenu(restaurantId, null, []);
    },

    async saveDish(restaurantId: string, input: DishInput): Promise<void> {
      const { dishId, menuId, ...patch } = input;
      if (dishId) {
        await ownDish(restaurantId, dishId);
        return service.updateDish(dishId, patch);
      }
      if (!menuId) throw new Error("Falta el menú del platillo");
      await ownMenu(restaurantId, menuId);
      if (!patch.name || patch.priceCents === undefined) throw new Error("El platillo necesita nombre y precio");
      await service.addDish(menuId, {
        name: patch.name,
        description: patch.description ?? "",
        emoji: patch.emoji ?? "",
        category: patch.category ?? "",
        priceCents: patch.priceCents,
      });
    },

    async toggleAvailable(restaurantId: string, dishId: string): Promise<void> {
      const dish = await ownDish(restaurantId, dishId);
      await service.updateDish(dishId, { available: !dish.available });
    },

    async removeDish(restaurantId: string, dishId: string): Promise<void> {
      await ownDish(restaurantId, dishId);
      await service.removeDish(dishId);
    },

    async publish(restaurantId: string, menuId: string): Promise<{ imageUrl: string | null }> {
      await ownMenu(restaurantId, menuId);
      return service.publishMenu(menuId);
    },

    /** Takes the restaurant's menus off sale. Orders already placed stay. */
    discard(restaurantId: string): Promise<void> {
      return repo.archiveOpen(restaurantId);
    },
  };
}

export type MenuPanel = ReturnType<typeof createMenuPanel>;
