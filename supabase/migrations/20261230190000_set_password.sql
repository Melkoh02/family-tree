-- Reset emails only reach the project's own team, so an admin gives a new password to someone who forgot theirs.

/* Admins only, and never for an admin: their own account has its own way, and nobody can take over another admin's. */
create function public.set_password(account uuid, new_password text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_admin() or not exists (select from public.accounts where user_id = account and not is_admin) then
    raise exception 'Only an admin can set the password of someone else' using errcode = 'insufficient_privilege';
  end if;
  -- bcrypt ignores everything after 72 bytes.
  if new_password is null or char_length(new_password) < 8 or octet_length(new_password) > 72 then
    raise exception 'The password has to be 8 to 72 characters long' using errcode = 'check_violation';
  end if;
  update auth.users set encrypted_password = extensions.crypt(new_password, extensions.gen_salt('bf', 10)), updated_at = now()
    where id = account;
  -- Signs them out everywhere, in case someone else knew the old password.
  delete from auth.sessions where user_id = account;
end
$$;

revoke execute on function public.set_password(uuid, text) from public, anon, authenticated;
grant execute on function public.set_password(uuid, text) to authenticated;
