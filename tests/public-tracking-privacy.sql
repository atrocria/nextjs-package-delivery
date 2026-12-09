begin;

do $$
declare
  owner_id uuid := gen_random_uuid();
  parcel_key bigint;
  tracking text;
  result jsonb;
begin
  insert into auth.users (id, email, raw_user_meta_data)
    values (owner_id, owner_id::text || '@example.invalid', '{}'::jsonb);
  insert into public.parcels (customer_id, recipient_name, recipient_phone, pickup_address, delivery_address, weight, current_status)
    values (owner_id, 'Test', '000', 'Secret pickup', 'Secret delivery', 2, 'REGISTERED')
    returning parcel_id, tracking_number into parcel_key, tracking;
  insert into public.tracking_history (parcel_id, status, location, remarks)
    values (parcel_key, 'REGISTERED', 'Secret pickup', 'Secret delivery');

  execute 'set local role anon';
  result := public.get_public_parcel_tracking(lower(tracking));
  execute 'reset role';
  if result is null or result->'parcel'->>'tracking_number' <> tracking
     or result->'parcel'->>'recipient_name' <> 'T***'
     or result->'parcel' ?| array['pickup_area', 'delivery_area', 'pickup_address', 'delivery_address', 'weight']
     or result::text like '%Secret%'
     or not exists (select 1 from jsonb_array_elements(result->'events') event where event->>'status' = 'REGISTERED') then
    raise exception 'Public tracking response is missing expected data or exposes private details';
  end if;
  if public.get_public_parcel_tracking('nonexistent-tracking-number') is not null then
    raise exception 'Unknown tracking number returned a parcel';
  end if;
end;
$$;

rollback;
