import { pesosToCents } from "@/lib/domain/money";

export type MenuPhoto = { base64: string; mediaType: "image/jpeg" | "image/png" | "image/webp" };

export type ExtractedDish = {
  name: string;
  description: string;
  emoji: string;
  category: string;
  priceCents: number;
};

/** A dish as read from the photo, with the price in pesos as written on the menu. */
export type ReadDish = { name: string; description: string; emoji: string; category: string; price: number };

/** Reads the dishes on a menu photo. The real one asks Claude; tests script the answer. */
export type MenuReader = (image: MenuPhoto) => Promise<ReadDish[]>;

const MAX_DESCRIPTION = 80;

/** Turns a photo of today's menu into dishes ready to review. Dishes without a price are dropped. */
export async function extractMenu(image: MenuPhoto, read: MenuReader): Promise<ExtractedDish[]> {
  const dishes = (await read(image))
    .map((d) => ({
      name: d.name.trim(),
      description: d.description.trim().slice(0, MAX_DESCRIPTION),
      emoji: d.emoji.trim(),
      category: d.category.trim(),
      priceCents: Number.isFinite(d.price) ? pesosToCents(d.price) : 0,
    }))
    .filter((d) => d.name.length > 0 && d.priceCents > 0);
  if (dishes.length === 0) throw new Error("No pude leer platillos en la foto");
  return dishes;
}
