-- How many tables the fonda has, and the data the panel needs to page
-- customers, conversations and a customer's order history without loading
-- every row. Additive: existing rows keep working (table_count null means
-- the bot does not enforce a range).

alter table public.restaurants
  add column table_count integer
  check (table_count is null or table_count between 1 and 200);

-- Latest message per customer, maintained by the insert trigger below, so the
-- conversation list can be ordered and paged from an index.
alter table public.customers
  add column last_message_at timestamptz,
  add column last_message_body text,
  add column last_message_kind text,
  add column last_message_direction text,
  add column last_message_actor text;

alter table public.customers
  add constraint customers_last_message_direction_chk
  check (last_message_direction is null or last_message_direction in ('in', 'out'));

alter table public.customers
  add constraint customers_last_message_actor_chk
  check (last_message_actor is null or last_message_actor in ('customer', 'bot', 'owner'));

create index customers_last_message_idx
  on public.customers (restaurant_id, last_message_at desc, id desc)
  where last_message_at is not null;

create index orders_customer_created_idx
  on public.orders (customer_id, created_at desc);

-- One page of customers, best spenders first. The panel counts rows itself
-- and passes the offset. Service role only: it does not check auth.uid().
create function public.customer_stats_page(
  p_restaurant uuid,
  p_limit integer,
  p_offset integer
)
returns table (
  id uuid,
  name text,
  phone10 text,
  wa_id text,
  orders integer,
  spent_cents bigint,
  last_order_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    c.id,
    c.name,
    c.phone10,
    c.wa_id,
    count(o.id) filter (where o.status in ('paid', 'delivered'))::integer as orders,
    coalesce(sum(o.total_cents) filter (where o.status in ('paid', 'delivered')), 0)::bigint as spent_cents,
    max(o.paid_at) filter (where o.status in ('paid', 'delivered')) as last_order_at
  from public.customers c
  left join public.orders o
    on o.customer_id = c.id
   and o.restaurant_id = c.restaurant_id
  where c.restaurant_id = p_restaurant
  group by c.id
  order by spent_cents desc, orders desc, c.name asc nulls last, c.id
  limit least(greatest(coalesce(p_limit, 20), 1), 100)
  offset greatest(coalesce(p_offset, 0), 0);
$$;

revoke all on function public.customer_stats_page(uuid, integer, integer) from public, anon, authenticated;
grant execute on function public.customer_stats_page(uuid, integer, integer) to service_role;

create function public.touch_customer_last_message()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update public.customers
  set
    last_message_at = new.created_at,
    last_message_body = new.body,
    last_message_kind = new.kind,
    last_message_direction = new.direction,
    last_message_actor = new.actor
  where id = new.customer_id
    and (last_message_at is null or last_message_at <= new.created_at);
  return new;
end;
$$;

revoke all on function public.touch_customer_last_message() from public, anon, authenticated;
grant execute on function public.touch_customer_last_message() to service_role;

create trigger messages_touch_customer
  after insert on public.messages
  for each row
  execute function public.touch_customer_last_message();

-- Conversations that already exist, so the first page is not empty until
-- the next message arrives.
update public.customers c
set
  last_message_at = m.created_at,
  last_message_body = m.body,
  last_message_kind = m.kind,
  last_message_direction = m.direction,
  last_message_actor = m.actor
from (
  select distinct on (customer_id)
    customer_id, created_at, body, kind, direction, actor
  from public.messages
  order by customer_id, created_at desc
) m
where c.id = m.customer_id;
