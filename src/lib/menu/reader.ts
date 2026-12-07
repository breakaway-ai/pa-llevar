import { generateText, Output, type LanguageModel } from "ai";
import { z } from "zod";
import { requireAiModel } from "@/lib/env";
import type { MenuReader } from "./extract";

const MenuSchema = z.object({
  dishes: z.array(
    z.object({
      name: z.string(),
      description: z.string(),
      emoji: z.string(),
      category: z.string(),
      price: z.number(),
    }),
  ),
});

const INSTRUCTIONS = `Esta es la foto del menú del día de una fonda mexicana, casi siempre escrito a mano en un pizarrón o en una hoja. Tu lectura se le mostrará al dueño para que la revise antes de publicarla, y después los clientes pedirán y pagarán con esos precios, así que lo importante es que los nombres y precios coincidan con lo que dice la foto.

Devuelve cada platillo o bebida que aparezca con precio:
- name: el nombre como está escrito, con ortografía corregida y mayúscula inicial.
- price: el precio en pesos, como número. Si un platillo no tiene precio legible, usa 0 y no lo inventes.
- description: lo que diga la foto sobre el platillo. Si no dice nada, escribe una descripción corta y apetitosa de máximo 80 caracteres, sin inventar ingredientes poco comunes.
- emoji: un solo emoji que represente al platillo.
- category: una categoría breve como "Desayunos", "Comida corrida", "Antojitos", "Bebidas" o "Postres". Usa los encabezados de la foto cuando existan.

Si un precio aplica a varios platillos (por ejemplo "Guisados $85: mole, tinga, chicharrón"), devuelve un platillo por cada opción con ese precio. Si la foto no es un menú o no se alcanza a leer, devuelve la lista vacía.`;

/**
 * Reads a menu photo with Claude's vision through AI Gateway, constrained to the menu
 * schema. `model` is a gateway "provider/model" id or, in tests, a mock model.
 */
export function createMenuReader(model: LanguageModel): MenuReader {
  return async (image) => {
    const { output } = await generateText({
      model,
      output: Output.object({ schema: MenuSchema }),
      messages: [
        {
          role: "user",
          content: [
            { type: "file", mediaType: image.mediaType, data: image.base64 },
            { type: "text", text: INSTRUCTIONS },
          ],
        },
      ],
    });
    return output.dishes;
  };
}

/** The reader on the configured gateway model. */
export const claudeMenuReader: MenuReader = async (image) =>
  createMenuReader(await requireAiModel())(image);
