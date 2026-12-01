alter table public.parcels
  add column preferred_delivery_date date,
  add column preferred_delivery_time text check (preferred_delivery_time in ('9am-12pm', '12pm-3pm', '3pm-6pm')),
  add column payment_preference text check (payment_preference in ('card', 'cash'));

create schema private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- Register the parcel and its preferences atomically under the existing customer workflow.
create function private.register_shipping_parcel(
  p_recipient_name text, p_recipient_phone text, p_pickup_address text,
  p_delivery_address text, p_description text, p_weight numeric,
  p_delivery_date date, p_delivery_time text, p_payment_preference text
)
returns table(parcel_id bigint, tracking_number text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_parcel_id bigint;
  v_tracking_number text;
begin
  if (select auth.uid()) is null or public.current_account_role() is distinct from 'CUSTOMER' then
    raise exception 'Only active customer accounts can register parcels.';
  end if;
  if p_delivery_date is null or p_delivery_time is null
    or p_delivery_time not in ('9am-12pm', '12pm-3pm', '3pm-6pm')
    or p_payment_preference is null or p_payment_preference not in ('card', 'cash') then
    raise exception 'A valid delivery date, time window, and payment preference are required.';
  end if;

  select result.parcel_id, result.tracking_number into v_parcel_id, v_tracking_number
  from public.register_parcel(p_recipient_name, p_recipient_phone, p_pickup_address,
    p_delivery_address, p_description, p_weight) as result;

  update public.parcels
  set preferred_delivery_date = p_delivery_date,
      preferred_delivery_time = p_delivery_time,
      payment_preference = p_payment_preference
  where parcels.parcel_id = v_parcel_id and customer_id = (select auth.uid());
  if not found then
    raise exception 'Unable to save shipment preferences.';
  end if;
  return query select v_parcel_id, v_tracking_number;
end;
$$;

revoke all on function private.register_shipping_parcel(text, text, text, text, text, numeric, date, text, text) from public;
grant execute on function private.register_shipping_parcel(text, text, text, text, text, numeric, date, text, text) to authenticated;

create function public.register_shipping_parcel(
  p_recipient_name text, p_recipient_phone text, p_pickup_address text,
  p_delivery_address text, p_description text, p_weight numeric,
  p_delivery_date date, p_delivery_time text, p_payment_preference text
)
returns table(parcel_id bigint, tracking_number text)
language sql
security invoker
set search_path = ''
as $$
  select * from private.register_shipping_parcel(
    p_recipient_name, p_recipient_phone, p_pickup_address, p_delivery_address,
    p_description, p_weight, p_delivery_date, p_delivery_time, p_payment_preference
  );
$$;

revoke all on function public.register_shipping_parcel(text, text, text, text, text, numeric, date, text, text) from public;
grant execute on function public.register_shipping_parcel(text, text, text, text, text, numeric, date, text, text) to authenticated;