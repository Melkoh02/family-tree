-- Which person in a tree someone is. Everyone says it for themselves, and only they can see it.

create table public.tree_selves (
  tree_id uuid not null references public.trees (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  person_id uuid not null,
  primary key (tree_id, user_id),
  foreign key (tree_id, person_id) references public.people (tree_id, id) on delete cascade
);

create index tree_selves_person on public.tree_selves (tree_id, person_id);
create index tree_selves_user on public.tree_selves (user_id);

revoke all on public.tree_selves from public, anon, authenticated;
grant all on public.tree_selves to service_role;
grant select on public.tree_selves to authenticated;

alter table public.tree_selves enable row level security;

create policy "People see who they said they are" on public.tree_selves for select to authenticated
  using (user_id = (select auth.uid()) and tree_id in (select private.viewable_trees()));
create policy "Only approved accounts" on public.tree_selves as restrictive for all to authenticated
  using ((select private.is_approved())) with check ((select private.is_approved()));

/* Says who someone is in a tree they can see, or with no person, that they aren't in it. The rules for people apply. */
create function public.set_self(tree uuid, person uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_approved() or tree not in (select private.viewable_trees()) then
    raise exception 'That tree is not shared with you' using errcode = 'insufficient_privilege';
  end if;
  if person is null then
    delete from public.tree_selves where tree_id = tree and user_id = auth.uid();
    return;
  end if;
  if not exists (select from public.people where id = person and tree_id = tree and removed_at is null) then
    raise exception 'That person is not in the tree' using errcode = 'check_violation', constraint = 'tree_selves_person_in_tree';
  end if;
  insert into public.tree_selves (tree_id, user_id, person_id) values (tree, auth.uid(), person)
    on conflict (tree_id, user_id) do update set person_id = excluded.person_id;
end
$$;

revoke execute on function public.set_self(uuid, uuid) from public, anon, authenticated;
grant execute on function public.set_self(uuid, uuid) to authenticated;
