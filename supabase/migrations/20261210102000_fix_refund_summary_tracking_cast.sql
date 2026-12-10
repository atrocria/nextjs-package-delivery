-- Fix: refund_request_summary() returned parcels.tracking_number (varchar(30))
-- straight into a column declared as text, which Postgres rejects at run time with
--   ERROR 42804: structure of query does not match function result type
--   DETAIL: Returned type character varying(30) does not match expected type text in column 3.
--
-- Casting the column to text makes the function independent of how the parcels
-- table was created (schema.sql originally used varchar(30)). No data is touched.

create or replace function public.refund_request_summary(p_request_number text default null)
returns table (
  request_number  text,
  receipt_number  text,
  tracking_number text,
  paid_amount     numeric,
  refund_amount   numeric,
  parcel_stage    text,
  request_status  text,
  reason          text,
  decision_remark text,
  created_at      timestamptz,
  processed_at    timestamptz
)
language plpgsql security definer set search_path = public as $$
declare
  v_caller uuid := auth.uid();
  v_role   text;
begin
  if v_caller is null then
    raise exception 'Please sign in to continue.';
  end if;

  select pr.role into v_role from public.profiles pr where pr.user_id = v_caller;

  return query
    select rq.request_number,
           pm.receipt_number,
           x.tracking_number::text,
           rq.paid_amount::numeric,
           rq.refund_amount::numeric,
           rq.parcel_stage,
           rq.status,
           rq.reason,
           rq.decision_remark,
           rq.created_at,
           rq.processed_at
      from public.refund_requests rq
      join public.payments pm on pm.payment_id = rq.payment_id
      join public.parcels  x  on x.parcel_id   = rq.parcel_id
     where (p_request_number is null
            or upper(rq.request_number) = upper(trim(p_request_number)))
       and (v_role = 'ADMIN' or rq.customer_id = v_caller)
     order by rq.created_at desc;
end $$;

grant execute on function public.refund_request_summary(text) to authenticated;