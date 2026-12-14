// Hand-written to mirror supabase/migrations/0001_init.sql.
// Kept by hand on purpose: the generated types turn status, kind and service into plain
// strings (they are check constraints, not enums). Columns verified against the live schema.

type Table<Row, Optional extends keyof Row> = {
  Row: Row;
  Insert: Omit<Row, Optional> & Partial<Pick<Row, Optional>>;
  Update: Partial<Row>;
  Relationships: [];
};

type Base = { id: string; created_at: string };

export type MenuStatus = "draft" | "published" | "archived";
export type OrderStatus =
  | "draft"
  | "on_account"
  | "awaiting_payment"
  | "pay_at_counter"
  | "paid"
  | "delivered"
  | "expired"
  | "cancelled";
/** pey codiStatus. Null until the fonda registers a CLABE. */
export type CodiStatus = "PENDING" | "PROCESSING" | "ACTIVE" | "ERROR";
export type ServiceKind = "mesa" | "llevar";
export type ChargeKind = "pn" | "qr";
export type ChargeStatus = "pending" | "paid" | "expired";

export type RestaurantRow = Base & {
  name: string;
  wa_phone_number_id: string | null;
  pey_bank_account_id: string | null;
  /** Last 4 digits only. The full CLABE is never stored. */
  clabe_last4: string | null;
  account_holder_name: string | null;
  codi_status: CodiStatus | null;
  codi_error: string | null;
  codi_checked_at: string | null;
  wa_waba_id: string | null;
  wa_display_phone: string | null;
  wa_connected_at: string | null;
  thank_on_delivery: boolean;
  google_review_url: string | null;
  /** Unused: every order is to go. Kept because the column exists. */
  table_count: number | null;
  /** Voice preset. Null keeps the original cálido voice. */
  bot_tone: string | null;
};
export type WhatsAppCredentialRow = {
  restaurant_id: string;
  created_at: string;
  updated_at: string;
  access_token: string;
  webhook_override_at: string | null;
  webhook_error: string | null;
};
export type BotPauseReason = "owner_reply" | "panel";
export type MessageActor = "customer" | "bot" | "owner";
export type MembershipRow = Base & { user_id: string; restaurant_id: string };
export type MenuRow = Base & {
  restaurant_id: string;
  business_day: string;
  status: MenuStatus;
  photo_path: string | null;
  image_url: string | null;
};
export type DishRow = Base & {
  menu_id: string;
  name: string;
  description: string;
  emoji: string;
  category: string;
  price_cents: number;
  available: boolean;
  position: number;
};
export type CustomerRow = Base & {
  restaurant_id: string;
  wa_id: string;
  phone10: string | null;
  name: string | null;
  bot_paused_manual: boolean;
  bot_paused_until: string | null;
  bot_pause_reason: BotPauseReason | null;
  /** Preview of the latest message, kept so the chat list can be paged. */
  last_message_at: string | null;
  last_message_body: string | null;
  last_message_kind: string | null;
  last_message_direction: "in" | "out" | null;
  last_message_actor: MessageActor | null;
  /** WhatsApp message id that currently owns the reply, so a burst is answered once. */
  bot_lock: string | null;
  bot_lock_at: string | null;
};
export type MessageRow = Base & {
  restaurant_id: string;
  customer_id: string;
  direction: "in" | "out";
  kind: string;
  body: string;
  wa_message_id: string | null;
  actor: MessageActor | null;
  /** The bot's turn as AI SDK ModelMessages (tool calls, results, text). See 0004. */
  model_messages: unknown[] | null;
};
export type OrderRow = Base & {
  restaurant_id: string;
  customer_id: string;
  menu_id: string;
  number: number;
  service: ServiceKind | null;
  table_label: string | null;
  status: OrderStatus;
  total_cents: number;
  paid_at: string | null;
  /** Unused: there are no dine-in tabs. Kept because the column exists. */
  tab: boolean;
};
export type OrderItemRow = Base & {
  order_id: string;
  dish_id: string | null;
  dish_name: string;
  unit_price_cents: number;
  qty: number;
  notes: string | null;
};
export type ChargeRow = Base & {
  order_id: string;
  kind: ChargeKind;
  pey_transaction_id: string | null;
  pey_qr_id: string | null;
  amount_cents: number;
  status: ChargeStatus;
  expires_at: string;
  paid_at: string | null;
};
export type PeyEventRow = {
  webhook_id: string;
  created_at: string;
  type: string;
  payload: unknown;
  note: string | null;
};

export type ContactRequestRow = Base & {
  name: string;
  restaurant_name: string;
  phone10: string;
  email: string;
  message: string;
  handled_at: string | null;
};

type Auto = "id" | "created_at";

export type Database = {
  public: {
    Tables: {
      restaurants: Table<
        RestaurantRow,
        | Auto
        | "wa_phone_number_id"
        | "pey_bank_account_id"
        | "clabe_last4"
        | "account_holder_name"
        | "codi_status"
        | "codi_error"
        | "codi_checked_at"
        | "wa_waba_id"
        | "wa_display_phone"
        | "wa_connected_at"
        | "thank_on_delivery"
        | "google_review_url"
        | "table_count"
        | "bot_tone"
      >;
      whatsapp_credentials: Table<
        WhatsAppCredentialRow,
        "created_at" | "updated_at" | "webhook_override_at" | "webhook_error"
      >;
      memberships: Table<MembershipRow, Auto>;
      menus: Table<MenuRow, Auto | "status" | "photo_path" | "image_url">;
      dishes: Table<DishRow, Auto | "description" | "emoji" | "category" | "available" | "position">;
      customers: Table<
        CustomerRow,
        | Auto
        | "phone10"
        | "name"
        | "bot_paused_manual"
        | "bot_paused_until"
        | "bot_pause_reason"
        | "last_message_at"
        | "last_message_body"
        | "last_message_kind"
        | "last_message_direction"
        | "last_message_actor"
        | "bot_lock"
        | "bot_lock_at"
      >;
      messages: Table<MessageRow, Auto | "kind" | "body" | "wa_message_id" | "actor" | "model_messages">;
      orders: Table<OrderRow, Auto | "service" | "table_label" | "status" | "total_cents" | "paid_at" | "tab">;
      order_items: Table<OrderItemRow, Auto | "dish_id" | "notes">;
      charges: Table<ChargeRow, Auto | "pey_transaction_id" | "pey_qr_id" | "status" | "paid_at">;
      pey_events: Table<PeyEventRow, "created_at" | "note">;
      contact_requests: Table<ContactRequestRow, Auto | "message" | "handled_at">;
    };
    Views: Record<string, never>;
    Functions: {
      next_order_number: { Args: { p_restaurant: string }; Returns: number };
      my_restaurant_ids: { Args: Record<string, never>; Returns: string[] };
      customer_stats_page: {
        Args: { p_restaurant: string; p_limit: number; p_offset: number };
        Returns: {
          id: string;
          name: string | null;
          phone10: string | null;
          wa_id: string;
          orders: number;
          spent_cents: number;
          last_order_at: string | null;
        }[];
      };
      claim_bot_lock: {
        Args: { p_customer: string; p_owner: string; p_stale_seconds: number };
        Returns: boolean;
      };
      release_bot_lock: {
        Args: { p_customer: string; p_owner: string };
        Returns: undefined;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};
