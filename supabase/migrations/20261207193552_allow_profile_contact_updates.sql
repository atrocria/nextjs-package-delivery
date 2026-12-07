alter table public.profiles
  add column if not exists address text;

grant update (phone, address) on public.profiles to authenticated;

drop policy if exists "Users can update their own contact details" on public.profiles;
create policy "Users can update their own contact details"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);