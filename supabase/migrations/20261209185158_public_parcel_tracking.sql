-- Read-only, masked parcel lookup for signed-out visitors. Exposes no phone, customer id or full addresses.
create or replace function public.get_public_parcel_tracking(p_tracking_number text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'parcel', jsonb_build_object(
      'tracking_number', p.tracking_number,
      'recipient_name', left(p.recipient_name, 1) || '***',
      'pickup_area', array_to_string((string_to_array(p.pickup_address, ','))[greatest(array_length(string_to_array(p.pickup_address, ','), 1) - 1, 1):], ','),
      'delivery_area', array_to_string((string_to_array(p.delivery_address, ','))[greatest(array_length(string_to_array(p.delivery_address, ','), 1) - 1, 1):], ','),
      'weight', p.weight,
      'current_status', p.current_status,
      'created_at', p.created_at,
      'preferred_delivery_date', p.preferred_delivery_date,
      'preferred_delivery_time', p.preferred_delivery_time
    ),
    'events', coalesce((
      select jsonb_agg(jsonb_build_object(
        'tracking_id', h.tracking_id, 'status', h.status, 'location', h.location,
        'remarks', null, 'created_at', h.created_at) order by h.created_at)
      from public.tracking_history h where h.parcel_id = p.parcel_id
    ), '[]'::jsonb)
  )
  from public.parcels p
  where p.tracking_number = upper(p_tracking_number)
$$;

revoke all on function public.get_public_parcel_tracking(text) from public;
grant execute on function public.get_public_parcel_tracking(text) to anon, authenticated;
