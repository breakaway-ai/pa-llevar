-- Thank-you message when an order is delivered, with an optional Google review link.
alter table public.restaurants
  add column thank_on_delivery boolean not null default false,
  add column google_review_url text check (google_review_url is null or google_review_url ~ '^https://');
