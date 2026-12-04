-- Pa' llevar: initial schema.
-- All money is stored as integer centavos. The server writes with the service
-- role; panel users only read rows of restaurants they belong to.

create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null,
  wa_phone_number_id text unique,
  pey_bank_account_id text
);

create table public.memberships (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null references auth.users (id) on delete cascade,
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  unique (user_id, restaurant_id)
);

create table public.menus (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  business_day date not null,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  photo_path text,
  image_url text
);
create index menus_restaurant_day_idx on public.menus (restaurant_id, business_day);

create table public.dishes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  menu_id uuid not null references public.menus (id) on delete cascade,
  name text not null,
  description text not null default '',
  emoji text not null default '',
  category text not null default '',
  price_cents integer not null check (price_cents > 0),
  available boolean not null default true,
  position integer not null default 0
);
create index dishes_menu_idx on public.dishes (menu_id);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  wa_id text not null,
  phone10 text,
  name text,
  unique (restaurant_id, wa_id)
);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  customer_id uuid not null references public.customers (id) on delete cascade,
  direction text not null check (direction in ('in', 'out')),
  kind text not null default 'text',
  body text not null default '',
  wa_message_id text unique
);
create index messages_customer_idx on public.messages (customer_id, created_at);
create index messages_restaurant_idx on public.messages (restaurant_id, created_at);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  customer_id uuid not null references public.customers (id) on delete cascade,
  menu_id uuid not null references public.menus (id),
  number integer not null,
  service text check (service in ('mesa', 'llevar')),
  table_label text,
  status text not null default 'draft'
    check (status in ('draft', 'awaiting_payment', 'paid', 'delivered', 'expired', 'cancelled')),
  total_cents integer not null default 0 check (total_cents >= 0),
  paid_at timestamptz,
  unique (restaurant_id, number)
);
create index orders_restaurant_idx on public.orders (restaurant_id, created_at desc);
create index orders_customer_idx on public.orders (customer_id);
-- A customer has at most one draft and one order awaiting payment per restaurant.
create unique index orders_one_draft_idx on public.orders (restaurant_id, customer_id) where status = 'draft';
create unique index orders_one_pending_idx on public.orders (restaurant_id, customer_id) where status = 'awaiting_payment';

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  order_id uuid not null references public.orders (id) on delete cascade,
  dish_id uuid references public.dishes (id) on delete set null,
  dish_name text not null,
  unit_price_cents integer not null check (unit_price_cents > 0),
  qty integer not null check (qty between 1 and 50),
  notes text
);
create index order_items_order_idx on public.order_items (order_id);

create table public.charges (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  order_id uuid not null references public.orders (id) on delete cascade,
  kind text not null check (kind in ('pn', 'qr')),
  pey_transaction_id text unique,
  pey_qr_id text unique,
  amount_cents integer not null check (amount_cents > 0),
  status text not null default 'pending' check (status in ('pending', 'paid', 'expired')),
  expires_at timestamptz not null,
  paid_at timestamptz
);
create index charges_order_idx on public.charges (order_id);
create index charges_pending_idx on public.charges (expires_at) where status = 'pending';

create table public.pey_events (
  webhook_id text primary key,
  created_at timestamptz not null default now(),
  type text not null,
  payload jsonb not null,
  note text
);

-- Next order number for a restaurant. The advisory lock serialises concurrent callers.
create function public.next_order_number(p_restaurant uuid)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  n integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_restaurant::text, 0));
  select coalesce(max(o.number), 0) + 1 into n from public.orders o where o.restaurant_id = p_restaurant;
  return n;
end;
$$;
revoke execute on function public.next_order_number(uuid) from public, anon, authenticated;

-- Restaurants the current panel user belongs to.
create function public.my_restaurant_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.restaurant_id from public.memberships m where m.user_id = (select auth.uid());
$$;
revoke execute on function public.my_restaurant_ids() from public, anon;
grant execute on function public.my_restaurant_ids() to authenticated;

alter table public.restaurants enable row level security;
alter table public.memberships enable row level security;
alter table public.menus enable row level security;
alter table public.dishes enable row level security;
alter table public.customers enable row level security;
alter table public.messages enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.charges enable row level security;
alter table public.pey_events enable row level security;

-- Read-only policies for panel users. All writes go through the server
-- (service role) after it checks the session, so there are no write policies.
create policy restaurants_select on public.restaurants for select to authenticated
  using (id in (select public.my_restaurant_ids()));
create policy memberships_select on public.memberships for select to authenticated
  using (user_id = (select auth.uid()));
create policy menus_select on public.menus for select to authenticated
  using (restaurant_id in (select public.my_restaurant_ids()));
create policy dishes_select on public.dishes for select to authenticated
  using (exists (select 1 from public.menus m where m.id = menu_id
                 and m.restaurant_id in (select public.my_restaurant_ids())));
create policy customers_select on public.customers for select to authenticated
  using (restaurant_id in (select public.my_restaurant_ids()));
create policy messages_select on public.messages for select to authenticated
  using (restaurant_id in (select public.my_restaurant_ids()));
create policy orders_select on public.orders for select to authenticated
  using (restaurant_id in (select public.my_restaurant_ids()));
create policy order_items_select on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id
                 and o.restaurant_id in (select public.my_restaurant_ids())));
create policy charges_select on public.charges for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id
                 and o.restaurant_id in (select public.my_restaurant_ids())));
-- pey_events: no policies, service role only.

alter publication supabase_realtime add table public.orders, public.messages;

insert into storage.buckets (id, name, public) values ('menus', 'menus', true)
on conflict (id) do nothing;
