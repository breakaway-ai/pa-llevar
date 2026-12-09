import { describe, expect, it, vi } from "vitest";
import { memoryMenuRepo } from "./memory-repo";
import { createMenuPanel } from "./panel";
import { createMenuService } from "./service";

const dish = { name: "Torta", description: "", emoji: "🥪", category: "Comidas", priceCents: 6000 };
const photo = { base64: "aGVsbG8=", mediaType: "image/jpeg" as const };

async function setup() {
  const store = memoryMenuRepo();
  const service = createMenuService({ repo: store.repo, renderImage: async () => Buffer.from("png") });
  const readPhoto = vi.fn(async () => [dish]);
  const panel = createMenuPanel({ repo: store.repo, service, readPhoto });
  const mine = await service.createDraftMenu("rest-1", null, [dish]);
  const theirs = await service.createDraftMenu("rest-2", null, [dish]);
  const myDish = store.dishes.find((d) => d.menuId === mine.menuId)!;
  const theirDish = store.dishes.find((d) => d.menuId === theirs.menuId)!;
  return { panel, store, readPhoto, mine, theirs, myDish, theirDish };
}

describe("menu panel", () => {
  it("refuses to touch another restaurant's dishes and menus", async () => {
    const s = await setup();
    await expect(s.panel.toggleAvailable("rest-1", s.theirDish.id)).rejects.toThrow("No autorizado");
    await expect(s.panel.saveDish("rest-1", { dishId: s.theirDish.id, priceCents: 1 })).rejects.toThrow("No autorizado");
    await expect(s.panel.removeDish("rest-1", s.theirDish.id)).rejects.toThrow("No autorizado");
    await expect(s.panel.publish("rest-1", s.theirs.menuId)).rejects.toThrow("No autorizado");
    await expect(
      s.panel.saveDish("rest-1", { menuId: s.theirs.menuId, name: "Intruso", priceCents: 100 }),
    ).rejects.toThrow("No autorizado");
    await expect(s.panel.toggleAvailable("rest-1", "nope")).rejects.toThrow("No autorizado");
    expect(s.theirDish).toMatchObject({ available: true, priceCents: 6000 });
    expect(s.store.menus.find((m) => m.id === s.theirs.menuId)!.status).toBe("draft");
  });

  it("toggles a dish between available and sold out", async () => {
    const s = await setup();
    await s.panel.toggleAvailable("rest-1", s.myDish.id);
    expect(s.myDish.available).toBe(false);
    await s.panel.toggleAvailable("rest-1", s.myDish.id);
    expect(s.myDish.available).toBe(true);
  });

  it("edits an existing dish and adds a new one", async () => {
    const s = await setup();
    await s.panel.saveDish("rest-1", { dishId: s.myDish.id, name: "Torta cubana", priceCents: 7500 });
    expect(s.myDish).toMatchObject({ name: "Torta cubana", priceCents: 7500 });
    await s.panel.saveDish("rest-1", { menuId: s.mine.menuId, name: "Flan", priceCents: 3500 });
    expect(s.store.dishes.filter((d) => d.menuId === s.mine.menuId).map((d) => d.name)).toEqual([
      "Torta cubana",
      "Flan",
    ]);
    await expect(s.panel.saveDish("rest-1", { menuId: s.mine.menuId, name: "Sin precio" })).rejects.toThrow();
  });

  it("turns a photo into a draft menu for the restaurant", async () => {
    const s = await setup();
    const { menuId } = await s.panel.uploadPhoto("rest-1", photo);
    expect(s.readPhoto).toHaveBeenCalledWith(photo);
    expect(s.store.menus.find((m) => m.id === menuId)).toMatchObject({ restaurantId: "rest-1", status: "draft" });
    const editable = await s.panel.editableMenu("rest-1");
    expect(editable).toMatchObject({ menu: { id: menuId } });
    expect(editable!.dishes.map((d) => d.name)).toEqual(["Torta"]);
  });

  it("starts an empty draft to type the menu by hand", async () => {
    const s = await setup();
    const { menuId } = await s.panel.startBlank("rest-1");
    expect(s.readPhoto).not.toHaveBeenCalled();
    await s.panel.saveDish("rest-1", { menuId, name: "Sopa", priceCents: 4500 });
    const editable = await s.panel.editableMenu("rest-1");
    expect(editable).toMatchObject({ menu: { id: menuId, status: "draft" } });
    expect(editable!.dishes.map((d) => d.name)).toEqual(["Sopa"]);
  });

  it("discards this fonda's menus and leaves the other one", async () => {
    const s = await setup();
    await s.panel.publish("rest-1", s.mine.menuId);
    await s.panel.startBlank("rest-1");
    await s.panel.discard("rest-1");
    expect(await s.panel.editableMenu("rest-1")).toBeNull();
    expect(s.store.menus.filter((m) => m.restaurantId === "rest-1").every((m) => m.status === "archived")).toBe(true);
    expect(s.store.menus.find((m) => m.id === s.theirs.menuId)!.status).toBe("draft");
    expect(await s.panel.editableMenu("rest-2")).toMatchObject({ menu: { id: s.theirs.menuId } });
  });

  it("publishes its own menu and removes its own dishes", async () => {
    const s = await setup();
    await s.panel.publish("rest-1", s.mine.menuId);
    expect(s.store.menus.find((m) => m.id === s.mine.menuId)!.status).toBe("published");
    await s.panel.removeDish("rest-1", s.myDish.id);
    expect(s.store.dishes.some((d) => d.id === s.myDish.id)).toBe(false);
  });
});
