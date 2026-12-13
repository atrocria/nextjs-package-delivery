begin;

do $$
declare
  owner_id uuid := gen_random_uuid();
  admin_id uuid := gen_random_uuid();
  courier_id uuid := gen_random_uuid();
  other_id uuid := gen_random_uuid();
  inactive_id uuid := gen_random_uuid();
  parcel_key bigint;
  tracking text;
  second_tracking text;
  cancelled_tracking text;
  reassigned_tracking text;
  denied boolean;
  changed integer;
begin
  insert into auth.users (id, email, raw_user_meta_data) values
    (owner_id, owner_id::text || '@example.invalid', '{}'::jsonb),
    (admin_id, admin_id::text || '@example.invalid', '{}'::jsonb),
    (courier_id, courier_id::text || '@example.invalid', '{}'::jsonb),
    (other_id, other_id::text || '@example.invalid', '{}'::jsonb),
    (inactive_id, inactive_id::text || '@example.invalid', '{}'::jsonb);
  update public.profiles set role = 'ADMIN' where user_id = admin_id;
  update public.profiles set role = 'DELIVERY' where user_id in (courier_id, other_id, inactive_id);
  update public.profiles set account_status = 'INACTIVE' where user_id = inactive_id;
  insert into public.admins (user_id, full_name) values (admin_id, 'Test');
  insert into public.courier_personnel (user_id, staff_number, full_name) values
    (courier_id, 'A' || left(courier_id::text, 20), 'Test'),
    (other_id, 'B' || left(other_id::text, 20), 'Test'),
    (inactive_id, 'C' || left(inactive_id::text, 20), 'Test');
  insert into public.parcels (customer_id, recipient_name, recipient_phone, pickup_address, delivery_address)
    values (owner_id, 'Test', '000', 'Pickup', 'Delivery') returning parcel_id, tracking_number into parcel_key, tracking;
  insert into public.parcels (customer_id, recipient_name, recipient_phone, pickup_address, delivery_address)
    values (owner_id, 'Test', '000', 'Pickup', 'Delivery') returning tracking_number into second_tracking;
  insert into public.parcels (customer_id, recipient_name, recipient_phone, pickup_address, delivery_address)
    values (owner_id, 'Test', '000', 'Pickup', 'Delivery') returning tracking_number into cancelled_tracking;
  insert into public.parcels (customer_id, recipient_name, recipient_phone, pickup_address, delivery_address)
    values (owner_id, 'Test', '000', 'Pickup', 'Delivery') returning tracking_number into reassigned_tracking;

  perform set_config('request.jwt.claim.sub', courier_id::text, true);
  execute 'set local role authenticated';
  update public.courier_personnel set vehicle_type = 'Bicycle', vehicle_registration = 'ABC', availability = 'UNAVAILABLE' where user_id = courier_id;
  get diagnostics changed = row_count;
  if changed <> 1 then raise exception 'Courier settings update failed'; end if;
  update public.courier_personnel set availability = 'UNAVAILABLE' where user_id = other_id;
  get diagnostics changed = row_count;
  if changed <> 0 then raise exception 'Another courier was updated'; end if;
  denied := false;
  begin
    update public.courier_personnel set staff_number = 'FORGED' where user_id = courier_id;
  exception when insufficient_privilege then denied := true; end;
  if not denied then raise exception 'Staff number update was allowed'; end if;
  execute 'reset role';

  perform set_config('request.jwt.claim.sub', admin_id::text, true);
  denied := false;
  begin perform public.assign_parcel_delivery(tracking, courier_id); exception when others then denied := true; end;
  if not denied then raise exception 'Unavailable courier was assigned'; end if;
  update public.courier_personnel set availability = 'AVAILABLE' where user_id = courier_id;
  perform public.assign_parcel_delivery(tracking, courier_id);
  perform public.assign_parcel_delivery(second_tracking, courier_id);
  perform public.assign_parcel_delivery(cancelled_tracking, courier_id);
  perform public.assign_parcel_delivery(reassigned_tracking, courier_id);
  perform public.assign_parcel_delivery(reassigned_tracking, other_id);
  update public.courier_personnel set availability = 'UNAVAILABLE' where user_id = courier_id;

  perform set_config('request.jwt.claim.sub', other_id::text, true);
  denied := false;
  begin perform public.record_delivery_status(tracking, 'PICKED_UP'); exception when others then denied := true; end;
  if not denied then raise exception 'Unassigned courier updated parcel'; end if;
  perform set_config('request.jwt.claim.sub', inactive_id::text, true);
  denied := false;
  begin perform public.record_delivery_status(tracking, 'PICKED_UP'); exception when others then denied := true; end;
  if not denied then raise exception 'Inactive courier updated parcel'; end if;
  perform set_config('request.jwt.claim.sub', courier_id::text, true);
  denied := false;
  begin perform public.record_delivery_status(reassigned_tracking, 'PICKED_UP'); exception when others then denied := true; end;
  if not denied then raise exception 'Reassigned courier updated parcel'; end if;
  denied := false;
  begin perform public.record_delivery_status(tracking, 'FAILED_DELIVERY', null, 'Failed'); exception when others then denied := true; end;
  if not denied then raise exception 'Failure before pickup was allowed'; end if;
  perform public.record_delivery_status(tracking, 'PICKED_UP');
  denied := false;
  begin perform public.record_delivery_status(tracking, 'FAILED_DELIVERY', null, ' '); exception when others then denied := true; end;
  if not denied then raise exception 'Failure without reason was allowed'; end if;
  perform public.record_delivery_status(tracking, 'FAILED_DELIVERY', null, 'Recipient unavailable');
  if not exists (select 1 from public.tracking_history where parcel_id = parcel_key and status = 'FAILED_DELIVERY' and remarks = 'Recipient unavailable' and updated_by = courier_id)
    or not exists (select 1 from public.deliveries where parcel_id = parcel_key and assignment_status = 'COMPLETED') then
    raise exception 'Failed delivery was not recorded atomically';
  end if;

  perform public.record_delivery_status(second_tracking, 'PICKED_UP');
  perform public.record_delivery_status(second_tracking, 'IN_TRANSIT');
  perform public.record_delivery_status(second_tracking, 'OUT_FOR_DELIVERY');
  perform public.record_delivery_status(second_tracking, 'DELIVERED');
  if public.courier_completed_count() <> 1 then raise exception 'Completed count is incorrect'; end if;
  if not exists (
    select 1 from public.courier_delivery_history()
    where tracking_number = second_tracking and assignment_status = 'COMPLETED'
  ) then raise exception 'Completed courier delivery is missing from history'; end if;
  perform set_config('request.jwt.claim.sub', other_id::text, true);
  if exists (
    select 1 from public.courier_delivery_history()
    where tracking_number = second_tracking
  ) then raise exception 'Courier history exposed another courier''s delivery'; end if;
  perform set_config('request.jwt.claim.sub', courier_id::text, true);
  denied := false;
  begin perform public.record_delivery_status(second_tracking, 'DELIVERED'); exception when others then denied := true; end;
  if not denied then raise exception 'Repeated completion was allowed'; end if;

  perform set_config('request.jwt.claim.sub', owner_id::text, true);
  perform public.cancel_customer_parcel(cancelled_tracking);
  perform set_config('request.jwt.claim.sub', courier_id::text, true);
  denied := false;
  begin perform public.record_delivery_status(cancelled_tracking, 'PICKED_UP'); exception when others then denied := true; end;
  if not denied then raise exception 'Cancelled parcel was picked up'; end if;

  perform set_config('request.jwt.claim.sub', gen_random_uuid()::text, true);
  denied := false;
  begin perform public.assign_parcel_delivery(reassigned_tracking, courier_id); exception when others then denied := true; end;
  if not denied then raise exception 'Account without a profile assigned a parcel'; end if;

  if has_function_privilege('anon', 'public.record_delivery_status(text,text,text,text)', 'EXECUTE')
    or has_function_privilege('anon', 'public.courier_completed_count()', 'EXECUTE')
    or has_function_privilege('anon', 'public.courier_delivery_history()', 'EXECUTE') then
    raise exception 'Anonymous execution was allowed';
  end if;
end;
$$;

rollback;
