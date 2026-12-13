create function private.courier_delivery_history()
returns table(
  parcel_id bigint,
  tracking_number text,
  customer_id uuid,
  recipient_name text,
  recipient_phone text,
  pickup_address text,
  delivery_address text,
  pickup_latitude numeric,
  pickup_longitude numeric,
  delivery_latitude numeric,
  delivery_longitude numeric,
  description text,
  weight numeric,
  current_status text,
  created_at timestamptz,
  preferred_delivery_date date,
  preferred_delivery_time text,
  payment_preference text,
  assigned_at timestamptz,
  assignment_status text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null
    or public.current_account_role() is distinct from 'DELIVERY'
    or not exists (
      select 1
      from public.courier_personnel c
      join public.profiles p on p.user_id = c.user_id
      where c.user_id = (select auth.uid())
        and c.employment_status = 'ACTIVE'
        and p.role = 'DELIVERY'
        and p.account_status = 'ACTIVE'
    ) then
    raise exception 'Only active courier personnel can view delivery history.';
  end if;

  return query
  select
    p.parcel_id,
    p.tracking_number,
    p.customer_id,
    p.recipient_name,
    p.recipient_phone,
    p.pickup_address,
    p.delivery_address,
    p.pickup_latitude,
    p.pickup_longitude,
    p.delivery_latitude,
    p.delivery_longitude,
    p.description,
    p.weight,
    p.current_status,
    p.created_at,
    p.preferred_delivery_date,
    p.preferred_delivery_time,
    p.payment_preference,
    d.assigned_at,
    d.assignment_status
  from public.deliveries d
  join public.parcels p on p.parcel_id = d.parcel_id
  where d.personnel_id = (select auth.uid())
  order by d.assigned_at desc;
end;
$$;

revoke all on function private.courier_delivery_history() from public, anon;
grant execute on function private.courier_delivery_history() to authenticated;

create function public.courier_delivery_history()
returns table(
  parcel_id bigint,
  tracking_number text,
  customer_id uuid,
  recipient_name text,
  recipient_phone text,
  pickup_address text,
  delivery_address text,
  pickup_latitude numeric,
  pickup_longitude numeric,
  delivery_latitude numeric,
  delivery_longitude numeric,
  description text,
  weight numeric,
  current_status text,
  created_at timestamptz,
  preferred_delivery_date date,
  preferred_delivery_time text,
  payment_preference text,
  assigned_at timestamptz,
  assignment_status text
)
language sql
stable
security invoker
set search_path = ''
as $$
  select * from private.courier_delivery_history();
$$;

revoke all on function public.courier_delivery_history() from public, anon;
grant execute on function public.courier_delivery_history() to authenticated;
