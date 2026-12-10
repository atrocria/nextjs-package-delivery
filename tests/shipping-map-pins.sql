begin;

do $$
declare
  customer_id uuid := gen_random_uuid();
  courier_id uuid := gen_random_uuid();
  saved_id bigint;
  legacy_id bigint;
  denied boolean;
begin
  insert into auth.users (id, email, raw_user_meta_data) values
    (customer_id, customer_id::text || '@example.invalid', '{}'::jsonb),
    (courier_id, courier_id::text || '@example.invalid', '{}'::jsonb);
  update public.profiles set role = 'DELIVERY' where user_id = courier_id;
  perform set_config('request.jwt.claim.sub', customer_id::text, true);

  select result.parcel_id into saved_id
  from public.register_shipping_parcel('Test', '01234567890', 'Pickup', 'Delivery', 'Test', 1,
    current_date + 1, '9am-12pm', 'cash', 3.14, 101.69, 3.15, 101.70) as result;
  if not exists (select 1 from public.parcels where parcel_id = saved_id
    and pickup_latitude = 3.14 and pickup_longitude = 101.69
    and delivery_latitude = 3.15 and delivery_longitude = 101.70) then
    raise exception 'Shipping map pins were not saved';
  end if;

  select result.parcel_id into legacy_id
  from public.register_shipping_parcel('Test', '01234567890', 'Pickup', 'Delivery', 'Test', 1,
    current_date + 1, '9am-12pm', 'cash') as result;
  if not exists (select 1 from public.parcels where parcel_id = legacy_id
    and pickup_latitude is null and delivery_latitude is null) then
    raise exception 'Legacy registration no longer works';
  end if;

  denied := false;
  begin
    perform public.register_shipping_parcel('Test', '01234567890', 'Pickup', 'Delivery', 'Test', 1,
      current_date + 1, '9am-12pm', 'cash', 5, 101.69, 3.15, 101.70);
  exception when others then denied := true; end;
  if not denied then raise exception 'Out-of-area pin was accepted'; end if;

  denied := false;
  begin
    update public.parcels set pickup_longitude = null where parcel_id = saved_id;
  exception when check_violation then denied := true; end;
  if not denied then raise exception 'Incomplete coordinate pair was accepted'; end if;

  perform set_config('request.jwt.claim.sub', courier_id::text, true);
  denied := false;
  begin
    perform public.register_shipping_parcel('Test', '01234567890', 'Pickup', 'Delivery', 'Test', 1,
      current_date + 1, '9am-12pm', 'cash', 3.14, 101.69, 3.15, 101.70);
  exception when others then denied := true; end;
  if not denied then raise exception 'Courier registration was accepted'; end if;

  if has_function_privilege('anon', 'public.register_shipping_parcel(text,text,text,text,text,numeric,date,text,text,numeric,numeric,numeric,numeric)', 'EXECUTE') then
    raise exception 'Anonymous shipping registration was allowed';
  end if;
end;
$$;

rollback;
