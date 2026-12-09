-- Open tabs (en cuenta), the bot's tone, and a per-customer lock so a burst of
-- WhatsApp messages is answered once. Additive: pay-first orders are unchanged
-- (tab defaults to false, bot_tone null keeps the original voice).

alter table public.orders drop constraint if exists orders_status_check;

alter table public.orders
  add constraint orders_status_check
  check (status in (
    'draft',
    'on_account',
    'awaiting_payment',
    'paid',
    'delivered',
    'expired',
    'cancelled'
  ));

alter table public.orders
  add column tab boolean not null default false;

create unique index orders_one_tab_idx
  on public.orders (restaurant_id, customer_id)
  where status = 'on_account';

alter table public.restaurants
  add column bot_tone text
  check (bot_tone is null or bot_tone in ('calido', 'amiguero', 'formal', 'relajado', 'de_la_casa'));

alter table public.customers
  add column bot_lock text,
  add column bot_lock_at timestamptz;

-- One handler at a time per customer. A lock older than p_stale_seconds is stolen
-- so a crashed run cannot silence the chat. Service role only.
create function public.claim_bot_lock(p_customer uuid, p_owner text, p_stale_seconds integer)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  got uuid;
begin
  update public.customers
  set bot_lock = p_owner, bot_lock_at = now()
  where id = p_customer
    and (
      bot_lock is null
      or bot_lock_at is null
      or bot_lock_at < now() - make_interval(secs => greatest(p_stale_seconds, 1))
    )
  returning id into got;
  return got is not null;
end;
$$;

create function public.release_bot_lock(p_customer uuid, p_owner text)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.customers
  set bot_lock = null, bot_lock_at = null
  where id = p_customer and bot_lock = p_owner;
end;
$$;

revoke all on function public.claim_bot_lock(uuid, text, integer) from public, anon, authenticated;
revoke all on function public.release_bot_lock(uuid, text) from public, anon, authenticated;
grant execute on function public.claim_bot_lock(uuid, text, integer) to service_role;
grant execute on function public.release_bot_lock(uuid, text) to service_role;
