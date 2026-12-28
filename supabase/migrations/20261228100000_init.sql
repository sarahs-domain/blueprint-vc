-- Blueprint schema, Phase 1 (SPEC §2, §6, §7; docs/PLAN.md §3).
-- Lengths are meters, numeric(8,3) = millimetre precision.
-- Every table has row-level security. Nothing is reachable without signing in.

-- ---------------------------------------------------------------------------
-- Profiles: one per auth user. The role is never client-writable.
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 150),
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now()
);

-- New sign-ups always get role 'user' (SPEC §2). The name comes from sign-up metadata.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := btrim(coalesce(new.raw_user_meta_data ->> 'name', ''));
begin
  if char_length(v_name) not between 1 and 150 then
    raise exception 'A name of 1 to 150 characters is required.' using errcode = '22023';
  end if;
  insert into public.profiles (id, name, role) values (new.id, v_name, 'user');
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Used by policies. security definer so it can read profiles regardless of the caller's policies.
create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'admin');
$$;

-- ---------------------------------------------------------------------------
-- Catalog
-- ---------------------------------------------------------------------------
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 150),
  active boolean not null default true
);
create unique index categories_name_key on public.categories (lower(btrim(name)));

create table public.furniture (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 150),
  category_id uuid not null references public.categories (id) on delete restrict,
  default_width numeric(8, 3) not null check (default_width between 0.05 and 50),
  default_length numeric(8, 3) not null check (default_length between 0.05 and 50),
  status text not null default 'active' check (status in ('active', 'inactive'))
);
create index furniture_category_idx on public.furniture (category_id);

-- ---------------------------------------------------------------------------
-- Projects and their contents
-- ---------------------------------------------------------------------------
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 150),
  room_width numeric(8, 3) not null check (room_width between 0.5 and 100),
  room_length numeric(8, 3) not null check (room_length between 0.5 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index projects_user_idx on public.projects (user_id, updated_at desc);

-- Item and opening ids come from the client (stable across saves), so the key is
-- (project_id, id): a client can never collide with another user's rows.
-- BETWEEN rejects NaN and ±Infinity, which numeric otherwise accepts.
create table public.placed_items (
  project_id uuid not null references public.projects (id) on delete cascade,
  id uuid not null,
  furniture_id uuid not null references public.furniture (id) on delete restrict,
  x numeric(9, 3) not null check (x between -100 and 200),
  y numeric(9, 3) not null check (y between -100 and 200),
  width numeric(8, 3) not null check (width between 0.05 and 50),
  length numeric(8, 3) not null check (length between 0.05 and 50),
  rotation smallint not null check (rotation in (0, 90, 180, 270)),
  primary key (project_id, id)
);
create index placed_items_furniture_idx on public.placed_items (furniture_id);

create table public.openings (
  project_id uuid not null references public.projects (id) on delete cascade,
  id uuid not null,
  kind text not null check (kind in ('door', 'window')),
  wall text not null check (wall in ('top', 'right', 'bottom', 'left')),
  "offset" numeric(8, 3) not null check ("offset" between 0 and 100),
  width numeric(8, 3) not null check (width between 0.3 and 5),
  hinge text not null check (hinge in ('start', 'end')),
  primary key (project_id, id)
);

create function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger projects_touch before update on public.projects
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Privileges. Supabase grants everything to anon/authenticated by default; take it back
-- and grant only what the app uses. Writes to items and openings go through the
-- functions below, which validate the whole layout in one transaction.
-- ---------------------------------------------------------------------------
revoke all on public.profiles, public.categories, public.furniture, public.projects,
  public.placed_items, public.openings from anon, authenticated;

grant select on public.profiles to authenticated;
grant update (name) on public.profiles to authenticated;

grant select on public.categories, public.furniture to authenticated;
grant insert (name, active), update (name, active) on public.categories to authenticated;
grant insert (name, category_id, default_width, default_length, status),
  update (name, category_id, default_width, default_length, status) on public.furniture to authenticated;

grant select, delete on public.projects to authenticated;
grant insert (name, room_width, room_length) on public.projects to authenticated;

grant select on public.placed_items, public.openings to authenticated;

revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.furniture enable row level security;
alter table public.projects enable row level security;
alter table public.placed_items enable row level security;
alter table public.openings enable row level security;

create policy "Read own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "Rename own profile" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy "Signed-in users read the catalog" on public.categories
  for select to authenticated using (true);
create policy "Admins add categories" on public.categories
  for insert to authenticated with check ((select public.is_admin()));
create policy "Admins edit categories" on public.categories
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Signed-in users read the catalog" on public.furniture
  for select to authenticated using (true);
create policy "Admins add furniture" on public.furniture
  for insert to authenticated with check ((select public.is_admin()));
create policy "Admins edit furniture" on public.furniture
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

-- Projects are private to their owner. Admins get no special access (PLAN §3).
create policy "Owners read projects" on public.projects
  for select to authenticated using (user_id = (select auth.uid()));
create policy "Owners create projects" on public.projects
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Owners delete projects" on public.projects
  for delete to authenticated using (user_id = (select auth.uid()));

create policy "Owners read placed items" on public.placed_items
  for select to authenticated
  using (exists (select 1 from public.projects p where p.id = project_id and p.user_id = (select auth.uid())));
create policy "Owners read openings" on public.openings
  for select to authenticated
  using (exists (select 1 from public.projects p where p.id = project_id and p.user_id = (select auth.uid())));

-- ---------------------------------------------------------------------------
-- save_project: replaces a project's name, size, items and openings atomically.
-- Drafts with overlaps or out-of-bounds items are allowed (PLAN decision 7);
-- malformed data is rejected. Same error for "missing" and "not yours" (AC-10).
-- ---------------------------------------------------------------------------
create function public.save_project(
  p_project_id uuid,
  p_name text,
  p_room_width numeric,
  p_room_length numeric,
  p_items jsonb,
  p_openings jsonb
)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_prev uuid[];
  v_updated timestamptz;
begin
  if v_uid is null then
    raise exception 'Please sign in again.' using errcode = '28000';
  end if;
  perform 1 from public.projects where id = p_project_id and user_id = v_uid for update;
  if not found then
    raise exception 'Project not found.' using errcode = 'P0002';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_typeof(p_openings) is distinct from 'array' then
    raise exception 'The layout data is malformed.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_items) > 200 then
    raise exception 'A project can hold up to 200 items.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_openings) > 20 then
    raise exception 'A room can have up to 20 doors and windows.' using errcode = '22023';
  end if;

  -- Retired catalog items may stay in layouts that already use them, but can't be added (AC-12).
  select coalesce(array_agg(distinct furniture_id), '{}') into v_prev
  from public.placed_items where project_id = p_project_id;

  update public.projects
  set name = btrim(p_name), room_width = p_room_width, room_length = p_room_length
  where id = p_project_id
  returning updated_at into v_updated;

  delete from public.placed_items where project_id = p_project_id;
  insert into public.placed_items (project_id, id, furniture_id, x, y, width, length, rotation)
  select p_project_id, (e ->> 'id')::uuid, (e ->> 'furnitureId')::uuid,
         (e ->> 'x')::numeric, (e ->> 'y')::numeric, (e ->> 'width')::numeric,
         (e ->> 'length')::numeric, (e ->> 'rotation')::smallint
  from jsonb_array_elements(p_items) as e;

  if exists (
    select 1 from public.placed_items pi
    join public.furniture f on f.id = pi.furniture_id
    left join public.categories c on c.id = f.category_id
    where pi.project_id = p_project_id
      and (f.status <> 'active' or not c.active)
      and not (pi.furniture_id = any (v_prev))
  ) then
    raise exception 'One of the furniture items is no longer in the catalog.' using errcode = '23514';
  end if;

  delete from public.openings where project_id = p_project_id;
  insert into public.openings (project_id, id, kind, wall, "offset", width, hinge)
  select p_project_id, (e ->> 'id')::uuid, e ->> 'kind', e ->> 'wall',
         (e ->> 'offset')::numeric, (e ->> 'width')::numeric, e ->> 'hinge'
  from jsonb_array_elements(p_openings) as e;

  if exists (
    select 1 from public.openings o
    where o.project_id = p_project_id
      and o."offset" + o.width > (case when o.wall in ('top', 'bottom') then p_room_width else p_room_length end) + 0.000001
  ) then
    raise exception 'A door or window doesn''t fit on its wall.' using errcode = '23514';
  end if;

  return v_updated;
exception
  when invalid_text_representation or numeric_value_out_of_range or not_null_violation then
    raise exception 'The layout data is malformed.' using errcode = '22023';
end;
$$;

-- duplicate_project: independent copy of a project you own (AC-09).
create function public.duplicate_project(p_project_id uuid, p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_new uuid;
begin
  if v_uid is null then
    raise exception 'Please sign in again.' using errcode = '28000';
  end if;
  insert into public.projects (user_id, name, room_width, room_length)
  select v_uid, btrim(p_name), room_width, room_length
  from public.projects where id = p_project_id and user_id = v_uid
  returning id into v_new;
  if v_new is null then
    raise exception 'Project not found.' using errcode = 'P0002';
  end if;
  insert into public.placed_items (project_id, id, furniture_id, x, y, width, length, rotation)
  select v_new, gen_random_uuid(), furniture_id, x, y, width, length, rotation
  from public.placed_items where project_id = p_project_id;
  insert into public.openings (project_id, id, kind, wall, "offset", width, hinge)
  select v_new, gen_random_uuid(), kind, wall, "offset", width, hinge
  from public.openings where project_id = p_project_id;
  return v_new;
end;
$$;

-- furniture_usage: how many layouts use each catalog item ("In layouts" column). Admins only.
create function public.furniture_usage()
returns table (furniture_id uuid, layouts bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Only administrators can see catalog usage.' using errcode = '42501';
  end if;
  return query
    select pi.furniture_id, count(distinct pi.project_id) from public.placed_items pi group by pi.furniture_id;
end;
$$;

revoke execute on function public.save_project(uuid, text, numeric, numeric, jsonb, jsonb) from public, anon;
revoke execute on function public.duplicate_project(uuid, text) from public, anon;
revoke execute on function public.furniture_usage() from public, anon;
grant execute on function public.save_project(uuid, text, numeric, numeric, jsonb, jsonb) to authenticated;
grant execute on function public.duplicate_project(uuid, text) to authenticated;
grant execute on function public.furniture_usage() to authenticated;
