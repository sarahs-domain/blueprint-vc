-- Demo catalog for local development and the first hosted setup (synthetic data).
-- Stable ids so reruns are idempotent. Demo users are not seeded here: see supabase/README.md.
insert into public.categories (id, name, active) values
  ('ce717b3c-69c9-5b12-be22-8c6b6655b447', 'Bedroom', true),
  ('6f9400d1-9e8e-5233-bcdd-5b4334a4ec89', 'Living room', true),
  ('ae3933fc-1cef-50b5-b253-5f2d65e6423b', 'Office', true),
  ('50cea172-c6bc-5364-bca9-b335426d022c', 'Dining', true),
  ('3b6e163e-908d-5274-a896-bd7a91614286', 'Storage', true),
  ('ce880e74-8d35-5964-b79d-b7968b69ce30', 'Decor', true)
on conflict (id) do nothing;

insert into public.furniture (id, name, category_id, default_width, default_length, status) values
  ('9196714a-00d1-5877-8e1f-bdb5dff24eb1', 'Double bed', 'ce717b3c-69c9-5b12-be22-8c6b6655b447', 1.6, 2.0, 'active'),
  ('ca3e07a7-9cdf-5759-a17e-124b88f665eb', 'Single bed', 'ce717b3c-69c9-5b12-be22-8c6b6655b447', 0.9, 2.0, 'active'),
  ('d4538db4-4c25-59c2-8f7e-b60f5ed843d8', 'Nightstand', 'ce717b3c-69c9-5b12-be22-8c6b6655b447', 0.45, 0.4, 'active'),
  ('06092e31-b290-59e1-93e8-b6ca9bed2af1', 'Dresser', 'ce717b3c-69c9-5b12-be22-8c6b6655b447', 1.0, 0.5, 'active'),
  ('c60f1c56-d362-547f-9915-8ba75edc1423', 'Sofa (3-seat)', '6f9400d1-9e8e-5233-bcdd-5b4334a4ec89', 2.1, 0.9, 'active'),
  ('2369df83-2fd0-5b83-b674-fb33949abd4b', 'Armchair', '6f9400d1-9e8e-5233-bcdd-5b4334a4ec89', 0.85, 0.85, 'active'),
  ('cb4ebc6d-79b9-54d9-aacd-082040722015', 'Coffee table', '6f9400d1-9e8e-5233-bcdd-5b4334a4ec89', 1.1, 0.6, 'active'),
  ('761c4710-25cd-5508-b36c-d54fcd44cfd4', 'TV stand', '6f9400d1-9e8e-5233-bcdd-5b4334a4ec89', 1.6, 0.4, 'active'),
  ('00160a04-a681-56bd-bb3a-39d8971a754f', 'Desk', 'ae3933fc-1cef-50b5-b253-5f2d65e6423b', 1.4, 0.7, 'active'),
  ('1561ed09-5c99-5cd1-907c-2b2c5e13d72d', 'Small desk', 'ae3933fc-1cef-50b5-b253-5f2d65e6423b', 1.0, 0.6, 'active'),
  ('8709924c-00cc-5af8-ac89-dbfb7ff73975', 'Office chair', 'ae3933fc-1cef-50b5-b253-5f2d65e6423b', 0.6, 0.6, 'active'),
  ('145a49fa-baef-5063-9ee7-3e378a7278e0', 'Dining table', '50cea172-c6bc-5364-bca9-b335426d022c', 1.6, 0.9, 'active'),
  ('a1b48cba-e5fa-54a4-929c-ee2acb9ad33e', 'Dining chair', '50cea172-c6bc-5364-bca9-b335426d022c', 0.45, 0.5, 'active'),
  ('870c1786-0526-5932-b833-02492e4563ad', 'Sideboard', '50cea172-c6bc-5364-bca9-b335426d022c', 1.6, 0.45, 'active'),
  ('b2f5106a-0b0c-511a-99fb-fa41ef45daf4', 'Wardrobe', '3b6e163e-908d-5274-a896-bd7a91614286', 1.2, 0.6, 'active'),
  ('f6045ebd-420c-58eb-a350-f3bc50089826', 'Bookshelf', '3b6e163e-908d-5274-a896-bd7a91614286', 0.8, 0.35, 'active'),
  ('01976340-802f-58a7-ae1e-eeb6abf651e5', 'Filing cabinet', '3b6e163e-908d-5274-a896-bd7a91614286', 0.45, 0.6, 'active'),
  ('0f3e0564-fd73-5b30-9bf0-aabe29bee98a', 'Floor plant', 'ce880e74-8d35-5964-b79d-b7968b69ce30', 0.45, 0.45, 'active'),
  ('4d290fc2-7a5f-5c6b-b038-cd955f4fdeb5', 'Floor lamp', 'ce880e74-8d35-5964-b79d-b7968b69ce30', 0.4, 0.4, 'active'),
  ('9e6c06d9-7509-5576-88e1-adae4a0bc9d7', 'Vintage armchair', '6f9400d1-9e8e-5233-bcdd-5b4334a4ec89', 0.8, 0.8, 'inactive')
on conflict (id) do nothing;
