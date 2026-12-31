-- Stories and moments from people's lives, each about one or more people in the tree.

create table public.stories (
  id uuid primary key default gen_random_uuid(),
  tree_id uuid not null references public.trees (id) on delete cascade,
  -- One value, so that a story and who it is about are always saved together. A trigger checks who is in it.
  person_ids uuid[] not null check (array_ndims(person_ids) = 1 and cardinality(person_ids) between 1 and 100),
  title text not null check (char_length(trim(title)) between 1 and 120),
  body text not null default '' check (char_length(body) <= 5000),
  event_year smallint,
  event_month smallint,
  event_day smallint,
  event_precision text not null default 'exact',
  place text not null default '' check (char_length(place) <= 200),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint stories_event_date check (private.is_partial_date(event_year, event_month, event_day, event_precision))
);

create index stories_tree on public.stories (tree_id);

create trigger set_updated_at before update on public.stories for each row execute function private.set_updated_at();

-- Runs after the access rules have passed, and reads past them. Counting also refuses gaps and the same person twice.
create function private.check_story_people()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.people where tree_id = new.tree_id and id = any (new.person_ids)) <> cardinality(new.person_ids) then
    raise exception 'A story can only be about people in its tree'
      using errcode = 'check_violation', constraint = 'stories_people_in_tree';
  end if;
  return null;
end
$$;

revoke execute on function private.check_story_people() from public;

create trigger check_story_people after insert or update of tree_id, person_ids on public.stories
  for each row execute function private.check_story_people();

revoke all on public.stories from public, anon, authenticated;
grant all on public.stories to service_role;
grant select, delete,
  insert (id, tree_id, person_ids, title, body, event_year, event_month, event_day, event_precision, place),
  update (person_ids, title, body, event_year, event_month, event_day, event_precision, place)
  on public.stories to authenticated;

alter table public.stories enable row level security;

-- The rules for people apply inside this one, so viewers don't see stories that are only about removed people.
create policy "Members see stories about people they see" on public.stories for select to authenticated
  using (
    tree_id in (select private.editable_trees())
    or (
      tree_id in (select private.viewable_trees())
      and exists (select from public.people where people.tree_id = stories.tree_id and people.id = any (stories.person_ids))
    )
  );
create policy "Editors add stories" on public.stories for insert to authenticated
  with check (tree_id in (select private.editable_trees()));
create policy "Editors change stories" on public.stories for update to authenticated
  using (tree_id in (select private.editable_trees())) with check (tree_id in (select private.editable_trees()));
create policy "Editors delete stories" on public.stories for delete to authenticated
  using (tree_id in (select private.editable_trees()));
create policy "Only approved accounts" on public.stories as restrictive for all to authenticated
  using ((select private.is_approved())) with check ((select private.is_approved()));
