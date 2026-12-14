-- CLABE that receives this fonda's CoDi charges, and orders paid at the
-- counter while Banxico has not activated it. The full CLABE is never stored.
-- Additive: existing rows stay null and keep paying at the counter until the
-- owner registers a CLABE that pey marks ACTIVE.

alter table public.restaurants
  add column clabe_last4 text,
  add column account_holder_name text,
  add column codi_status text,
  add column codi_error text,
  add column codi_checked_at timestamptz;

alter table public.restaurants
  add constraint restaurants_clabe_last4_check
  check (clabe_last4 is null or clabe_last4 ~ '^[0-9]{4}$');

alter table public.restaurants
  add constraint restaurants_account_holder_name_check
  check (
    account_holder_name is null
    or char_length(btrim(account_holder_name)) between 1 and 255
  );

alter table public.restaurants
  add constraint restaurants_codi_status_check
  check (
    codi_status is null
    or codi_status in ('PENDING', 'PROCESSING', 'ACTIVE', 'ERROR')
  );

comment on column public.restaurants.clabe_last4 is
  'Last 4 digits of the CLABE. The full number is sent to pey and not stored.';
comment on column public.restaurants.codi_status is
  'pey codiStatus: PENDING, PROCESSING, ACTIVE or ERROR. Null until a CLABE is registered.';

alter table public.orders drop constraint if exists orders_status_check;

alter table public.orders
  add constraint orders_status_check
  check (status in (
    'draft',
    'on_account',
    'awaiting_payment',
    'pay_at_counter',
    'paid',
    'delivered',
    'expired',
    'cancelled'
  ));

-- One order waiting to be paid at the counter per customer, same idea as
-- orders_one_pending_idx for a CoDi charge.
create unique index orders_one_counter_idx
  on public.orders (restaurant_id, customer_id)
  where status = 'pay_at_counter';

-- RLS stays as in 0001: restaurants_select lets a member read the whole row,
-- including these columns. There is still no write policy. The panel writes
-- through the service role after it checks the session, and it never writes
-- the full CLABE because that column does not exist.
