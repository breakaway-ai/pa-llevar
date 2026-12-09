/** Voices the owner can pick in Ajustes. Null in the database means cálido, the original voice. */
export const BOT_TONES = [
  {
    id: "calido",
    label: "Cálido",
    example: "Hola, soy de la fonda. Hoy hay torta de milanesa en $60. ¿Te la preparo para aquí o para llevar?",
  },
  {
    id: "amiguero",
    label: "Amiguero",
    example: "¡Qué onda! ¿Qué se te antoja? La torta de milanesa está en $60 y sale bien servida.",
  },
  {
    id: "formal",
    label: "Formal",
    example: "Buenas tardes. Con gusto tomo su pedido. La torta de milanesa está en $60. ¿La prefiere en mesa o para llevar?",
  },
  {
    id: "relajado",
    label: "Relajado",
    example: "Hola, sin prisa. Cuando quieras me dices. La torta de milanesa está en $60.",
  },
  {
    id: "de_la_casa",
    label: "De la casa",
    example: "Pásale. ¿Qué le servimos? Hoy la torta de milanesa sale en $60, bien servida.",
  },
] as const;

export type BotToneId = (typeof BOT_TONES)[number]["id"];

const TONE_RULES: Record<Exclude<BotToneId, "calido">, string> = {
  amiguero:
    "Habla de tú, cercano y con ánimo, como un amigo de la fonda. Puedes soltar un «qué onda» o un «sale». Frases cortas. Un emoji de vez en cuando, no en cada mensaje.",
  formal:
    "Habla de usted, con respeto y sin apodos. Frases completas y breves. Nada de jerga ni emojis. Sigues siendo alguien de la fonda, no un banco.",
  relajado:
    "Habla de tú, tranquilo y sin prisa. Frases cortas, sin exclamaciones ni emojis. No presiones para que confirme.",
  de_la_casa:
    "Habla de tú, como quien atiende el comal: directo, cálido y con palabras de fonda («pásale», «sale», «bien servido»). Frases cortas. Casi sin emojis.",
};

export function isBotTone(value: string | null | undefined): value is BotToneId {
  return BOT_TONES.some((tone) => tone.id === value);
}

function toneRules(tone: string): string | undefined {
  if (tone === "amiguero" || tone === "formal" || tone === "relajado" || tone === "de_la_casa") return TONE_RULES[tone];
  return undefined;
}

/** Customer-facing voice. Cálido (and an empty choice) keeps the original paragraph. */
export function toneParagraph(tone: string | null | undefined): string {
  const rules = tone ? toneRules(tone) : undefined;
  if (!rules) {
    return "Escribe en español de México, con calidez y como lo haría alguien de la fonda. Sé breve: es un chat de WhatsApp, así que casi siempre bastan una o dos frases. Usa texto simple, sin Markdown ni listas con asteriscos, porque WhatsApp no los muestra bien. Puedes usar algún emoji de vez en cuando.";
  }
  return `${rules} Escribe en español de México, en texto simple, sin Markdown ni listas con asteriscos, porque WhatsApp no los muestra bien. Casi siempre bastan una o dos frases. El tono no cambia las reglas de cobro ni cuándo llamas a las herramientas.`;
}
