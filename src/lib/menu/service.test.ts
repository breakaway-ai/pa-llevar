import { describe, expect, it, vi } from "vitest";
import { memoryMenuRepo } from "./memory-repo";
import { createMenuService } from "./service";

const R = "rest-1";
const dishes = [
  { name: "Chilaquiles", description: "Con pollo", emoji: "🌶️", category: "Desayunos", priceCents: 8500 },
  { name: "Torta", description: "", emoji: "🥪", category: "Comidas", priceCents: 6000 },
];

function setup() {
  let now = new Date("2026-12-05T19:00:00Z");
  const store = memoryMenuRepo();
  const renderImage = vi.fn(async () => Buffer.from("png"));
  const service = createMenuService({ repo: store.repo, renderImage, now: () => now });
  return {
    ...service,
    store,
    renderImage,
    nextDay: () => {
      now = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    },
  };
}

describe("menu service", () => {
  it("creates a draft with the extracted dishes in order", async () => {
    const s = setup();
    const { menuId } = await s.createDraftMenu(R, "photos/a.jpg", dishes);
    expect(s.store.menus[0]).toMatchObject({
      id: menuId,
      restaurantId: R,
      status: "draft",
      businessDay: "2026-12-05",
      photoPath: "photos/a.jpg",
    });
    expect(s.store.dishes.map((d) => [d.name, d.position, d.available])).toEqual([
      ["Chilaquiles", 0, true],
      ["Torta", 1, true],
    ]);
    expect(await s.currentMenu(R)).toBeNull();
  });

  it("publishes with an image and leaves one published menu per restaurant", async () => {
    const s = setup();
    const first = await s.createDraftMenu(R, "a.jpg", dishes);
    expect(await s.publishMenu(first.menuId)).toEqual({ imageUrl: `https://storage.test/menus/${first.menuId}.png` });
    const second = await s.createDraftMenu(R, "b.jpg", [dishes[1]]);
    await s.publishMenu(second.menuId);
    expect(s.store.menus.map((m) => m.status)).toEqual(["archived", "published"]);
    const current = await s.currentMenu(R);
    expect(current).toMatchObject({ menuId: second.menuId, imageUrl: `https://storage.test/menus/${second.menuId}.png` });
    expect(current!.dishes.map((d) => d.name)).toEqual(["Torta"]);
    expect(s.renderImage).toHaveBeenCalledTimes(2);
  });

  it("redraws the image of a published menu after the edit returns, not before", async () => {
    const store = memoryMenuRepo();
    const renderImage = vi.fn(async () => Buffer.from("png"));
    const later: (() => Promise<unknown>)[] = [];
    const s = createMenuService({
      repo: store.repo,
      renderImage,
      now: () => new Date("2026-12-05T19:00:00Z"),
      defer: (task) => void later.push(task),
    });
    const { menuId } = await s.createDraftMenu(R, null, dishes);
    await s.publishMenu(menuId);
    const dish = store.dishes.find((d) => d.name === "Torta")!;

    await s.updateDish(dish.id, { available: false });
    expect(store.dishes.find((d) => d.id === dish.id)!.available).toBe(false);
    expect(renderImage).toHaveBeenCalledTimes(1);

    await Promise.all(later.map((task) => task()));
    expect(renderImage).toHaveBeenCalledTimes(2);
  });

  it("does not touch other restaurants when publishing", async () => {
    const s = setup();
    const mine = await s.createDraftMenu(R, "a.jpg", dishes);
    const other = await s.createDraftMenu("rest-2", "b.jpg", dishes);
    await s.publishMenu(other.menuId);
    await s.publishMenu(mine.menuId);
    expect(s.store.menus.map((m) => m.status)).toEqual(["published", "published"]);
  });

  it("stays published without image when rendering fails", async () => {
    const s = setup();
    const { menuId } = await s.createDraftMenu(R, "a.jpg", dishes);
    s.renderImage.mockRejectedValueOnce(new Error("satori"));
    expect(await s.publishMenu(menuId)).toEqual({ imageUrl: null });
    expect(await s.currentMenu(R)).toMatchObject({ menuId, imageUrl: null });
  });

  it("refuses to publish a menu with nothing to sell", async () => {
    const s = setup();
    const { menuId } = await s.createDraftMenu(R, "a.jpg", [dishes[0]]);
    await s.updateDish(s.store.dishes[0].id, { available: false });
    await expect(s.publishMenu(menuId)).rejects.toThrow();
    await expect(s.publishMenu("nope")).rejects.toThrow();
  });

  it("has no current menu when the published one is from yesterday", async () => {
    const s = setup();
    const { menuId } = await s.createDraftMenu(R, "a.jpg", dishes);
    await s.publishMenu(menuId);
    expect(await s.currentMenu(R)).not.toBeNull();
    s.nextDay();
    expect(await s.currentMenu(R)).toBeNull();
  });

  it("publishes for today even if the draft was created yesterday", async () => {
    const s = setup();
    const { menuId } = await s.createDraftMenu(R, "a.jpg", dishes);
    s.nextDay();
    await s.publishMenu(menuId);
    expect(await s.currentMenu(R)).toMatchObject({ menuId });
  });

  it("edits, adds and removes dishes with validation", async () => {
    const s = setup();
    const { menuId } = await s.createDraftMenu(R, "a.jpg", dishes);
    const id = s.store.dishes[0].id;
    await s.updateDish(id, { priceCents: 9000, name: " Chilaquiles rojos ", available: false });
    expect(s.store.dishes[0]).toMatchObject({ priceCents: 9000, name: "Chilaquiles rojos", available: false });
    await expect(s.updateDish(id, { priceCents: -5 })).rejects.toThrow();
    await expect(s.updateDish(id, { priceCents: 10.5 })).rejects.toThrow();
    await expect(s.updateDish(id, { name: "  " })).rejects.toThrow();
    await expect(s.updateDish("nope", { priceCents: 100 })).rejects.toThrow();

    await s.addDish(menuId, { name: "Flan", description: "", emoji: "🍮", category: "Postres", priceCents: 3500 });
    expect(s.store.dishes.at(-1)).toMatchObject({ name: "Flan", position: 2, menuId });
    await expect(
      s.addDish(menuId, { name: "Gratis", description: "", emoji: "", category: "", priceCents: 0 }),
    ).rejects.toThrow();

    await s.removeDish(id);
    expect(s.store.dishes.map((d) => d.name)).toEqual(["Torta", "Flan"]);
  });

  it("refreshes the image when a published menu changes", async () => {
    const s = setup();
    const { menuId } = await s.createDraftMenu(R, "a.jpg", dishes);
    await s.publishMenu(menuId);
    await s.updateDish(s.store.dishes[0].id, { available: false });
    expect(s.renderImage).toHaveBeenCalledTimes(2);
  });
});
