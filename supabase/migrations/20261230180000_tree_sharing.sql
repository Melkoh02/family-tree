-- Owners share a tree by email address. These functions read past the access rules, because accounts are otherwise private:
-- an owner only learns the name behind an address they already know, and the names of people they shared with.

/* Shares a tree, or changes the role of someone who already has it. Returns their name, or nothing if no approved account has that address. */
create function public.share_tree(tree uuid, member_email text, member_role text)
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
  insert into public.tree_members (tree_id, user_id, role) values (tree, member.user_id, member_role)
    on conflict (tree_id, user_id) do update set role = excluded.role;
  return coalesce(nullif(member.name, ''), member.email);
end
$$;

create function public.list_members(tree uuid)
returns table (user_id uuid, name text, email text, role text)
language sql
stable
security definer
set search_path = ''
as $$
  select member.user_id, account.name, account.email, member.role
  from public.tree_members member
  join public.accounts account on account.user_id = member.user_id
  where member.tree_id = tree and (select private.is_approved()) and tree in (select private.owned_trees())
  order by member.created_at, member.user_id
$$;

-- Supabase may let everyone call new functions, so start from nothing.
revoke execute on function public.share_tree(uuid, text, text), public.list_members(uuid) from public, anon, authenticated;
grant execute on function public.share_tree(uuid, text, text), public.list_members(uuid) to authenticated;
