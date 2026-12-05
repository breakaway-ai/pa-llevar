import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import { z } from "zod";
import { claudeClient } from "@/lib/claude";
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
 * JSON Schema for `output_config.format`. `zodOutputFormat` emits the GA
 * Messages shape the gateway accepts (`type: json_schema`, every object
 * closed with `additionalProperties: false` and a full `required` list).
 * Parsing stays in the SDK: `messages.parse` reads the text block locally.
 */
export const menuOutputFormat = zodOutputFormat(MenuSchema);

/** Reads a menu photo with Claude's vision, constrained to the menu schema. */
export const claudeMenuReader: MenuReader = async (image) => {
  const { client, model } = await claudeClient();
  const response = await client.messages.parse({
    model,
    max_tokens: 16000,
    output_config: { format: menuOutputFormat },
    messages: [
      {
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: image.mediaType, data: image.base64 } },
          { type: "text", text: INSTRUCTIONS },
        ],
      },
    ],
  });
  if (response.stop_reason === "refusal" || !response.parsed_output) {
    throw new Error(`El modelo no pudo leer la foto (stop_reason: ${response.stop_reason})`);
  }
  return response.parsed_output.dishes;
};
