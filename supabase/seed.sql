-- Demo restaurant. Set wa_phone_number_id to the WhatsApp Cloud API phone number id.
insert into public.restaurants (name, wa_phone_number_id)
values ('Fonda Doña Mary', null)
on conflict do nothing;
