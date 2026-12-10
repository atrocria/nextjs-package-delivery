alter table public.parcels
  drop constraint parcels_current_status_check;
alter table public.parcels add constraint parcels_current_status_check
  check (current_status in ('REGISTERED', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'RECEIVED', 'FAILED_DELIVERY', 'CANCELLED'));

alter table public.tracking_history drop constraint tracking_history_status_check;
alter table public.tracking_history add constraint tracking_history_status_check
  check (status in ('REGISTERED', 'PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY', 'DELIVERED', 'RECEIVED', 'FAILED_DELIVERY', 'CANCELLED'));

create function private.confirm_parcel_received(p_tracking_number text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_parcel_id bigint;
  v_status text;
  v_role text;
begin
  v_role := public.current_account_role();
  if (select auth.uid()) is null or v_role is null or v_role not in ('CUSTOMER', 'ADMIN') then
    raise exception 'Only active customers and administrators can confirm receipt.';
  end if;

  select parcel_id, current_status into v_parcel_id, v_status
  from public.parcels
  where tracking_number = upper(btrim(p_tracking_number))
    and (v_role = 'ADMIN' or customer_id = (select auth.uid()))
  for update;

  if not found then
    raise exception 'Parcel not found.';
  end if;
  if v_status <> 'DELIVERED' then
    raise exception 'Only delivered parcels can be confirmed as received.';
  end if;

  update public.parcels set current_status = 'RECEIVED' where parcel_id = v_parcel_id;
  insert into public.tracking_history (parcel_id, status, remarks, updated_by)
  values (v_parcel_id, 'RECEIVED', 'Receipt confirmed.', (select auth.uid()));
end;
$$;

revoke all on function private.confirm_parcel_received(text) from public, anon;
grant execute on function private.confirm_parcel_received(text) to authenticated;

create function public.confirm_parcel_received(p_tracking_number text)
returns void
language sql
security invoker
set search_path = ''
as $$
  select private.confirm_parcel_received(p_tracking_number);
$$;

revoke all on function public.confirm_parcel_received(text) from public, anon;
grant execute on function public.confirm_parcel_received(text) to authenticated;