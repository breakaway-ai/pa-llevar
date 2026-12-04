import { describe, expect, it, vi } from "vitest";
import { extractMenu, type MenuReader } from "./extract";

const image = { base64: "aGVsbG8=", mediaType: "image/jpeg" as const };

describe("extractMenu", () => {
  it("keeps priced dishes, in centavos, and drops the rest", async () => {
    const read: MenuReader = vi.fn(async () => [
      { name: " Chilaquiles verdes ", description: "Con pollo y crema", emoji: "🌶️", category: "Desayunos", price: 85 },
      { name: "Sin precio", description: "", emoji: "", category: "", price: 0 },
      { name: "Negativo", description: "", emoji: "", category: "", price: -10 },
      { name: "", description: "", emoji: "", category: "", price: 50 },
      { name: "Agua de jamaica", description: "", emoji: "🥤", category: "Bebidas", price: 25.5 },
    ]);
    expect(await extractMenu(image, read)).toEqual([
      { name: "Chilaquiles verdes", description: "Con pollo y crema", emoji: "🌶️", category: "Desayunos", priceCents: 8500 },
      { name: "Agua de jamaica", description: "", emoji: "🥤", category: "Bebidas", priceCents: 2550 },
    ]);
    expect(read).toHaveBeenCalledWith(image);
  });

  it("cuts long descriptions to 80 characters", async () => {
    const read: MenuReader = async () => [
      { name: "Mole", description: "x".repeat(200), emoji: "", category: "", price: 120 },
    ];
    const [dish] = await extractMenu(image, read);
    expect(dish.description).toHaveLength(80);
  });

  it("fails when no dish could be read", async () => {
    await expect(extractMenu(image, async () => [])).rejects.toThrow("No pude leer platillos en la foto");
    await expect(
      extractMenu(image, async () => [{ name: "Sin precio", description: "", emoji: "", category: "", price: 0 }]),
    ).rejects.toThrow("No pude leer platillos en la foto");
  });
});
