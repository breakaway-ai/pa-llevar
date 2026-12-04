-- Per-restaurant WhatsApp (Embedded Signup) and bot handoff.
-- The access token never sits on restaurants: that table is readable by the
-- owner. whatsapp_credentials has no policies, so only the service role can
-- read the ciphertext.

alter table public.restaurants
  add column wa_waba_id text,
  add column wa_display_phone text,
  add column wa_connected_at timestamptz;

create unique index restaurants_wa_waba_id_idx
  on public.restaurants (wa_waba_id)
  where wa_waba_id is not null;

create table public.whatsapp_credentials (
  restaurant_id uuid primary key references public.restaurants (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  access_token text not null,
  webhook_override_at timestamptz,
  webhook_error text
);

alter table public.whatsapp_credentials enable row level security;
revoke all on table public.whatsapp_credentials from public, anon, authenticated;
grant select, insert, update, delete on table public.whatsapp_credentials to service_role;

alter table public.customers
  add column bot_paused_manual boolean not null default false,
  add column bot_paused_until timestamptz,
  add column bot_pause_reason text;

alter table public.customers
  add constraint customers_bot_pause_reason_chk
  check (bot_pause_reason is null or bot_pause_reason in ('owner_reply', 'panel'));

alter table public.messages
  add column actor text;

alter table public.messages
  add constraint messages_actor_chk
  check (actor is null or actor in ('customer', 'bot', 'owner'));
