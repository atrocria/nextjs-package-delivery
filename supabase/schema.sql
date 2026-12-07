create table if not exists public.shipping_drafts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  current_step smallint not null default 0 check (current_step between 0 and 3),
  draft_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.shipping_drafts enable row level security;

grant select, insert, update, delete on public.shipping_drafts to authenticated;

drop policy if exists "Users can read their own shipping drafts" on public.shipping_drafts;
create policy "Users can read their own shipping drafts"
  on public.shipping_drafts for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can create their own shipping drafts" on public.shipping_drafts;
create policy "Users can create their own shipping drafts"
  on public.shipping_drafts for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own shipping drafts" on public.shipping_drafts;
create policy "Users can update their own shipping drafts"
  on public.shipping_drafts for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can delete their own shipping drafts" on public.shipping_drafts;
create policy "Users can delete their own shipping drafts"
  on public.shipping_drafts for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.set_shipping_drafts_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_shipping_drafts_updated_at on public.shipping_drafts;
create trigger set_shipping_drafts_updated_at
  before update on public.shipping_drafts
  for each row execute function public.set_shipping_drafts_updated_at();

create table if not exists public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  phone text,
  address text,
  role text not null default 'customer' check (role in ('customer', 'courier')),
  created_at timestamptz not null default now()
);

alter table public.profiles
  add column if not exists full_name text,
  add column if not exists phone text,
  add column if not exists address text,
  add column if not exists role text not null default 'customer',
  add column if not exists created_at timestamptz not null default now();

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_role_check'
      and conrelid = 'public.profiles'::regclass
  ) then
    alter table public.profiles
      add constraint profiles_role_check check (role in ('customer', 'courier'));
  end if;
end;
$$;

alter table public.profiles enable row level security;

revoke insert, update, delete on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (phone, address) on public.profiles to authenticated;

drop policy if exists "Users can read their own profile" on public.profiles;
create policy "Users can read their own profile"
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own contact details" on public.profiles;
create policy "Users can update their own contact details"
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.profiles (user_id, full_name, phone, address)
  values (
    new.id,
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'phone'), ''),
    nullif(trim(new.raw_user_meta_data ->> 'address'), '')
  )
  on conflict (user_id) do update
    set full_name = excluded.full_name,
        phone = excluded.phone,
        address = excluded.address;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

revoke all on function public.handle_new_auth_user() from public, anon, authenticated;

insert into public.profiles (user_id, full_name, phone, address)
select
  users.id,
  nullif(trim(users.raw_user_meta_data ->> 'full_name'), ''),
  nullif(trim(users.raw_user_meta_data ->> 'phone'), ''),
  nullif(trim(users.raw_user_meta_data ->> 'address'), '')
from auth.users as users
on conflict (user_id) do nothing;

create table if not exists public.parcels (
  id uuid primary key default gen_random_uuid(),
  tracking_number text not null unique default (
    'PLP-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 16))
  ),
  sender_id uuid not null references auth.users (id) on delete restrict,
  recipient_id uuid references auth.users (id) on delete set null,
  recipient_name text not null,
  recipient_email text not null,
  recipient_phone text not null,
  item_description text not null,
  weight_kg numeric(8, 2) not null check (weight_kg > 0),
  pickup_address text not null,
  delivery_address text not null,
  status text not null default 'registered'
    check (status in ('registered', 'picked_up', 'in_transit', 'out_for_delivery', 'delivered', 'received')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists parcels_sender_created_idx
  on public.parcels (sender_id, created_at desc);
create index if not exists parcels_recipient_created_idx
  on public.parcels (recipient_id, created_at desc);

alter table public.parcels enable row level security;

revoke insert, update, delete on public.parcels from anon, authenticated;
grant select on public.parcels to authenticated;

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select coalesce(
    (select profile.role from public.profiles as profile where profile.user_id = auth.uid()),
    'customer'
  );
$$;

revoke all on function public.current_user_role() from public, anon;
grant execute on function public.current_user_role() to authenticated;

drop policy if exists "Customers and couriers can read permitted parcels" on public.parcels;
create policy "Customers and couriers can read permitted parcels"
  on public.parcels for select
  to authenticated
  using (
    sender_id = (select auth.uid())
    or recipient_id = (select auth.uid())
    or (select public.current_user_role()) = 'courier'
  );

create table if not exists public.parcel_tracking_events (
  id uuid primary key default gen_random_uuid(),
  parcel_id uuid not null references public.parcels (id) on delete cascade,
  status text not null
    check (status in ('registered', 'picked_up', 'in_transit', 'out_for_delivery', 'delivered', 'received')),
  note text not null,
  location text,
  actor_id uuid references auth.users (id) on delete set null,
  actor_role text not null check (actor_role in ('customer', 'courier')),
  created_at timestamptz not null default now()
);

create index if not exists parcel_tracking_events_history_idx
  on public.parcel_tracking_events (parcel_id, created_at);

alter table public.parcel_tracking_events enable row level security;

revoke insert, update, delete on public.parcel_tracking_events from anon, authenticated;
grant select on public.parcel_tracking_events to authenticated;

drop policy if exists "Users can read permitted parcel history" on public.parcel_tracking_events;
create policy "Users can read permitted parcel history"
  on public.parcel_tracking_events for select
  to authenticated
  using (
    exists (
      select 1
      from public.parcels as parcel
      where parcel.id = parcel_tracking_events.parcel_id
        and (
          parcel.sender_id = (select auth.uid())
          or parcel.recipient_id = (select auth.uid())
          or (select public.current_user_role()) = 'courier'
        )
    )
  );

create or replace function public.create_parcel(
  p_item_description text,
  p_weight_kg numeric,
  p_recipient_name text,
  p_recipient_email text,
  p_recipient_phone text,
  p_pickup_address text,
  p_delivery_address text
)
returns table (parcel_id uuid, tracking_number text)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_parcel_id uuid;
  v_tracking_number text;
  v_user_id uuid := auth.uid();
begin
  if v_user_id is null then
    raise exception 'Sign in to register a parcel.';
  end if;

  if public.current_user_role() <> 'customer' then
    raise exception 'Only customer accounts can register parcels.';
  end if;

  if nullif(trim(p_item_description), '') is null
     or nullif(trim(p_recipient_name), '') is null
     or nullif(trim(p_recipient_email), '') is null
     or nullif(trim(p_recipient_phone), '') is null
     or nullif(trim(p_pickup_address), '') is null
     or nullif(trim(p_delivery_address), '') is null
     or p_weight_kg is null
     or p_weight_kg <= 0 then
    raise exception 'Complete all parcel details and provide a weight greater than zero.';
  end if;

  insert into public.parcels (
    sender_id,
    recipient_id,
    recipient_name,
    recipient_email,
    recipient_phone,
    item_description,
    weight_kg,
    pickup_address,
    delivery_address
  )
  values (
    v_user_id,
    (select users.id from auth.users as users where lower(users.email) = lower(trim(p_recipient_email))),
    trim(p_recipient_name),
    lower(trim(p_recipient_email)),
    trim(p_recipient_phone),
    trim(p_item_description),
    p_weight_kg,
    trim(p_pickup_address),
    trim(p_delivery_address)
  )
  returning id, parcels.tracking_number into v_parcel_id, v_tracking_number;

  insert into public.parcel_tracking_events (parcel_id, status, note, actor_id, actor_role)
  values (v_parcel_id, 'registered', 'Parcel registered by the customer.', v_user_id, 'customer');

  return query select v_parcel_id, v_tracking_number;
end;
$$;

revoke all on function public.create_parcel(text, numeric, text, text, text, text, text) from public, anon;
grant execute on function public.create_parcel(text, numeric, text, text, text, text, text) to authenticated;

create or replace function public.update_parcel_status(
  p_tracking_number text,
  p_next_status text,
  p_note text default null,
  p_location text default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_parcel_id uuid;
  v_current_status text;
begin
  if auth.uid() is null or public.current_user_role() <> 'courier' then
    raise exception 'Only authenticated courier personnel can update delivery progress.';
  end if;

  select parcel.id, parcel.status
  into v_parcel_id, v_current_status
  from public.parcels as parcel
  where parcel.tracking_number = upper(trim(p_tracking_number))
  for update;

  if not found then
    raise exception 'Parcel not found.';
  end if;

  if not (
    (v_current_status = 'registered' and p_next_status = 'picked_up')
    or (v_current_status = 'picked_up' and p_next_status = 'in_transit')
    or (v_current_status = 'in_transit' and p_next_status = 'out_for_delivery')
    or (v_current_status = 'out_for_delivery' and p_next_status = 'delivered')
  ) then
    raise exception 'That delivery status transition is not allowed.';
  end if;

  update public.parcels
  set status = p_next_status, updated_at = now()
  where id = v_parcel_id;

  insert into public.parcel_tracking_events (
    parcel_id, status, note, location, actor_id, actor_role
  )
  values (
    v_parcel_id,
    p_next_status,
    coalesce(nullif(trim(p_note), ''), 'Delivery progress updated by courier personnel.'),
    nullif(trim(p_location), ''),
    auth.uid(),
    'courier'
  );
end;
$$;

revoke all on function public.update_parcel_status(text, text, text, text) from public, anon;
grant execute on function public.update_parcel_status(text, text, text, text) to authenticated;

create or replace function public.confirm_parcel_received(p_tracking_number text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_parcel_id uuid;
  v_status text;
begin
  if auth.uid() is null or public.current_user_role() <> 'customer' then
    raise exception 'Sign in with the recipient customer account to confirm delivery.';
  end if;

  select parcel.id, parcel.status
  into v_parcel_id, v_status
  from public.parcels as parcel
  where parcel.tracking_number = upper(trim(p_tracking_number))
    and parcel.recipient_id = auth.uid()
  for update;

  if not found then
    raise exception 'This parcel is not linked to your customer account.';
  end if;

  if v_status <> 'delivered' then
    raise exception 'The courier must mark the parcel delivered before you can confirm receipt.';
  end if;

  update public.parcels
  set status = 'received', updated_at = now()
  where id = v_parcel_id;

  insert into public.parcel_tracking_events (
    parcel_id, status, note, actor_id, actor_role
  )
  values (
    v_parcel_id,
    'received',
    'Receipt confirmed by the customer.',
    auth.uid(),
    'customer'
  );
end;
$$;

revoke all on function public.confirm_parcel_received(text) from public, anon;
grant execute on function public.confirm_parcel_received(text) to authenticated;

create or replace function public.link_parcels_to_new_recipient()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.email is not null then
    update public.parcels
    set recipient_id = new.id
    where recipient_id is null
      and lower(recipient_email) = lower(new.email);
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_link_parcels on auth.users;
create trigger on_auth_user_created_link_parcels
  after insert on auth.users
  for each row execute function public.link_parcels_to_new_recipient();

revoke all on function public.link_parcels_to_new_recipient() from public, anon, authenticated;
