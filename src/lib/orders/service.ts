import { buildConcept, buildNumRef } from "@/lib/domain/concept";
import { formatMXN } from "@/lib/domain/money";
import { businessDay } from "@/lib/domain/time";
import { CHARGE_TTL_SECONDS, PeyError, type createPush, type createQr, type getTransaction } from "@/lib/pey/client";
import { renderCodiQr } from "@/lib/pey/qr-image";
import { WhatsAppError, type sendImageBytes, type sendText } from "@/lib/whatsapp/client";
import type { Charge, Customer, Order, OrderLine, OrdersRepo, Restaurant } from "./repo";
import { activeCollector } from "./repo";

export type OrdersDeps = {
  repo: OrdersRepo;
  pey: { createPush: typeof createPush; createQr: typeof createQr; getTransaction: typeof getTransaction };
  wa: { sendText: typeof sendText; sendImageBytes: typeof sendImageBytes };
  /** When set, every charge is for this amount instead of the order total (demo mode). */
  demoChargeCents?: number;
  now?: () => Date;
};

export type Ids = { restaurantId: string; customerId: string };

export type DraftItem = { dishId: string; qty: number; notes?: string };

export type DraftResult =
  | {
      ok: true;
      orderId: string;
      lines: { name: string; qty: number; subtotalCents: number; notes: string | null }[];
      totalCents: number;
    }
  | { ok: false; errors: { dishId: string; reason: "not_on_menu" | "sold_out" | "bad_qty" }[] };

export type ChargeResult =
  | { status: "charged"; orderNumber: number; chargedCents: number }
  | { status: "already_pending"; orderNumber: number }
  | { status: "no_draft" }
  | { status: "incomplete"; missing: string[] }
  /** The menu changed since the order was put together: it has to be quoted again. */
  | { status: "stale" }
  | { status: "no_mexican_phone" }
  | { status: "pey_error"; type: string }
  /** CoDi is not active for this fonda. The order waits to be paid at the counter. */
  | { status: "pay_at_counter"; orderNumber: number; totalCents: number };

export type QrResult =
  | { status: "sent"; orderNumber: number }
  | { status: "no_order" }
  | { status: "stale" }
  | { status: "pey_error"; type: string }
  /** pey devolvió el cobro, pero WhatsApp no aceptó la imagen. */
  | { status: "send_error" }
  /** The fonda's CLABE is not ACTIVE, so no QR is created. */
  | { status: "codi_unavailable" };

const PNG_SIGNATURE = "89504e470d0a1a0a";

/** pey a veces manda el PNG con un prefijo data-url o con saltos de línea. Si no es un PNG, WhatsApp lo acepta y no lo muestra. */
function qrPng(raw: string): Buffer | null {
  const cleaned = raw.replace(/^data:image\/[a-z0-9.+-]+;base64,/i, "").replace(/\s/g, "");
  if (!cleaned) return null;
  const png = Buffer.from(cleaned, "base64");
  if (png.subarray(0, 8).toString("hex") !== PNG_SIGNATURE) return null;
  return png;
}

const MAX_QTY = 50;
const NOTE_MAX = 200;

function cleanNote(notes: string | undefined): string | null {
  const text = notes?.replace(/\s+/g, " ").trim();
  if (!text) return null;
  return text.slice(0, NOTE_MAX);
}

/** How long past its expiry a charge is kept open when pey cannot say whether it was paid. */
const LOOKUP_GRACE_MS = 60 * 60 * 1000;

export function createOrdersService(deps: OrdersDeps) {
  const { repo, pey, wa } = deps;
  const now = deps.now ?? (() => new Date());
  const demo = deps.demoChargeCents !== undefined;
  const amountFor = (order: Order) => deps.demoChargeCents ?? order.totalCents;
  const expiry = () => new Date(now().getTime() + CHARGE_TTL_SECONDS * 1000);

  async function parties(p: Ids): Promise<{ restaurant: Restaurant; customer: Customer }> {
    const [restaurant, customer] = await Promise.all([repo.getRestaurant(p.restaurantId), repo.getCustomer(p.customerId)]);
    if (!restaurant) throw new Error(`Restaurante ${p.restaurantId} no existe`);
    if (!customer) throw new Error(`Cliente ${p.customerId} no existe`);
    return { restaurant, customer };
  }

  /** Sends a WhatsApp message and keeps it in the conversation history. */
  async function notify(
    restaurant: Restaurant,
    customer: Customer,
    message: { kind: "text"; body: string } | { kind: "image"; png: Buffer; caption: string },
  ): Promise<void> {
    if (!restaurant.waPhoneNumberId) throw new Error(`El restaurante ${restaurant.id} no tiene número de WhatsApp`);
    const { waMessageId } =
      message.kind === "text"
        ? await wa.sendText(restaurant.waPhoneNumberId, customer.waId, message.body)
        : await wa.sendImageBytes(restaurant.waPhoneNumberId, customer.waId, message.png, message.caption);
    await repo.saveOutbound({
      restaurantId: restaurant.id,
      customerId: customer.id,
      kind: message.kind,
      body: message.kind === "text" ? message.body : message.caption,
      waMessageId,
    });
  }

  /** A draft nobody confirmed on the day it was started. */
  const leftFromAnotherDay = (draft: Order) => businessDay(draft.createdAt) !== businessDay(now());

  /**
   * Creates or replaces the customer's draft. Prices always come from today's
   * published menu, never from the caller. Every order is to go.
   */
  async function setDraft(p: Ids & { items: DraftItem[] }): Promise<DraftResult> {
    const menu = await repo.currentMenu(p.restaurantId, businessDay(now()));
    const dishes = new Map((menu?.dishes ?? []).map((d) => [d.id, d]));

    const errors: Extract<DraftResult, { ok: false }>["errors"] = [];
    const lines: OrderLine[] = [];
    for (const item of p.items) {
      const dish = dishes.get(item.dishId);
      if (!dish) errors.push({ dishId: item.dishId, reason: "not_on_menu" });
      else if (!dish.available) errors.push({ dishId: item.dishId, reason: "sold_out" });
      else if (!Number.isInteger(item.qty) || item.qty < 1 || item.qty > MAX_QTY) {
        errors.push({ dishId: item.dishId, reason: "bad_qty" });
      } else {
        lines.push({
          dishId: dish.id,
          name: dish.name,
          unitPriceCents: dish.priceCents,
          qty: item.qty,
          notes: cleanNote(item.notes),
        });
      }
    }
    if (errors.length > 0 || !menu) return { ok: false, errors };

    const draft =
      (await repo.findOrder(p.restaurantId, p.customerId, "draft")) ??
      (await repo.createDraft({ restaurantId: p.restaurantId, customerId: p.customerId, menuId: menu.menuId }));

    const totalCents = lines.reduce((sum, l) => sum + l.unitPriceCents * l.qty, 0);
    await repo.saveDraft(draft.id, {
      menuId: menu.menuId,
      service: "llevar",
      tableLabel: null,
      totalCents,
      lines,
      // The kitchen's board lists today's orders, so a draft from another day takes today's date.
      ...(leftFromAnotherDay(draft) ? { createdAt: now() } : {}),
    });

    return {
      ok: true,
      orderId: draft.id,
      lines: lines.map((l) => ({
        name: l.name,
        qty: l.qty,
        subtotalCents: l.unitPriceCents * l.qty,
        notes: l.notes,
      })),
      totalCents,
    };
  }

  async function incomplete(draft: Order): Promise<string[]> {
    return draft.totalCents <= 0 || (await repo.getLines(draft.id)).length === 0 ? ["items"] : [];
  }

  /**
   * Whether the draft has to be quoted again: started on another day or to eat in, another
   * day's menu, or a dish that was removed, sold out or repriced after the total was quoted.
   */
  async function stale(draft: Order): Promise<boolean> {
    // A menu can be published again on another day and keep its id.
    if (leftFromAnotherDay(draft)) return true;
    // Put together while the fondas still took orders to eat in.
    if (draft.service !== "llevar") return true;
    const menu = await repo.currentMenu(draft.restaurantId, businessDay(now()));
    if (!menu || menu.menuId !== draft.menuId) return true;
    const dishes = new Map(menu.dishes.map((d) => [d.id, d]));
    return (await repo.getLines(draft.id)).some((line) => {
      const dish = dishes.get(line.dishId);
      return !dish || !dish.available || dish.priceCents !== line.unitPriceCents;
    });
  }

  /**
   * A reconcile pass running while pey was being called may have expired the
   * order just claimed. Now that it has a live charge, it waits for payment again.
   */
  async function reclaim(orderId: string): Promise<void> {
    try {
      await repo.moveOrder(orderId, ["expired"], "awaiting_payment");
    } catch (err) {
      console.error(`[orders] no se pudo reactivar el pedido ${orderId}`, err);
    }
  }

  /** What the customer is told was charged. Differs from the order total in demo mode. */
  function amountText(chargedCents: number, order: Order): string {
    return chargedCents === order.totalCents
      ? formatMXN(chargedCents)
      : `${formatMXN(chargedCents)} (cobro de demostración; tu pedido es de ${formatMXN(order.totalCents)})`;
  }

  function qrCaption(restaurant: Restaurant, order: Order, chargedCents: number): string {
    const demoLine =
      demo && chargedCents !== order.totalCents ? ` El cobro de demostración es de ${formatMXN(chargedCents)}.` : "";
    return `Escanea este código con la app de tu banco (opción CoDi) para pagar ${amountText(chargedCents, order)} de tu pedido #${order.number}.${demoLine} El cobro entra a ${restaurant.accountHolderName}, CLABE terminación ${restaurant.clabeLast4}. Vence en 6 minutos.`;
  }

  /** Turns the draft into an order awaiting payment and sends the CoDi request to the customer's phone. */
  async function confirmAndCharge(p: Ids): Promise<ChargeResult> {
    await reconcileExpired(p.restaurantId);
    const pending = await repo.findOrder(p.restaurantId, p.customerId, "awaiting_payment");
    if (pending) return { status: "already_pending", orderNumber: pending.number };

    const draft = await repo.findOrder(p.restaurantId, p.customerId, "draft");
    if (!draft) {
      const counter = await repo.findOrder(p.restaurantId, p.customerId, "pay_at_counter");
      if (counter) return { status: "pay_at_counter", orderNumber: counter.number, totalCents: counter.totalCents };
      return { status: "no_draft" };
    }
    const missing = await incomplete(draft);
    if (missing.length > 0) return { status: "incomplete", missing };
    if (await stale(draft)) return { status: "stale" };

    const { restaurant, customer } = await parties(p);
    const collector = activeCollector(restaurant);
    if (!collector) {
      const open = await repo.findOrder(p.restaurantId, p.customerId, "pay_at_counter");
      if (open) return { status: "pay_at_counter", orderNumber: open.number, totalCents: open.totalCents };
      if (!(await repo.moveOrder(draft.id, ["draft"], "pay_at_counter"))) {
        const counter = await repo.findOrder(p.restaurantId, p.customerId, "pay_at_counter");
        return {
          status: "pay_at_counter",
          orderNumber: counter?.number ?? draft.number,
          totalCents: counter?.totalCents ?? draft.totalCents,
        };
      }
      return { status: "pay_at_counter", orderNumber: draft.number, totalCents: draft.totalCents };
    }
    if (!customer.phone10) return { status: "no_mexican_phone" };

    // Claim the order before calling pey, so two confirmations in a row cannot both charge.
    if (!(await repo.moveOrder(draft.id, ["draft"], "awaiting_payment"))) {
      return { status: "already_pending", orderNumber: draft.number };
    }
    const amountCents = amountFor(draft);
    try {
      const { transactionId } = await pey.createPush({
        amountCents,
        phone10: customer.phone10,
        concept: buildConcept(draft.number, restaurant.name, demo),
        numRef: buildNumRef(draft.number),
        metadata: { orderId: draft.id, restaurantId: restaurant.id },
        bankAccountId: collector.bankAccountId,
      });
      await repo.createCharge({
        orderId: draft.id,
        kind: "pn",
        transactionId,
        qrId: null,
        amountCents,
        expiresAt: expiry(),
      });
      await reclaim(draft.id);
    } catch (err) {
      await repo.moveOrder(draft.id, ["awaiting_payment"], "draft");
      if (err instanceof PeyError) {
        console.error(`[orders] cobro push del pedido ${draft.id} rechazado: ${err.status} ${err.type}: ${err.message}`);
        return { status: "pey_error", type: err.type };
      }
      throw err;
    }
    return { status: "charged", orderNumber: draft.number, chargedCents: amountCents };
  }

  /**
   * Sends a CoDi QR for the order awaiting payment, or for a complete draft
   * (the way to pay for numbers that cannot receive the push). With `onlyPending`
   * a draft is left alone, because nobody said the customer confirmed it.
   */
  async function requestQr(p: Ids, opts: { onlyPending?: boolean } = {}): Promise<QrResult> {
    await reconcileExpired(p.restaurantId);
    const { restaurant, customer } = await parties(p);
    const collector = activeCollector(restaurant);
    if (!collector) return { status: "codi_unavailable" };

    let order = await repo.findOrder(p.restaurantId, p.customerId, "awaiting_payment");
    let claimed = false;
    if (!order) {
      if (opts.onlyPending) return { status: "no_order" };
      const draft = await repo.findOrder(p.restaurantId, p.customerId, "draft");
      if (!draft || (await incomplete(draft)).length > 0) return { status: "no_order" };
      if (await stale(draft)) return { status: "stale" };
      if (!(await repo.moveOrder(draft.id, ["draft"], "awaiting_payment"))) return { status: "no_order" };
      order = draft;
      claimed = true;
    }

    const amountCents = amountFor(order);
    try {
      const qr = await pey.createQr({
        amountCents,
        concept: buildConcept(order.number, restaurant.name, demo),
        numRef: buildNumRef(order.number),
        metadata: { orderId: order.id, restaurantId: restaurant.id },
        bankAccountId: collector.bankAccountId,
      });
      const png = (await renderCodiQr(qr.qrString)) ?? (qr.qrImageBase64 ? qrPng(qr.qrImageBase64) : null);
      if (!png) throw new PeyError(502, "NO_QR_IMAGE", "pey no generó un PNG del QR");
      await repo.createCharge({
        orderId: order.id,
        kind: "qr",
        transactionId: null,
        qrId: qr.qrId,
        amountCents,
        expiresAt: expiry(),
      });
      if (claimed) await reclaim(order.id);
      await notify(restaurant, customer, {
        kind: "image",
        png,
        caption: qrCaption(restaurant, order, amountCents),
      });
    } catch (err) {
      if (claimed && !(await repo.hasPendingCharge(order.id))) {
        await repo.moveOrder(order.id, ["awaiting_payment"], "draft");
      }
      if (err instanceof PeyError) {
        console.error(`[orders] QR del pedido ${order.id} rechazado: ${err.status} ${err.type}: ${err.message}`);
        return { status: "pey_error", type: err.type };
      }
      if (err instanceof WhatsAppError) {
        console.error(
          `[orders] WhatsApp rechazó la imagen del QR del pedido ${order.id}: ${err.status} ${err.code ?? "-"}: ${err.message}`,
        );
        return { status: "send_error" };
      }
      throw err;
    }
    return { status: "sent", orderNumber: order.number };
  }

  /**
   * Records a received payment. Safe to call more than once for the same charge.
   * Resolves to "already_paid" when the order had been paid before, which for a
   * different charge of the same order means the customer paid twice.
   *
   * The order is marked first and the charge last: if anything fails in between,
   * the charge is still pending and the caller's retry goes through the same path.
   */
  async function markPaid(chargeId: string): Promise<"paid" | "already_paid"> {
    const charge = await repo.getCharge(chargeId);
    if (!charge) throw new Error(`Cobro ${chargeId} no existe`);
    const paidAt = now();
    // Money that lands after the charge expired still pays the order.
    const changed = await repo.moveOrder(
      charge.orderId,
      ["draft", "on_account", "awaiting_payment", "expired"],
      "paid",
      paidAt,
    );
    if (changed) await confirmToCustomer(charge);
    await repo.setChargeStatus(charge.id, "paid", paidAt);
    return changed ? "paid" : "already_paid";
  }

  async function confirmToCustomer(charge: Charge): Promise<void> {
    const order = await repo.getOrder(charge.orderId);
    if (!order) return;
    try {
      const { restaurant, customer } = await parties(order);
      const lines = await repo.getLines(order.id);
      const noted = lines.filter((line) => line.notes);
      const noteText = noted.length
        ? ` Indicaciones: ${noted.map((line) => `${line.qty} ${line.name}: ${line.notes}`).join("; ")}.`
        : "";
      await notify(restaurant, customer, {
        kind: "text",
        body: `✅ Pago recibido por ${amountText(charge.amountCents, order)}. Tu pedido #${order.number} ya está en preparación.${noteText}`,
      });
    } catch (err) {
      // The payment is already recorded; a failed confirmation must not make pey retry.
      console.error(`[orders] no se pudo avisar del pago del pedido ${order.id}`, err);
    }
  }

  /**
   * Thanks the customer once their order is delivered, with the Google review
   * link when the fonda set one. Off unless the fonda turned it on. Never throws:
   * the order is already delivered.
   */
  async function thankForDelivery(orderId: string): Promise<void> {
    const order = await repo.getOrder(orderId);
    if (!order || order.status !== "delivered") return;
    try {
      const { restaurant, customer } = await parties(order);
      if (!restaurant.thankOnDelivery) return;
      const review = restaurant.googleReviewUrl
        ? `\n\nSi te gustó, nos ayudas mucho con una reseña en Google: ${restaurant.googleReviewUrl}`
        : "";
      await notify(restaurant, customer, {
        kind: "text",
        body: `🙏 ¡Gracias por tu pedido #${order.number}! Que lo disfrutes, te esperamos pronto en ${restaurant.name}.${review}`,
      });
    } catch (err) {
      console.error(`[orders] no se pudo agradecer el pedido ${order.id}`, err);
    }
  }

  /**
   * Closes charges whose 6 minutes ran out. Asks pey first, in case the payment
   * went through and its webhook never arrived. Resolves to how many expired.
   */
  async function reconcileExpired(restaurantId: string): Promise<number> {
    let expired = 0;
    for (const charge of await repo.expiredPendingCharges(restaurantId, now())) {
      try {
        if (charge.transactionId) {
          let paid = false;
          try {
            paid = (await pey.getTransaction(charge.transactionId)).status === "PAID";
          } catch (err) {
            // Keep asking for a while. After that the charge is closed so the customer is not
            // locked out; a late webhook still pays an expired order.
            if (now().getTime() - charge.expiresAt.getTime() < LOOKUP_GRACE_MS) throw err;
          }
          if (paid) {
            await markPaid(charge.id);
            continue;
          }
        }
        await repo.setChargeStatus(charge.id, "expired");
        if (!(await repo.hasPendingCharge(charge.orderId))) {
          await repo.moveOrder(charge.orderId, ["awaiting_payment"], "expired");
        }
        expired += 1;
      } catch (err) {
        console.error(`[orders] no se pudo conciliar el cobro ${charge.id}`, err);
      }
    }
    // An order waiting for payment with nothing left to pay (a request that died between
    // claiming the order and creating its charge) would block the customer forever.
    for (const orderId of await repo.awaitingWithoutPendingCharge(restaurantId)) {
      try {
        await repo.moveOrder(orderId, ["awaiting_payment"], "expired");
      } catch (err) {
        console.error(`[orders] no se pudo vencer el pedido ${orderId}`, err);
      }
    }
    return expired;
  }

  return { setDraft, confirmAndCharge, requestQr, markPaid, reconcileExpired, thankForDelivery };
}

export type OrdersService = ReturnType<typeof createOrdersService>;
