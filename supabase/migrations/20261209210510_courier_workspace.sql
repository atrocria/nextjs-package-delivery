-- Courier workspace settings and delivery actions.
alter table public.courier_personnel
  add column vehicle_type text,
  add column vehicle_registration text,
  add column availability text not null default 'AVAILABLE',
  add constraint courier_vehicle_type_length check (vehicle_type is null or char_length(btrim(vehicle_type)) between 1 and 80),
  add constraint courier_vehicle_registration_length check (vehicle_registration is null or char_length(btrim(vehicle_registration)) between 1 and 40),
  add constraint courier_availability_check check (availability in ('AVAILABLE', 'UNAVAILABLE'));

grant update (vehicle_type, vehicle_registration, availability) on public.courier_personnel to authenticated;

create policy "Active couriers can update their own work details"
  on public.courier_personnel for update to authenticated
  using (user_id = (select auth.uid()) and public.current_account_role() = 'DELIVERY' and employment_status = 'ACTIVE')
  with check (user_id = (select auth.uid()) and public.current_account_role() = 'DELIVERY' and employment_status = 'ACTIVE');

create function private.assign_courier_delivery(p_tracking_number text, p_personnel_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_parcel_id bigint;
  v_current_status text;
  v_availability text;
begin
  if public.is_active_administrator() is not true then
    raise exception 'Only active administrators can assign deliveries.';
  end if;

  select parcel_id, current_status into v_parcel_id, v_current_status
  from public.parcels
  where tracking_number = upper(btrim(p_tracking_number))
  for update;
  if not found then raise exception 'Parcel not found.'; end if;
  if v_current_status in ('CANCELLED', 'DELIVERED', 'RECEIVED', 'FAILED_DELIVERY') then
    raise exception 'This parcel cannot be assigned.';
  end if;

  select c.availability into v_availability
  from public.courier_personnel c
  join public.profiles p on p.user_id = c.user_id
  where c.user_id = p_personnel_id and p.role = 'DELIVERY'
    and p.account_status = 'ACTIVE' and c.employment_status = 'ACTIVE'
  for update of c;
  if not found then raise exception 'The selected account is not an active courier.'; end if;
  if v_availability <> 'AVAILABLE' then raise exception 'The selected courier is unavailable.'; end if;

  update public.deliveries set assignment_status = 'REASSIGNED'
  where parcel_id = v_parcel_id and assignment_status in ('ASSIGNED', 'ACCEPTED');
  insert into public.deliveries (parcel_id, personnel_id, assigned_by, assignment_status)
  values (v_parcel_id, p_personnel_id, (select auth.uid()), 'ASSIGNED');
  insert into public.tracking_history (parcel_id, status, remarks, updated_by)
  values (v_parcel_id, v_current_status, 'Parcel assigned to courier personnel.', (select auth.uid()));
end;
$$;

create function private.record_courier_delivery_status(
  p_tracking_number text, p_next_status text, p_location text default null, p_remarks text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_parcel_id bigint;
  v_current_status text;
begin
  if (select auth.uid()) is null or public.current_account_role() is distinct from 'DELIVERY'
    or not exists (select 1 from public.courier_personnel where user_id = (select auth.uid()) and employment_status = 'ACTIVE') then
    raise exception 'Only active courier personnel can update parcel tracking.';
  end if;

  select parcel_id, current_status into v_parcel_id, v_current_status
  from public.parcels where tracking_number = upper(btrim(p_tracking_number)) for update;
  if not found then raise exception 'Parcel not found.'; end if;
  if not exists (
    select 1 from public.deliveries
    where parcel_id = v_parcel_id and personnel_id = (select auth.uid())
      and assignment_status in ('ASSIGNED', 'ACCEPTED')
  ) then raise exception 'This parcel is not assigned to your courier account.'; end if;

  if not coalesce(
    (v_current_status = 'REGISTERED' and p_next_status = 'PICKED_UP')
    or (v_current_status = 'PICKED_UP' and p_next_status = 'IN_TRANSIT')
    or (v_current_status = 'IN_TRANSIT' and p_next_status = 'OUT_FOR_DELIVERY')
    or (v_current_status = 'OUT_FOR_DELIVERY' and p_next_status = 'DELIVERED')
    or (v_current_status in ('PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY') and p_next_status = 'FAILED_DELIVERY'),
    false
  ) then raise exception 'That tracking status transition is not allowed.'; end if;
  if p_next_status = 'FAILED_DELIVERY' and nullif(btrim(p_remarks), '') is null then
    raise exception 'A reason is required for a failed delivery.';
  end if;
  if char_length(coalesce(p_location, '')) > 200 or char_length(coalesce(p_remarks, '')) > 500 then
    raise exception 'Location or remarks are too long.';
  end if;

  update public.parcels set current_status = p_next_status where parcel_id = v_parcel_id;
  update public.deliveries
  set assignment_status = case when p_next_status in ('DELIVERED', 'FAILED_DELIVERY') then 'COMPLETED' else 'ACCEPTED' end
  where parcel_id = v_parcel_id and personnel_id = (select auth.uid()) and assignment_status in ('ASSIGNED', 'ACCEPTED');
  insert into public.tracking_history (parcel_id, status, location, remarks, updated_by)
  values (v_parcel_id, p_next_status, nullif(btrim(p_location), ''),
    coalesce(nullif(btrim(p_remarks), ''), 'Tracking status updated by courier personnel.'), (select auth.uid()));
end;
$$;

revoke all on function private.assign_courier_delivery(text, uuid) from public, anon;
grant execute on function private.assign_courier_delivery(text, uuid) to authenticated;
revoke all on function private.record_courier_delivery_status(text, text, text, text) from public, anon;
grant execute on function private.record_courier_delivery_status(text, text, text, text) to authenticated;

create or replace function public.assign_parcel_delivery(p_tracking_number text, p_personnel_id uuid)
returns void language sql security invoker set search_path = ''
as $$ select private.assign_courier_delivery(p_tracking_number, p_personnel_id); $$;

create or replace function public.record_delivery_status(
  p_tracking_number text, p_next_status text, p_location text default null, p_remarks text default null
)
returns void language sql security invoker set search_path = ''
as $$ select private.record_courier_delivery_status(p_tracking_number, p_next_status, p_location, p_remarks); $$;

revoke all on function public.assign_parcel_delivery(text, uuid) from public, anon;
grant execute on function public.assign_parcel_delivery(text, uuid) to authenticated;
revoke all on function public.record_delivery_status(text, text, text, text) from public, anon;
grant execute on function public.record_delivery_status(text, text, text, text) to authenticated;

create function private.courier_completed_count()
returns bigint
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null or public.current_account_role() is distinct from 'DELIVERY'
    or not exists (select 1 from public.courier_personnel where user_id = (select auth.uid()) and employment_status = 'ACTIVE') then
    raise exception 'Only active courier personnel can view delivery totals.';
  end if;
  return (
    select count(distinct d.parcel_id) from public.deliveries d
    join public.parcels p on p.parcel_id = d.parcel_id
    where d.personnel_id = (select auth.uid()) and d.assignment_status = 'COMPLETED'
      and p.current_status in ('DELIVERED', 'RECEIVED')
  );
end;
$$;
revoke all on function private.courier_completed_count() from public, anon;
grant execute on function private.courier_completed_count() to authenticated;

create function public.courier_completed_count()
returns bigint
language sql
stable
security invoker
set search_path = ''
as $$ select private.courier_completed_count(); $$;
revoke all on function public.courier_completed_count() from public, anon;
grant execute on function public.courier_completed_count() to authenticated;