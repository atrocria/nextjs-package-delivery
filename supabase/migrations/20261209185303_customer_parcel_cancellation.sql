create function private.cancel_customer_parcel(
  p_tracking_number text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_parcel_id bigint;
  v_status text;
begin
  if (select auth.uid()) is null or public.current_account_role() is distinct from 'CUSTOMER' then
    raise exception 'Only active customers can cancel parcels.';
  end if;

  select parcel_id, current_status into v_parcel_id, v_status
  from public.parcels
  where tracking_number = upper(btrim(p_tracking_number))
    and customer_id = (select auth.uid())
  for update;
  if not found then
    raise exception 'Parcel not found.';
  end if;
  if v_status <> 'REGISTERED' then
    raise exception 'Only parcels that have not been picked up can be cancelled.';
  end if;

  update public.parcels set current_status = 'CANCELLED' where parcel_id = v_parcel_id;
  update public.deliveries set assignment_status = 'CANCELLED'
  where parcel_id = v_parcel_id and assignment_status in ('ASSIGNED', 'ACCEPTED');
  insert into public.tracking_history (parcel_id, status, remarks, updated_by)
  values (v_parcel_id, 'CANCELLED', 'Parcel cancelled by customer.', (select auth.uid()));
end;
$$;

revoke all on function private.cancel_customer_parcel(text) from public, anon;
grant execute on function private.cancel_customer_parcel(text) to authenticated;

create function public.cancel_customer_parcel(p_tracking_number text)
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.cancel_customer_parcel(p_tracking_number);
$$;

revoke all on function public.cancel_customer_parcel(text) from public, anon;
grant execute on function public.cancel_customer_parcel(text) to authenticated;

create or replace function public.assign_parcel_delivery(p_tracking_number text, p_personnel_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_parcel_id bigint;
  v_current_status text;
begin
  if not public.is_active_administrator() then
    raise exception 'Only active administrators can assign deliveries.';
  end if;

  select parcel_id, current_status into v_parcel_id, v_current_status
  from public.parcels
  where tracking_number = upper(btrim(p_tracking_number))
  for update;

  if not found then
    raise exception 'Parcel not found.';
  end if;
  if v_current_status = 'CANCELLED' then
    raise exception 'Cancelled parcels cannot be assigned.';
  end if;

  if not exists (
    select 1
    from public.profiles
    join public.courier_personnel using (user_id)
    where profiles.user_id = p_personnel_id
      and profiles.role = 'DELIVERY'
      and profiles.account_status = 'ACTIVE'
      and courier_personnel.employment_status = 'ACTIVE'
  ) then
    raise exception 'The selected account is not an active courier.';
  end if;

  update public.deliveries
  set assignment_status = 'REASSIGNED'
  where parcel_id = v_parcel_id
    and assignment_status in ('ASSIGNED', 'ACCEPTED');

  insert into public.deliveries (parcel_id, personnel_id, assigned_by, assignment_status)
  values (v_parcel_id, p_personnel_id, (select auth.uid()), 'ASSIGNED');

  insert into public.tracking_history (parcel_id, status, remarks, updated_by)
  select parcel_id, current_status, 'Parcel assigned to courier personnel.', (select auth.uid())
  from public.parcels
  where parcel_id = v_parcel_id;
end;
$$;