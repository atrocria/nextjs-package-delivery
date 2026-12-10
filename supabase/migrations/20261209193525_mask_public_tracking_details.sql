-- Public tracking must not reveal addresses, weight, or free-form locations.
create or replace function public.get_public_parcel_tracking(p_tracking_number text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'parcel', jsonb_build_object(
      'tracking_number', p.tracking_number,
      'recipient_name', left(p.recipient_name, 1) || '***',
      'current_status', p.current_status,
      'created_at', p.created_at,
      'preferred_delivery_date', p.preferred_delivery_date,
      'preferred_delivery_time', p.preferred_delivery_time
    ),
    'events', coalesce((
      select jsonb_agg(jsonb_build_object(
        'tracking_id', h.tracking_id, 'status', h.status, 'created_at', h.created_at
      ) order by h.created_at)
      from public.tracking_history h where h.parcel_id = p.parcel_id
    ), '[]'::jsonb)
  )
  from public.parcels p
  where p.tracking_number = upper(p_tracking_number)
$$;

revoke all on function public.get_public_parcel_tracking(text) from public;
grant execute on function public.get_public_parcel_tracking(text) to anon, authenticated;