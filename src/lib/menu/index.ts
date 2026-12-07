import { after } from "next/server";
import { extractMenu, type MenuPhoto } from "./extract";
import { renderMenuPng } from "./image";
import { createMenuPanel, type MenuPanel } from "./panel";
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
      // Edits answer right away; the WhatsApp image is redrawn once the response is sent.
      defer: (task) => after(task),
    });
  }
  return service;
}

/** Reads the dishes of a menu photo with Claude. */
export function readMenuPhoto(photo: MenuPhoto) {
  return extractMenu(photo, claudeMenuReader);
}

let panel: MenuPanel | undefined;

/** The owner's menu operations, wired like `menus()`. Server only. */
export function menuPanel(): MenuPanel {
  panel ??= createMenuPanel({ repo: supabaseMenuRepo(), service: menus(), readPhoto: readMenuPhoto });
  return panel;
}

export type { ExtractedDish, MenuPhoto } from "./extract";
export type { EditableDish, Menu } from "./repo";
export type { MenuService } from "./service";
