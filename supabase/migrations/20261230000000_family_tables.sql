-- Trees, the people in them, how they are linked, and who may see them.
-- Every table is closed by default: access comes only from the grants and policies in the second half.

-- Helpers live here because the API only exposes the public schema.
create schema private;

/*
 * Dates can be partial: a year, a birthday without its year, or a full date.
 * "precision" says whether the year is exact, about, before or after.
 */
create function private.is_partial_date(year int, month int, day int, "precision" text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select "precision" in ('exact', 'about', 'before', 'after')
    and ("precision" = 'exact' or year is not null)
    and (year is null or year between 1 and 9999)
    and (month is null or month between 1 and 12)
    and (day is null or (month is not null and day between 1 and
      case
        when month in (4, 6, 9, 11) then 30
        when month <> 2 then 31
        when year is null or (year % 4 = 0 and (year % 100 <> 0 or year % 400 = 0)) then 29
        else 28
      end))
$$;

create table public.trees (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 120),
  -- An account that still owns trees cannot be deleted, so a shared tree never disappears by surprise.
  owner_id uuid not null default auth.uid() references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index trees_owner on public.trees (owner_id);

-- Everyone a tree is shared with. The owner is on the tree itself, so there is always exactly one.
create table public.tree_members (
  tree_id uuid not null references public.trees (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('editor', 'viewer')),
  created_at timestamptz not null default now(),
  primary key (tree_id, user_id)
);

create index tree_members_user on public.tree_members (user_id);

create table public.people (
  id uuid primary key default gen_random_uuid(),
  tree_id uuid not null references public.trees (id) on delete cascade,
  -- Both names may be empty: a placeholder can stand for an unknown parent.
  given_name text not null default '' check (char_length(given_name) <= 120),
  family_name text not null default '' check (char_length(family_name) <= 120),
  birth_year smallint,
  birth_month smallint,
  birth_day smallint,
  birth_precision text not null default 'exact',
  birth_place text not null default '' check (char_length(birth_place) <= 200),
  death_year smallint,
  death_month smallint,
  death_day smallint,
  death_precision text not null default 'exact',
  death_place text not null default '' check (char_length(death_place) <= 200),
  -- For someone known to have died when the date is not known.
  is_deceased boolean not null default false,
  avatar jsonb check (jsonb_typeof(avatar) = 'object' and octet_length(avatar::text) <= 1000),
  -- Removed people stay restorable for 30 days.
  removed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Lets links require that both people are in the same tree.
  unique (tree_id, id),
  constraint people_birth_date check (private.is_partial_date(birth_year, birth_month, birth_day, birth_precision)),
  constraint people_death_date check (private.is_partial_date(death_year, death_month, death_day, death_precision)),
  constraint people_death_after_birth check (
    birth_precision <> 'exact' or death_precision <> 'exact' or death_year >= birth_year
  )
);

-- Two people can have several partnerships, since some couples marry twice.
create table public.partnerships (
  id uuid primary key default gen_random_uuid(),
  tree_id uuid not null references public.trees (id) on delete cascade,
  person_a_id uuid not null,
  person_b_id uuid not null,
  type text not null check (type in ('married', 'partners')),
  start_year smallint,
  start_month smallint,
  start_day smallint,
  start_precision text not null default 'exact',
  end_year smallint,
  end_month smallint,
  end_day smallint,
  end_precision text not null default 'exact',
  ending text check (ending in ('divorced', 'separated')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (tree_id, person_a_id) references public.people (tree_id, id) on delete cascade,
  foreign key (tree_id, person_b_id) references public.people (tree_id, id) on delete cascade,
  constraint partnerships_two_people check (person_a_id <> person_b_id),
  constraint partnerships_start_date check (private.is_partial_date(start_year, start_month, start_day, start_precision)),
  constraint partnerships_end_date check (private.is_partial_date(end_year, end_month, end_day, end_precision))
);

create index partnerships_person_a on public.partnerships (tree_id, person_a_id);
create index partnerships_person_b on public.partnerships (tree_id, person_b_id);

-- Parents are linked one by one, so a child can have any mix of parents.
create table public.parent_links (
  id uuid primary key default gen_random_uuid(),
  tree_id uuid not null references public.trees (id) on delete cascade,
  child_id uuid not null,
  parent_id uuid not null,
  kind text not null check (kind in ('birth', 'adoptive', 'step', 'foster')),
  start_year smallint,
  start_month smallint,
  start_day smallint,
  start_precision text not null default 'exact',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (tree_id, child_id) references public.people (tree_id, id) on delete cascade,
  foreign key (tree_id, parent_id) references public.people (tree_id, id) on delete cascade,
  unique (tree_id, child_id, parent_id, kind),
  constraint parent_links_start_date check (private.is_partial_date(start_year, start_month, start_day, start_precision))
);

create index parent_links_parent on public.parent_links (tree_id, parent_id);

-- An app can compare updated_at before saving, to notice that someone else changed the row first.
create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end
$$;

create trigger set_updated_at before update on public.trees for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.people for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.partnerships for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.parent_links for each row execute function private.set_updated_at();

-- The database sets the removal time, so nobody can shorten or extend the 30 days.
create function private.set_removed_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.removed_at is not null then
    new.removed_at := coalesce(old.removed_at, now());
  end if;
  return new;
end
$$;

create trigger set_removed_at before update of removed_at on public.people
  for each row execute function private.set_removed_at();

/*
 * Nobody can be their own ancestor. Runs after the access rules have passed, and reads past them to see every link.
 * The lock makes simultaneous changes to one tree take turns, as each could otherwise add half of a loop.
 */
create function private.reject_ancestor_loop()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(new.tree_id::text, 0));
  if exists (
    with recursive ancestors as (
      select new.parent_id as id
      union
      select link.parent_id
      from ancestors
      join public.parent_links link on link.tree_id = new.tree_id and link.child_id = ancestors.id
    )
    select from ancestors where id = new.child_id
  ) then
    raise exception 'Someone cannot be their own ancestor'
      using errcode = 'check_violation', constraint = 'parent_links_no_loop';
  end if;
  return null;
end
$$;

create trigger reject_ancestor_loop after insert or update of tree_id, child_id, parent_id on public.parent_links
  for each row execute function private.reject_ancestor_loop();

-- Access rules ---------------------------------------------------------------

-- These read past the access rules, as the rules themselves depend on them.
create function private.viewable_trees()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.trees where owner_id = (select auth.uid())
  union
  select tree_id from public.tree_members where user_id = (select auth.uid())
$$;

create function private.editable_trees()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.trees where owner_id = (select auth.uid())
  union
  select tree_id from public.tree_members where user_id = (select auth.uid()) and role = 'editor'
$$;

create function private.owned_trees()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.trees where owner_id = (select auth.uid())
$$;

revoke execute on all functions in schema private from public;
grant usage on schema private to authenticated, service_role;
grant execute on function
  private.is_partial_date(int, int, int, text),
  private.viewable_trees(),
  private.editable_trees(),
  private.owned_trees()
to authenticated, service_role;

-- Supabase may grant everything on new tables, so start from nothing. Signed-out visitors get no access at all.
revoke all on public.trees, public.tree_members, public.people, public.partnerships, public.parent_links
  from public, anon, authenticated;
grant all on public.trees, public.tree_members, public.people, public.partnerships, public.parent_links to service_role;

-- Column lists keep ids, owners and timestamps out of reach. In particular, nothing can move to another tree.
grant select, delete, insert (id, name), update (name) on public.trees to authenticated;
grant select, delete, update (role) on public.tree_members to authenticated;
grant select,
  insert (id, tree_id, given_name, family_name, birth_year, birth_month, birth_day, birth_precision, birth_place,
    death_year, death_month, death_day, death_precision, death_place, is_deceased, avatar),
  update (given_name, family_name, birth_year, birth_month, birth_day, birth_precision, birth_place,
    death_year, death_month, death_day, death_precision, death_place, is_deceased, avatar, removed_at)
  on public.people to authenticated;
grant select, delete,
  insert (id, tree_id, person_a_id, person_b_id, type, start_year, start_month, start_day, start_precision,
    end_year, end_month, end_day, end_precision, ending),
  update (type, start_year, start_month, start_day, start_precision, end_year, end_month, end_day, end_precision, ending)
  on public.partnerships to authenticated;
grant select, delete,
  insert (id, tree_id, child_id, parent_id, kind, start_year, start_month, start_day, start_precision),
  update (kind, start_year, start_month, start_day, start_precision)
  on public.parent_links to authenticated;

alter table public.trees enable row level security;
alter table public.tree_members enable row level security;
alter table public.people enable row level security;
alter table public.partnerships enable row level security;
alter table public.parent_links enable row level security;

-- Comparing owner_id directly lets a new tree be returned by the insert that creates it.
create policy "Members see their trees" on public.trees for select to authenticated
  using (owner_id = (select auth.uid()) or id in (select private.viewable_trees()));
create policy "People create their own trees" on public.trees for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "Owners rename their trees" on public.trees for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "Owners delete their trees" on public.trees for delete to authenticated
  using (owner_id = (select auth.uid()));

-- There is no way to add members yet. That comes with invites.
create policy "Members see who else has access" on public.tree_members for select to authenticated
  using (tree_id in (select private.viewable_trees()));
create policy "Owners change roles" on public.tree_members for update to authenticated
  using (tree_id in (select private.owned_trees())) with check (tree_id in (select private.owned_trees()));
create policy "Owners remove members, and members can leave" on public.tree_members for delete to authenticated
  using (user_id = (select auth.uid()) or tree_id in (select private.owned_trees()));

-- Only people who could restore a removed person still see them.
create policy "Members see the people in their trees" on public.people for select to authenticated
  using (
    tree_id in (select private.editable_trees())
    or (removed_at is null and tree_id in (select private.viewable_trees()))
  );
create policy "Editors add people" on public.people for insert to authenticated
  with check (tree_id in (select private.editable_trees()));
create policy "Editors change people" on public.people for update to authenticated
  using (tree_id in (select private.editable_trees())) with check (tree_id in (select private.editable_trees()));

create policy "Members see partnerships" on public.partnerships for select to authenticated
  using (tree_id in (select private.viewable_trees()));
create policy "Editors add partnerships" on public.partnerships for insert to authenticated
  with check (tree_id in (select private.editable_trees()));
create policy "Editors change partnerships" on public.partnerships for update to authenticated
  using (tree_id in (select private.editable_trees())) with check (tree_id in (select private.editable_trees()));
create policy "Editors delete partnerships" on public.partnerships for delete to authenticated
  using (tree_id in (select private.editable_trees()));

create policy "Members see parent links" on public.parent_links for select to authenticated
  using (tree_id in (select private.viewable_trees()));
create policy "Editors add parent links" on public.parent_links for insert to authenticated
  with check (tree_id in (select private.editable_trees()));
create policy "Editors change parent links" on public.parent_links for update to authenticated
  using (tree_id in (select private.editable_trees())) with check (tree_id in (select private.editable_trees()));
create policy "Editors delete parent links" on public.parent_links for delete to authenticated
  using (tree_id in (select private.editable_trees()));
