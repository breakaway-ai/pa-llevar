import { randomUUID } from "node:crypto";
import type { Menu, MenuRepo } from "./repo";

type StoredMenu = Menu & { photoPath: string | null };
type StoredDish = {
  id: string;
  menuId: string;
  name: string;
  description: string;
  emoji: string;
  category: string;
  priceCents: number;
  available: boolean;
  position: number;
};

/** In-memory MenuRepo for tests. */
export function memoryMenuRepo() {
  const menus: StoredMenu[] = [];
  const dishes: StoredDish[] = [];
  const find = (menuId: string) => menus.find((m) => m.id === menuId) ?? null;

  const repo: MenuRepo = {
    async createMenu(p) {
      const id = randomUUID();
      menus.push({
        id,
        restaurantId: p.restaurantId,
        businessDay: p.businessDay,
        status: "draft",
        imageUrl: null,
        photoPath: p.photoPath,
      });
      p.dishes.forEach((d, position) =>
        dishes.push({ id: randomUUID(), menuId: id, ...d, available: true, position }),
      );
      return { menuId: id };
    },
    async getMenu(menuId) {
      return find(menuId);
    },
    async menuOfDish(dishId) {
      const dish = dishes.find((d) => d.id === dishId);
      return dish ? find(dish.menuId) : null;
    },
    async getDish(dishId) {
      return dishes.find((d) => d.id === dishId) ?? null;
    },
    async latestMenu(restaurantId) {
      const menu = menus.findLast((m) => m.restaurantId === restaurantId && m.status !== "archived");
      if (!menu) return null;
      return {
        menu,
        dishes: dishes.filter((d) => d.menuId === menu.id).sort((a, b) => a.position - b.position),
      };
    },
    async countAvailableDishes(menuId) {
      return dishes.filter((d) => d.menuId === menuId && d.available).length;
    },
    async updateDish(dishId, patch) {
      Object.assign(dishes.find((d) => d.id === dishId)!, patch);
    },
    async addDish(menuId, dish) {
      const position = Math.max(-1, ...dishes.filter((d) => d.menuId === menuId).map((d) => d.position)) + 1;
      const id = randomUUID();
      dishes.push({ id, menuId, ...dish, available: true, position });
      return { dishId: id };
    },
    async removeDish(dishId) {
      const index = dishes.findIndex((d) => d.id === dishId);
      if (index >= 0) dishes.splice(index, 1);
    },
    async archiveOpen(restaurantId) {
      for (const menu of menus) {
        if (menu.restaurantId === restaurantId && menu.status !== "archived") menu.status = "archived";
      }
    },
    async publish(menuId, businessDay) {
      const menu = find(menuId)!;
      for (const other of menus) {
        if (other.restaurantId === menu.restaurantId && other.status === "published") other.status = "archived";
      }
      menu.status = "published";
      menu.businessDay = businessDay;
    },
    async setImageUrl(menuId, imageUrl) {
      find(menuId)!.imageUrl = imageUrl;
    },
    async uploadImage(menuId) {
      return `https://storage.test/menus/${menuId}.png`;
    },
    async publishedMenu(restaurantId, businessDay) {
      const menu = menus.find(
        (m) => m.restaurantId === restaurantId && m.status === "published" && m.businessDay === businessDay,
      );
      if (!menu) return null;
      return {
        menuId: menu.id,
        imageUrl: menu.imageUrl,
        dishes: dishes
          .filter((d) => d.menuId === menu.id)
          .sort((a, b) => a.position - b.position)
          .map((d) => ({
            id: d.id,
            name: d.name,
            description: d.description,
            priceCents: d.priceCents,
            available: d.available,
          })),
      };
    },
    async imageData(menuId) {
      const menu = find(menuId);
      if (!menu || menu.status === "archived") return null;
      return {
        restaurantName: "Fonda de prueba",
        businessDay: menu.businessDay,
        dishes: dishes.filter((d) => d.menuId === menuId && d.available),
      };
    },
  };

  return { repo, menus, dishes };
}
