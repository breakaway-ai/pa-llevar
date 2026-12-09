import type { MenuStatus } from "@/lib/db/types";
import type { MenuForBot } from "@/lib/bot/prompt";
import type { ExtractedDish } from "./extract";

export type Menu = {
  id: string;
  restaurantId: string;
  businessDay: string;
  status: MenuStatus;
  imageUrl: string | null;
};

export type DishPatch = Partial<{
  name: string;
  description: string;
  emoji: string;
  category: string;
  priceCents: number;
  available: boolean;
}>;

export type EditableDish = {
  id: string;
  menuId: string;
  name: string;
  description: string;
  emoji: string;
  category: string;
  priceCents: number;
  available: boolean;
};

/** What the menu image shows. */
export type MenuImageData = {
  restaurantName: string;
  businessDay: string;
  dishes: { name: string; emoji: string; category: string; priceCents: number }[];
};

/** Storage the menu service needs. Supabase in production, in memory in tests. */
export type MenuRepo = {
  createMenu(p: {
    restaurantId: string;
    businessDay: string;
    photoPath: string | null;
    dishes: ExtractedDish[];
  }): Promise<{ menuId: string }>;
  getMenu(menuId: string): Promise<Menu | null>;
  /** The menu a dish belongs to, or null when the dish does not exist. */
  menuOfDish(dishId: string): Promise<Menu | null>;
  getDish(dishId: string): Promise<EditableDish | null>;
  /** The restaurant's newest menu that is not archived, with all its dishes in order. */
  latestMenu(restaurantId: string): Promise<{ menu: Menu; dishes: EditableDish[] } | null>;
  countAvailableDishes(menuId: string): Promise<number>;
  updateDish(dishId: string, patch: DishPatch): Promise<void>;
  addDish(menuId: string, dish: ExtractedDish): Promise<{ dishId: string }>;
  removeDish(dishId: string): Promise<void>;
  /** Archives the restaurant's other published menus and publishes this one for `businessDay`. */
  publish(menuId: string, businessDay: string): Promise<void>;
  /** Hides every open menu of the restaurant. Past orders keep their reference. */
  archiveOpen(restaurantId: string): Promise<void>;
  setImageUrl(menuId: string, imageUrl: string | null): Promise<void>;
  /** Stores the menu image and resolves to its public URL. */
  uploadImage(menuId: string, png: Buffer): Promise<string>;
  publishedMenu(restaurantId: string, businessDay: string): Promise<MenuForBot | null>;
  /** Data for the image of a draft or published menu. Sold out dishes are left out. */
  imageData(menuId: string): Promise<MenuImageData | null>;
};
