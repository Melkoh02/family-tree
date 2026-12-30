-- Anyone can create an account, but it opens nothing until an admin approves it.

create table public.accounts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '',
  email text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'blocked')),
  -- Only ever set by hand in the database, never through the API.
  is_admin boolean not null default false,
  requested_at timestamptz not null default now()
);

-- The database copies these from the sign-up, so nobody can ask for access under someone else's address.
create function private.create_account()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.accounts (user_id, name, email)
  values (new.id, left(trim(coalesce(new.raw_user_meta_data ->> 'name', '')), 100), coalesce(new.email, ''));
  return null;
end
$$;

create function private.update_account_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.accounts set email = coalesce(new.email, '') where user_id = new.id;
  return null;
end
$$;

create trigger create_account after insert on auth.users for each row execute function private.create_account();
create trigger update_account_email after update of email on auth.users for each row execute function private.update_account_email();

-- Whoever was here first runs the app. Everyone else who signed up before this waits for approval.
insert into public.accounts (user_id, email, status, is_admin, requested_at)
select id, coalesce(email, ''),
  case when is_first then 'approved' else 'pending' end,
  is_first,
  coalesce(created_at, now())
from (select *, row_number() over (order by created_at, id) = 1 as is_first from auth.users) users;

-- These read past the access rules, as the rules themselves depend on them.
create function private.is_approved()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select from public.accounts where user_id = (select auth.uid()) and status = 'approved')
$$;

create function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select from public.accounts where user_id = (select auth.uid()) and status = 'approved' and is_admin)
$$;

revoke execute on function private.create_account(), private.update_account_email(), private.is_approved(), private.is_admin() from public;
grant execute on function private.is_approved(), private.is_admin() to authenticated, service_role;

revoke all on public.accounts from public, anon, authenticated;
grant all on public.accounts to service_role;
grant select, update (status) on public.accounts to authenticated;

alter table public.accounts enable row level security;

create policy "People see their own account, and admins see all" on public.accounts for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_admin()));
-- Not their own, so an admin can't lock themselves out.
create policy "Admins decide about other accounts" on public.accounts for update to authenticated
  using (user_id <> (select auth.uid()) and (select private.is_admin()))
  with check (user_id <> (select auth.uid()) and (select private.is_admin()));

-- Restrictive rules apply on top of the ones each table already has.
create policy "Only approved accounts" on public.trees as restrictive for all to authenticated
  using ((select private.is_approved())) with check ((select private.is_approved()));
create policy "Only approved accounts" on public.tree_members as restrictive for all to authenticated
  using ((select private.is_approved())) with check ((select private.is_approved()));
create policy "Only approved accounts" on public.people as restrictive for all to authenticated
  using ((select private.is_approved())) with check ((select private.is_approved()));
create policy "Only approved accounts" on public.partnerships as restrictive for all to authenticated
  using ((select private.is_approved())) with check ((select private.is_approved()));
create policy "Only approved accounts" on public.parent_links as restrictive for all to authenticated
  using ((select private.is_approved())) with check ((select private.is_approved()));
