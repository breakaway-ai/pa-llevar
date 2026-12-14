import type { ChargeKind, ChargeStatus, CodiStatus, OrderStatus, ServiceKind } from "@/lib/db/types";

export type Restaurant = {
  id: string;
  name: string;
  waPhoneNumberId: string | null;
  bankAccountId: string | null;
  codiStatus: CodiStatus | null;
  accountHolderName: string | null;
  clabeLast4: string | null;
  /** Send a thank-you when an order is delivered. */
  thankOnDelivery?: boolean;
  googleReviewUrl?: string | null;
};

/** CoDi only when pey already marked this fonda's own CLABE as ACTIVE. */
export function activeCollector(restaurant: Restaurant): {
  bankAccountId: string;
  holderName: string;
  clabeLast4: string;
} | null {
  if (
    restaurant.codiStatus !== "ACTIVE" ||
    !restaurant.bankAccountId ||
    !restaurant.accountHolderName ||
    !restaurant.clabeLast4
  ) {
    return null;
  }
  return {
    bankAccountId: restaurant.bankAccountId,
    holderName: restaurant.accountHolderName,
    clabeLast4: restaurant.clabeLast4,
  };
}

export type Customer = { id: string; waId: string; phone10: string | null };

export type MenuDish = { id: string; name: string; priceCents: number; available: boolean };

export type Order = {
  id: string;
  restaurantId: string;
  customerId: string;
  menuId: string;
  number: number;
  service: ServiceKind | null;
  tableLabel: string | null;
  status: OrderStatus;
  totalCents: number;
  createdAt: Date;
};

export type OrderLine = {
  dishId: string;
  name: string;
  unitPriceCents: number;
  qty: number;
  notes: string | null;
};

export type Charge = {
  id: string;
  orderId: string;
  kind: ChargeKind;
  transactionId: string | null;
  qrId: string | null;
  amountCents: number;
  status: ChargeStatus;
  expiresAt: Date;
};

/** Storage the orders service needs. Supabase in production, in memory in tests. */
export type OrdersRepo = {
  getRestaurant(id: string): Promise<Restaurant | null>;
  getCustomer(id: string): Promise<Customer | null>;
  /** The published menu of that business day, if any. */
  currentMenu(restaurantId: string, businessDay: string): Promise<{ menuId: string; dishes: MenuDish[] } | null>;
  findOrder(
    restaurantId: string,
    customerId: string,
    status: "draft" | "awaiting_payment" | "pay_at_counter",
  ): Promise<Order | null>;
  getOrder(id: string): Promise<Order | null>;
  createDraft(p: { restaurantId: string; customerId: string; menuId: string }): Promise<Order>;
  saveDraft(
    orderId: string,
    p: {
      menuId: string;
      service: ServiceKind | null;
      tableLabel: string | null;
      totalCents: number;
      lines: OrderLine[];
      /** Restarts the order's date, for a draft picked up on a later day. */
      createdAt?: Date;
    },
  ): Promise<void>;
  getLines(orderId: string): Promise<OrderLine[]>;
  /** Changes the status only if the order is in one of `from`. Resolves to whether it changed. */
  moveOrder(orderId: string, from: OrderStatus[], to: OrderStatus, paidAt?: Date): Promise<boolean>;
  createCharge(p: {
    orderId: string;
    kind: ChargeKind;
    transactionId: string | null;
    qrId: string | null;
    amountCents: number;
    expiresAt: Date;
  }): Promise<Charge>;
  getCharge(id: string): Promise<Charge | null>;
  setChargeStatus(id: string, status: ChargeStatus, paidAt?: Date): Promise<void>;
  /** Pending charges of the restaurant whose time ran out. */
  expiredPendingCharges(restaurantId: string, now: Date): Promise<Charge[]>;
  hasPendingCharge(orderId: string): Promise<boolean>;
  /** Ids of the restaurant's orders that wait for payment but have no pending charge. */
  awaitingWithoutPendingCharge(restaurantId: string): Promise<string[]>;
  saveOutbound(p: {
    restaurantId: string;
    customerId: string;
    kind: "text" | "image";
    body: string;
    waMessageId: string;
  }): Promise<void>;
};
