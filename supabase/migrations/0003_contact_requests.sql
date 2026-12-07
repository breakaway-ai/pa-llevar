-- Fondas that ask for an account from the landing. Accounts are created by hand,
-- so this is only an inbox. No policies: only the service role reads or writes.

create table public.contact_requests (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  name text not null check (char_length(name) between 2 and 80),
  restaurant_name text not null check (char_length(restaurant_name) between 2 and 80),
  phone10 text not null check (phone10 ~ '^[0-9]{10}$'),
  email text not null check (char_length(email) between 3 and 254),
  message text not null default '' check (char_length(message) <= 1000),
  handled_at timestamptz
);

alter table public.contact_requests enable row level security;
revoke all on table public.contact_requests from public, anon, authenticated;
grant select, insert, update, delete on table public.contact_requests to service_role;
