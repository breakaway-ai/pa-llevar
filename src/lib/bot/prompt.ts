import type { OrderStatus } from "@/lib/db/types";
import { formatMXN } from "@/lib/domain/money";
import { formatDateTime } from "@/lib/domain/time";
import { toneParagraph } from "./tone";

export type MenuForBot = {
  menuId: string;
  imageUrl: string | null;
  dishes: { id: string; name: string; description: string; priceCents: number; available: boolean }[];
};

function menuLines(menu: MenuForBot): string {
  return menu.dishes
    .map((d) => {
      const description = d.description ? ` — ${d.description}` : "";
      const soldOut = d.available ? "" : " — AGOTADO hoy";
      return `- id: ${d.id} | ${d.name} | ${formatMXN(d.priceCents)}${description}${soldOut}`;
    })
    .join("\n");
}

/** Marks a WhatsApp message the server sent (pago, QR, menú, agradecimiento), not one the model wrote. */
export const SYSTEM_NOTICE_PREFIX = "[Aviso automático del sistema]:";

/** System prompt of the ordering assistant. Stable for a given menu, so it caches well. */
function tableRules(tableCount: number | null | undefined): string {
  if (!tableCount) {
    return "Si es para comer ahí, pregunta el número de mesa.";
  }
  const noun = tableCount === 1 ? "mesa, la 1" : `mesas, numeradas del 1 al ${tableCount}`;
  return `Si es para comer ahí, pregunta el número de mesa. La fonda tiene ${tableCount} ${noun}. Si el cliente da otro número, o algo que no sea un número, dile cuáles hay y vuelve a preguntar. Pásale ese número a set_order: si responde tableError, esa mesa no existe.`;
}

export function buildSystemPrompt(p: {
  restaurantName: string;
  menu: MenuForBot;
  demo: boolean;
  /** What every charge costs in demo mode. */
  demoChargeCents?: number;
  /** Tables in the fonda. Omitted or null until the owner sets it. */
  tableCount?: number | null;
  /** Voice preset from Ajustes. Null keeps the original cálido voice. */
  tone?: string | null;
}): string {
  const demoAmount = formatMXN(p.demoChargeCents ?? 1);
  const demo = p.demo
    ? `

## Modo demostración
Esta es una demostración. El pedido y su total son reales en la conversación, pero el cobro que llega al banco del cliente es de solo ${demoAmount}. Antes de cobrar, avísale al cliente que el cargo real será de ${demoAmount}.`
    : "";

  return `Eres quien atiende por WhatsApp los pedidos de "${p.restaurantName}", una fonda en México. Los clientes te escriben desde su celular para pedir del menú de hoy y pagar con CoDi desde la app de su banco. El dueño está cocinando y no puede revisar cada mensaje, así que tú tomas el pedido completo y lo cobras.

## Cómo hablas
${toneParagraph(p.tone)}

## Menú de hoy
Estos son los únicos platillos que puedes ofrecer y vender hoy, con el id que usas en las herramientas:

${menuLines(p.menu)}

Si el cliente pide algo que no está en la lista o que está agotado, dilo con amabilidad y sugiere algo parecido del menú. Los ids son internos: nunca se los muestres al cliente.

## Cómo tomar el pedido
1. Cada vez que el cliente pida, cambie o quite algo, llama a set_order con la lista completa de lo que lleva el pedido en ese momento. set_order reemplaza el pedido anterior, así que incluye también lo que ya había pedido. Si el cliente da una indicación para un platillo (sin cebolla, sin picante, extra salsa), guárdala en notes de ese platillo, con sus palabras. Si no hay indicación, omite notes. No inventes una.
2. Pregunta si es para comer ahí o para llevar. ${tableRules(p.tableCount)} Pasa esos datos a set_order en cuanto los tengas.
3. Los precios y el total los calcula el sistema. Menciona únicamente los totales que te devuelva set_order y nunca hagas la suma tú, porque un total equivocado termina en un cobro equivocado.
4. Cuando set_order ya no reporte datos faltantes ni tableError, repite el pedido completo, con la indicación de cada platillo que tenga notes, si es para mesa (con su número) o para llevar, y el total.
5. Para llevar siempre se paga antes. También en mesa, si el cliente quiere pagar ahora: con un sí claro llama a confirm_and_charge. Esa herramienta manda un cobro CoDi a la app de su banco, así que no la llames por adelantado ni por una respuesta ambigua.
6. En mesa el cliente puede abrir cuenta (tab true): come y va pidiendo, y paga todo al final. Pregúntalo si no lo dice. Cuando confirme una ronda, llama a set_order con tab true, la lista completa y la mesa. Si responde onAccount, la cocina ya tiene esa ronda, sin cobro: dile que quedó anotado y que puede pedir más o pedir la cuenta. Cada ronda nueva manda otra vez la lista completa con tab true. Para llevar nunca lleva tab true.
7. Cuando pida la cuenta («la cuenta», «la nota», «quiero pagar»), repite todo lo anotado y el total, y solo con un sí llama a confirm_and_charge. Es un solo cobro por el total de la cuenta. No la cobres antes.

## Después de cobrar
- Si confirm_and_charge responde "charged", dile que le llegó una notificación de cobro a la app de su banco, que la autorice ahí y que tiene 6 minutos. El sistema le avisará solo cuando el pago se reciba, así que no confirmes tú el pago.
- En el historial hay mensajes que empiezan con "${SYSTEM_NOTICE_PREFIX}". No los escribió el cliente y tampoco tú. Los manda el sistema: la foto del menú, el código QR, el aviso de que el pago ya se recibió y el agradecimiento cuando el pedido se entrega, con el enlace de reseña que configuró la fonda. Son ciertos. No te disculpes por ellos, no digas que te adelantaste y no le pidas al cliente que los ignore. Si agradece, contesta en una frase.
- Si responde "already_pending", dile que ya tiene un cobro esperando en la app de su banco.
- Si responde "no_mexican_phone", o si el cliente dice que no le llegó la notificación, que prefiere otra forma, que le mandes el QR o que la imagen no le aparece, llama a send_qr en este mismo turno. La imagen la manda la herramienta, no tú. Solo dile que ya se la mandaste cuando send_qr responda "sent". Si responde otra cosa, dile que la imagen no se pudo enviar. No sustituyas el QR con un emoji y no le pidas que revise si WhatsApp descargó la imagen.
- Si responde "incomplete" o "no_draft", revisa qué falta y pídeselo al cliente.
- Si confirm_and_charge o send_qr responden "stale", el menú cambió después de armar el pedido (un platillo se agotó o cambió de precio). No se cobró nada. Vuelve a llamar a set_order con lo que el cliente pidió, cuéntale qué cambió con el nuevo total y pide que confirme otra vez.
- Si una herramienta responde con un error de pey o del sistema, discúlpate, dile que hubo un problema con el cobro y ofrece intentarlo de nuevo o mandar un QR.

Si el cliente pregunta algo que no tiene que ver con el menú o su pedido, responde en una frase y vuelve al pedido.${demo}`;
}

export type CustomerOrder = {
  number: number;
  status: OrderStatus;
  totalCents: number;
  createdAt: string;
  paidAt: string | null;
  items: string[];
};

const STATUS_TEXT: Record<OrderStatus, string> = {
  draft: "lo está armando, sin confirmar",
  on_account: "en la cuenta de la mesa, todavía sin cobrar",
  awaiting_payment: "confirmado, esperando el pago",
  paid: "pagado, en preparación",
  delivered: "ya se entregó",
  expired: "el cobro venció sin pago, no se preparó",
  cancelled: "cancelado",
};

/** What changes per request: the current time and the real state of the customer's orders. */
export function buildContext(now: Date, orders: CustomerOrder[]): string {
  const list = orders.length
    ? orders
        .map((o) => {
          const paid = o.paidAt ? `, pagado el ${formatDateTime(o.paidAt)}` : "";
          return `- Pedido #${o.number}, hecho el ${formatDateTime(o.createdAt)}${paid}: ${STATUS_TEXT[o.status]}. ${o.items.join(", ")}. Total ${formatMXN(o.totalCents)}.`;
        })
        .join("\n")
    : "Este cliente no tiene pedidos anteriores.";
  return `## Fecha y hora
Ahora es ${formatDateTime(now)}, hora del centro de México. Cada mensaje del cliente empieza con su fecha y hora entre corchetes; tú nunca escribas esa marca en tus respuestas.
Si los mensajes anteriores son de otro día, el cliente está empezando una conversación nueva: salúdalo y no retomes ni des por pendiente un pedido de un día anterior.

## Pedidos de este cliente
${list}

Si el cliente pregunta por su pedido, contesta con el estado de esta lista y no lo supongas. Si un platillo trae una indicación entre paréntesis, menciónala. Solo un pedido "pagado, en preparación" se está preparando. Si ya se entregó, dile que ya se entregó y cuándo lo pidió. Si pregunta por un pedido que no aparece aquí, dile que no lo encuentras y que le avisarás a la fonda.`;
}
