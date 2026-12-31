-- Links that let people join a tree. The id is the secret part of the link, so only the tree's owner can read it.
-- Joining does not approve anyone: someone new still waits for an admin, and sees nothing until then.

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  tree_id uuid not null references public.trees (id) on delete cascade,
  role text not null check (role in ('editor', 'viewer')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days'
);

create index invites_tree on public.invites (tree_id);

revoke all on public.invites from public, anon, authenticated;
grant all on public.invites to service_role;
-- When it runs out is not theirs to choose.
grant select, delete, insert (tree_id, role) on public.invites to authenticated;

alter table public.invites enable row level security;

create policy "Owners see their invites" on public.invites for select to authenticated
  using (tree_id in (select private.owned_trees()));
create policy "Owners invite" on public.invites for insert to authenticated
  with check (tree_id in (select private.owned_trees()));
create policy "Owners cancel invites" on public.invites for delete to authenticated
  using (tree_id in (select private.owned_trees()));
create policy "Only approved accounts" on public.invites as restrictive for all to authenticated
  using ((select private.is_approved())) with check ((select private.is_approved()));

/* The invite behind a link, if it still works for whoever asks. Not for blocked accounts, nor from an owner who was blocked. */
create function private.working_invite(invite uuid)
returns table (tree_id uuid, tree_name text, owner_id uuid, owner_name text, role text)
language sql
stable
security definer
set search_path = ''
as $$
  select tree.id, tree.name, tree.owner_id, owner.name, invites.role
  from public.invites
  join public.trees tree on tree.id = invites.tree_id
  join public.accounts owner on owner.user_id = tree.owner_id and owner.status = 'approved'
  where invites.id = invite and invites.expires_at > now()
    and exists (select from public.accounts where user_id = (select auth.uid()) and status <> 'blocked')
$$;

/* What someone sees before joining. Nothing if the link doesn't work. */
create function public.look_at_invite(invite uuid)
returns table (tree_name text, invited_by text, role text)
language sql
stable
security definer
set search_path = ''
as $$
  select tree_name, owner_name, role from private.working_invite(invite)
$$;

/* Joins the tree and returns its id, or nothing if the link doesn't work. Never takes away what someone could already do. */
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
    insert into public.tree_members as member (tree_id, user_id, role) values (found_invite.tree_id, auth.uid(), found_invite.role)
      on conflict (tree_id, user_id) do update set role = excluded.role where member.role = 'viewer';
  end if;
  return found_invite.tree_id;
end
$$;

revoke execute on function private.working_invite(uuid) from public;
revoke execute on function public.look_at_invite(uuid), public.accept_invite(uuid) from public, anon, authenticated;
grant execute on function public.look_at_invite(uuid), public.accept_invite(uuid) to authenticated;
