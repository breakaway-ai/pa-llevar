import { extractMenu, type MenuPhoto } from "./extract";
import { renderMenuPng } from "./image";
import { claudeMenuReader } from "./reader";
import { createMenuService, type MenuService } from "./service";
import { supabaseMenuRepo } from "./supabase-repo";

let service: MenuService | undefined;

/** The menu service wired to Supabase and the image renderer. Server only. */
export function menus(): MenuService {
  if (!service) {
    const repo = supabaseMenuRepo();
    service = createMenuService({
      repo,
      renderImage: async (menuId) => {
        const data = await repo.imageData(menuId);
        if (!data) throw new Error(`El menú ${menuId} no existe`);
        return renderMenuPng(data);
      },
    });
  }
  return service;
}

/** Reads the dishes of a menu photo with Claude. */
export function readMenuPhoto(photo: MenuPhoto) {
  return extractMenu(photo, claudeMenuReader);
}

export type { ExtractedDish, MenuPhoto } from "./extract";
export type { MenuService } from "./service";
