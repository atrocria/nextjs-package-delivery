begin;

do $$
declare
  owner_id uuid := gen_random_uuid();
  other_id uuid := gen_random_uuid();
  admin_id uuid := gen_random_uuid();
  courier_id uuid := gen_random_uuid();
  inactive_id uuid := gen_random_uuid();
  parcel_key bigint;
  tracking text;
  picked_tracking text;
  denied boolean;
begin
  insert into auth.users (id, email, raw_user_meta_data) values
    (owner_id, owner_id::text || '@example.invalid', '{}'::jsonb),
    (other_id, other_id::text || '@example.invalid', '{}'::jsonb),
    (admin_id, admin_id::text || '@example.invalid', '{}'::jsonb),
    (courier_id, courier_id::text || '@example.invalid', '{}'::jsonb),
    (inactive_id, inactive_id::text || '@example.invalid', '{}'::jsonb);
  update public.profiles set role = 'ADMIN' where user_id = admin_id;
  update public.profiles set role = 'DELIVERY' where user_id = courier_id;
  update public.profiles set account_status = 'INACTIVE' where user_id = inactive_id;
  insert into public.admins (user_id, full_name) values (admin_id, 'Test');
  insert into public.courier_personnel (user_id, staff_number, full_name)
    values (courier_id, 'T' || left(courier_id::text, 20), 'Test');

  insert into public.parcels (customer_id, recipient_name, recipient_phone, pickup_address, delivery_address, current_status)
    values (owner_id, 'Test', '000', 'Test', 'Test', 'REGISTERED')
    returning parcel_id, tracking_number into parcel_key, tracking;
  insert into public.parcels (customer_id, recipient_name, recipient_phone, pickup_address, delivery_address, current_status)
    values (owner_id, 'Test', '000', 'Test', 'Test', 'PICKED_UP')
    returning tracking_number into picked_tracking;

  perform set_config('request.jwt.claim.sub', admin_id::text, true);
  perform public.assign_parcel_delivery(tracking, courier_id);
  for i in 1..5 loop
    perform set_config('request.jwt.claim.sub', (case i when 1 then other_id when 2 then courier_id when 3 then inactive_id when 4 then admin_id else owner_id end)::text, true);
    denied := false;
    begin
      perform public.cancel_customer_parcel(case when i = 5 then picked_tracking else tracking end);
    exception when others then
      denied := true;
    end;
    if not denied then raise exception 'Cancellation denial test % failed', i; end if;
  end loop;

  perform set_config('request.jwt.claim.sub', owner_id::text, true);
  execute 'set local role authenticated';
  denied := false;
  begin
    update public.parcels set current_status = 'CANCELLED' where parcel_id = parcel_key;
  exception when insufficient_privilege then
    denied := true;
  end;
  if not denied then raise exception 'Direct parcel updates must be denied'; end if;
  perform public.cancel_customer_parcel(tracking);
  execute 'reset role';
  if not exists (select 1 from public.parcels where parcel_id = parcel_key and current_status = 'CANCELLED')
    or not exists (select 1 from public.deliveries where parcel_id = parcel_key and assignment_status = 'CANCELLED')
    or not exists (select 1 from public.tracking_history where parcel_id = parcel_key and status = 'CANCELLED' and updated_by = owner_id) then
    raise exception 'Cancellation or tracking history failed';
  end if;

  denied := false;
  begin
    perform public.cancel_customer_parcel(tracking);
  exception when others then
    denied := true;
  end;
  if not denied then raise exception 'Repeated cancellation allowed'; end if;

  perform set_config('request.jwt.claim.sub', admin_id::text, true);
  denied := false;
  begin
    perform public.assign_parcel_delivery(tracking, courier_id);
  exception when others then
    denied := true;
  end;
  if not denied then raise exception 'Cancelled parcel assignment allowed'; end if;
  if has_function_privilege('anon', 'public.cancel_customer_parcel(text)', 'EXECUTE')
    or not has_function_privilege('authenticated', 'public.cancel_customer_parcel(text)', 'EXECUTE') then
    raise exception 'Function grants incorrect';
  end if;
end;
$$;

rollback;
