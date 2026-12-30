-- Optional drawing for each catalog item, chosen by an admin (DECISIONS D-23).
-- null = match the drawing from the item name (the behavior before this column existed).
-- The allowed names must match SYMBOLS in src/components/FurnitureSymbol.tsx;
-- src/components/FurnitureSymbol.test.ts checks that they do.

alter table public.furniture
  add column symbol text
  constraint furniture_symbol_check check (symbol in (
    'bed', 'single-bed', 'crib', 'nightstand', 'dresser', 'wardrobe', 'sofa', 'armchair',
    'bench', 'coffee-table', 'tv', 'desk', 'chair', 'dining-table', 'sideboard', 'bookshelf',
    'cabinet', 'piano', 'rug', 'plant', 'lamp', 'sink', 'toilet', 'shower', 'bathtub',
    'kitchen-sink', 'stove', 'fridge', 'dishwasher', 'washing-machine', 'counter', 'generic'
  ));

-- Same rule as the other catalog columns: granted to signed-in users, and the existing
-- RLS policies only let admins insert or update furniture rows.
grant insert (symbol), update (symbol) on public.furniture to authenticated;
