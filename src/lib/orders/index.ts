import { env } from "@/lib/env";
import { createPush, createQr, getTransaction } from "@/lib/pey/client";
import { sendImageBytesForRestaurant, sendTextForRestaurant } from "@/lib/whatsapp/send";
import { createOrdersPanel, type OrdersPanel } from "./panel";
import { createOrdersService, type OrdersService } from "./service";
import { supabaseOrdersRepo } from "./supabase-repo";

let service: OrdersService | undefined;

/** The orders service wired to Supabase, pey and WhatsApp. Server only. */
export function orders(): OrdersService {
  service ??= createOrdersService({
    repo: supabaseOrdersRepo(),
    pey: { createPush, createQr, getTransaction },
    wa: { sendText: sendTextForRestaurant, sendImageBytes: sendImageBytesForRestaurant },
    demoChargeCents: env.DEMO_CHARGE_CENTS,
  });
  return service;
}

let panel: OrdersPanel | undefined;

/** The owner's order operations. Server only. */
export function ordersPanel(): OrdersPanel {
  panel ??= createOrdersPanel({ repo: supabaseOrdersRepo() });
  return panel;
}

export type { ChargeResult, DraftItem, DraftResult, Ids, OrdersService, QrResult } from "./service";
