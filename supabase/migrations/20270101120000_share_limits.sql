-- An owner can share only some people or details of a tree with a viewer.
-- Access rules can only hide whole rows, so someone with limits reads no table directly: a function gives them what is left.

/*
 * What a viewer gets to see. Nothing at all means everything. Otherwise:
 *   dates    all, years or none
 *   living   same as everyone, only names, or hidden, which leaves a nameless place in the tree
 *   places   whether to show places
 *   stories  whether to show stories
 *   people   only these, if given. People added later are not in it, so nobody is shared by accident
 */
create function private.are_share_limits(limits jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    jsonb_typeof(limits) = 'object'
      and limits - array['dates', 'living', 'places', 'stories', 'people'] = '{}'
      and limits ->> 'dates' in ('all', 'years', 'none')
      and limits ->> 'living' in ('same', 'names', 'hidden')
      and jsonb_typeof(limits -> 'places') = 'boolean'
      and jsonb_typeof(limits -> 'stories') = 'boolean'
      and case
        when not limits ? 'people' then true
        when jsonb_typeof(limits -> 'people') <> 'array' then false
        else jsonb_array_length(limits -> 'people') between 1 and 20000
          and not jsonb_path_exists(limits, '$.people[*] ? (@.type() != "string" || !(@ like_regex "^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$"))')
      end,
    false)
$$;

revoke execute on function private.are_share_limits(jsonb) from public;
grant execute on function private.are_share_limits(jsonb) to authenticated, service_role;

alter table public.tree_members add column limits jsonb,
  add constraint tree_members_limits check (limits is null or (role = 'viewer' and private.are_share_limits(limits)));
alter table public.invites add column limits jsonb,
  add constraint invites_limits check (limits is null or (role = 'viewer' and private.are_share_limits(limits)));

grant update (limits) on public.tree_members to authenticated;
grant insert (limits) on public.invites to authenticated;

/* Trees someone may read as they are. */
create function private.fully_viewable_trees()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.trees where owner_id = (select auth.uid())
  union
  select tree_id from public.tree_members where user_id = (select auth.uid()) and limits is null
$$;

revoke execute on function private.fully_viewable_trees() from public;
grant execute on function private.fully_viewable_trees() to authenticated, service_role;

alter policy "Members see the people in their trees" on public.people
  using (
    tree_id in (select private.editable_trees())
    or (removed_at is null and tree_id in (select private.fully_viewable_trees()))
  );
alter policy "Members see partnerships" on public.partnerships using (tree_id in (select private.fully_viewable_trees()));
alter policy "Members see parent links" on public.parent_links using (tree_id in (select private.fully_viewable_trees()));
alter policy "Members see stories about people they see" on public.stories
  using (
    tree_id in (select private.editable_trees())
    or (
      tree_id in (select private.fully_viewable_trees())
      and exists (select from public.people where people.tree_id = stories.tree_id and people.id = any (stories.person_ids))
    )
  );
-- What others get to see is between them and the owner.
alter policy "Members see who else has access" on public.tree_members
  using (user_id = (select auth.uid()) or tree_id in (select private.owned_trees()));

/* What is left of a tree within some limits, as rows like those in the tables. */
create function private.limited_tree(tree uuid, limits jsonb)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with present as (
    select *,
      -- The same rule as in the app: nobody is assumed to be alive past 110.
      not (is_deceased or death_year is not null or death_month is not null or coalesce(extract(year from now()) - birth_year > 110, false)) as is_living
    from public.people
    where tree_id = tree and removed_at is null
      and (not limits ? 'people' or id in (select value::uuid from jsonb_array_elements_text(limits -> 'people')))
  ), shown as (
    select *,
      case when is_living and limits ->> 'living' <> 'same' then 'none' else limits ->> 'dates' end as dates,
      is_living and limits ->> 'living' = 'hidden' as is_hidden,
      (limits ->> 'places')::boolean and not (is_living and limits ->> 'living' <> 'same') as has_places
    from present
  ), couples as (
    select link.*,
      case when (a.is_living or b.is_living) and limits ->> 'living' <> 'same' then 'none' else limits ->> 'dates' end as dates
    from public.partnerships link
    join present a on a.id = link.person_a_id
    join present b on b.id = link.person_b_id
    where link.tree_id = tree
  )
  select jsonb_build_object(
    'people', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', id,
      'given_name', case when is_hidden then 'Living person' else given_name end,
      'family_name', case when is_hidden then '' else family_name end,
      'birth_year', case when dates <> 'none' then birth_year end,
      'birth_month', case when dates = 'all' then birth_month end,
      'birth_day', case when dates = 'all' then birth_day end,
      'birth_precision', case when dates <> 'none' then birth_precision else 'exact' end,
      'birth_place', case when has_places then birth_place else '' end,
      'death_year', case when dates <> 'none' then death_year end,
      'death_month', case when dates = 'all' then death_month end,
      'death_day', case when dates = 'all' then death_day end,
      'death_precision', case when dates <> 'none' then death_precision else 'exact' end,
      'death_place', case when has_places then death_place else '' end,
      -- That someone died is not a date, and has to stay clear without one.
      'is_deceased', is_deceased or death_year is not null or death_month is not null,
      'avatar', case when not is_hidden then avatar end
    ) order by created_at, id), '[]') from shown),
    'partnerships', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', id, 'person_a_id', person_a_id, 'person_b_id', person_b_id, 'type', type, 'ending', ending,
      'start_year', case when dates <> 'none' then start_year end,
      'start_month', case when dates = 'all' then start_month end,
      'start_day', case when dates = 'all' then start_day end,
      'start_precision', case when dates <> 'none' then start_precision else 'exact' end,
      'end_year', case when dates <> 'none' then end_year end,
      'end_month', case when dates = 'all' then end_month end,
      'end_day', case when dates = 'all' then end_day end,
      'end_precision', case when dates <> 'none' then end_precision else 'exact' end
    ) order by created_at, id), '[]') from couples),
    'parent_links', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', link.id, 'child_id', child_id, 'parent_id', parent_id, 'kind', kind,
      'start_year', case when child.dates <> 'none' then start_year end
    ) order by link.created_at, link.id), '[]')
      from public.parent_links link
      join shown child on child.id = link.child_id
      join shown parent on parent.id = link.parent_id
      where link.tree_id = tree),
    -- A story can say anything about anyone in it, so everyone in it has to be shown in full.
    'stories', (select coalesce(jsonb_agg(jsonb_build_object(
      'id', id, 'person_ids', person_ids, 'title', title, 'body', body,
      'event_year', case when limits ->> 'dates' <> 'none' then event_year end,
      'event_month', case when limits ->> 'dates' = 'all' then event_month end,
      'event_day', case when limits ->> 'dates' = 'all' then event_day end,
      'event_precision', case when limits ->> 'dates' <> 'none' then event_precision else 'exact' end,
      'place', case when (limits ->> 'places')::boolean then place else '' end
    ) order by created_at, id), '[]')
      from public.stories
      where tree_id = tree and (limits ->> 'stories')::boolean
        and not exists (
          select from unnest(person_ids) as about(id)
          left join present on present.id = about.id
          where present.id is null or (present.is_living and limits ->> 'living' <> 'same')
        ))
  )
$$;

revoke execute on function private.limited_tree(uuid, jsonb) from public;

/* A tree for someone who sees it with limits. Nothing for anyone else, who read the tables instead. */
create function public.open_limited_tree(tree uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select private.limited_tree(tree_id, limits) from public.tree_members
  where tree_id = tree and user_id = (select auth.uid()) and limits is not null and (select private.is_approved())
$$;

/* As before, but never confirms that a person exists whom they can't see. */
create or replace function public.set_self(tree uuid, person uuid)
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
  if not exists (select from public.people where id = person and tree_id = tree and removed_at is null)
    or exists (
      select from public.tree_members
      where tree_id = tree and user_id = auth.uid() and limits ? 'people' and not limits -> 'people' ? person::text
    ) then
    raise exception 'That person is not in the tree' using errcode = 'check_violation', constraint = 'tree_selves_person_in_tree';
  end if;
  insert into public.tree_selves (tree_id, user_id, person_id) values (tree, auth.uid(), person)
    on conflict (tree_id, user_id) do update set person_id = excluded.person_id;
end
$$;

-- These get the limits too. The app from before this migration can still call them.
drop function public.share_tree(uuid, text, text);
drop function public.list_members(uuid);
drop function public.look_at_invite(uuid);
drop function public.accept_invite(uuid);
drop function private.working_invite(uuid);

/* Shares a tree, or changes what someone who already has it can do and see. Returns their name, or nothing if no approved account has that address. */
create function public.share_tree(tree uuid, member_email text, member_role text, member_limits jsonb default null)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  member public.accounts;
begin
  if not private.is_approved() or tree not in (select private.owned_trees()) then
    raise exception 'Only the owner can share a tree' using errcode = 'insufficient_privilege';
  end if;
  select * into member from public.accounts
    where lower(email) = lower(trim(member_email)) and email <> '' and status = 'approved' and user_id <> auth.uid()
    limit 1;
  if not found then
    return null;
  end if;
  insert into public.tree_members (tree_id, user_id, role, limits) values (tree, member.user_id, member_role, member_limits)
    on conflict (tree_id, user_id) do update set role = excluded.role, limits = excluded.limits;
  return coalesce(nullif(member.name, ''), member.email);
end
$$;

create function public.list_members(tree uuid)
returns table (user_id uuid, name text, email text, role text, limits jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select member.user_id, account.name, account.email, member.role, member.limits
  from public.tree_members member
  join public.accounts account on account.user_id = member.user_id
  where member.tree_id = tree and (select private.is_approved()) and tree in (select private.owned_trees())
  order by member.created_at, member.user_id
$$;

create function private.working_invite(invite uuid)
returns table (tree_id uuid, tree_name text, owner_id uuid, owner_name text, role text, limits jsonb)
language sql
stable
security definer
set search_path = ''
as $$
  select tree.id, tree.name, tree.owner_id, owner.name, invites.role, invites.limits
  from public.invites
  join public.trees tree on tree.id = invites.tree_id
  join public.accounts owner on owner.user_id = tree.owner_id and owner.status = 'approved'
  where invites.id = invite and invites.expires_at > now()
    and exists (select from public.accounts where user_id = (select auth.uid()) and status <> 'blocked')
$$;

create function public.look_at_invite(invite uuid)
returns table (tree_name text, invited_by text, role text, is_limited boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select tree_name, owner_name, role, limits is not null from private.working_invite(invite)
$$;

/*
 * Joins the tree and returns its id, or nothing if the link doesn't work. Never takes away what someone could already do,
 * and never widens what the owner limited for them, as an old link may still be around.
 */
create function public.accept_invite(invite uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  found_invite record;
begin
  select * into found_invite from private.working_invite(invite);
  if not found then
    return null;
  end if;
  if found_invite.owner_id <> auth.uid() then
    insert into public.tree_members as member (tree_id, user_id, role, limits)
      values (found_invite.tree_id, auth.uid(), found_invite.role, found_invite.limits)
      on conflict (tree_id, user_id) do update set role = excluded.role
        where member.role = 'viewer' and member.limits is null and excluded.limits is null;
  end if;
  return found_invite.tree_id;
end
$$;

revoke execute on function private.working_invite(uuid) from public;
revoke execute on function
  public.open_limited_tree(uuid),
  public.share_tree(uuid, text, text, jsonb),
  public.list_members(uuid),
  public.look_at_invite(uuid),
  public.accept_invite(uuid)
from public, anon, authenticated;
grant execute on function
  public.open_limited_tree(uuid),
  public.share_tree(uuid, text, text, jsonb),
  public.list_members(uuid),
  public.look_at_invite(uuid),
  public.accept_invite(uuid)
to authenticated;
