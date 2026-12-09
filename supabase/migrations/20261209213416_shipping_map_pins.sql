alter table public.parcels
  add column pickup_latitude numeric,
  add column pickup_longitude numeric,
  add column delivery_latitude numeric,
  add column delivery_longitude numeric,
  add constraint parcels_pickup_coordinates_check check (
    (pickup_latitude is null and pickup_longitude is null) or
    (pickup_latitude is not null and pickup_longitude is not null and pickup_latitude between -90 and 90 and pickup_longitude between -180 and 180)
  ),
  add constraint parcels_delivery_coordinates_check check (
    (delivery_latitude is null and delivery_longitude is null) or
    (delivery_latitude is not null and delivery_longitude is not null and delivery_latitude between -90 and 90 and delivery_longitude between -180 and 180)
  );

create function private.register_shipping_parcel(
  p_recipient_name text, p_recipient_phone text, p_pickup_address text,
  p_delivery_address text, p_description text, p_weight numeric,
  p_delivery_date date, p_delivery_time text, p_payment_preference text,
  p_pickup_latitude numeric, p_pickup_longitude numeric,
  p_delivery_latitude numeric, p_delivery_longitude numeric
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
  if p_pickup_latitude is null or p_pickup_longitude is null or p_delivery_latitude is null or p_delivery_longitude is null
    or p_pickup_latitude not between 2.6 and 3.8 or p_pickup_longitude not between 101.2 and 102
    or p_delivery_latitude not between 2.6 and 3.8 or p_delivery_longitude not between 101.2 and 102 then
    raise exception 'Pickup and delivery pins must be within the service area.';
  end if;

  select result.parcel_id, result.tracking_number into v_parcel_id, v_tracking_number
  from private.register_shipping_parcel(p_recipient_name, p_recipient_phone, p_pickup_address,
    p_delivery_address, p_description, p_weight, p_delivery_date, p_delivery_time, p_payment_preference) as result;

  update public.parcels
  set pickup_latitude = p_pickup_latitude, pickup_longitude = p_pickup_longitude,
      delivery_latitude = p_delivery_latitude, delivery_longitude = p_delivery_longitude
  where parcels.parcel_id = v_parcel_id and customer_id = (select auth.uid());
  if not found then
    raise exception 'Unable to save shipment map pins.';
  end if;
  return query select v_parcel_id, v_tracking_number;
end;
$$;

revoke all on function private.register_shipping_parcel(text, text, text, text, text, numeric, date, text, text, numeric, numeric, numeric, numeric) from public;
grant execute on function private.register_shipping_parcel(text, text, text, text, text, numeric, date, text, text, numeric, numeric, numeric, numeric) to authenticated;

create function public.register_shipping_parcel(
  p_recipient_name text, p_recipient_phone text, p_pickup_address text,
  p_delivery_address text, p_description text, p_weight numeric,
  p_delivery_date date, p_delivery_time text, p_payment_preference text,
  p_pickup_latitude numeric, p_pickup_longitude numeric,
  p_delivery_latitude numeric, p_delivery_longitude numeric
)
returns table(parcel_id bigint, tracking_number text)
language sql
security invoker
set search_path = ''
as $$
  select * from private.register_shipping_parcel(
    p_recipient_name, p_recipient_phone, p_pickup_address, p_delivery_address,
    p_description, p_weight, p_delivery_date, p_delivery_time, p_payment_preference,
    p_pickup_latitude, p_pickup_longitude, p_delivery_latitude, p_delivery_longitude
  );
$$;

revoke all on function public.register_shipping_parcel(text, text, text, text, text, numeric, date, text, text, numeric, numeric, numeric, numeric) from public;
grant execute on function public.register_shipping_parcel(text, text, text, text, text, numeric, date, text, text, numeric, numeric, numeric, numeric) to authenticated;
