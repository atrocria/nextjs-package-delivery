-- =====================================================
-- Feedback & Complaint ticket system
-- 在 Supabase Dashboard > SQL Editor 里整段运行一次
-- =====================================================

-- 判断当前用户是不是管理员（security definer 可避免 profiles 的 RLS 递归）
create or replace function public.is_admin()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from public.profiles
    where user_id = auth.uid() and role = 'ADMIN'
  );
$$;

-- ---------- tickets ----------
create table if not exists public.tickets (
  ticket_id       uuid primary key default gen_random_uuid(),
  ticket_number   text not null unique,
  user_id         uuid not null references auth.users(id) on delete cascade,
  customer_name   text not null,
  type            text not null check (type in ('FEEDBACK','COMPLAINT','INQUIRY')),
  subject         text not null,
  description     text not null,
  priority        text not null default 'NORMAL' check (priority in ('LOW','NORMAL','HIGH','URGENT')),
  current_status  text not null default 'OPEN' check (current_status in ('OPEN','IN_PROGRESS','RESOLVED','ESCALATED','CLOSED')),
  rating          smallint check (rating between 1 and 5),
  rating_comment  text,
  evidence_paths  text[] not null default '{}',
  created_at      timestamptz not null default now()
);

create index if not exists tickets_user_idx    on public.tickets (user_id);
create index if not exists tickets_status_idx  on public.tickets (current_status);
create index if not exists tickets_created_idx on public.tickets (created_at desc);

-- ---------- ticket_responses ----------
create table if not exists public.ticket_responses (
  response_id   uuid primary key default gen_random_uuid(),
  ticket_id     uuid not null references public.tickets(ticket_id) on delete cascade,
  author_id     uuid references auth.users(id) on delete set null,
  author_name   text not null,
  author_role   text not null check (author_role in ('ADMIN','CUSTOMER','SYSTEM')),
  message       text not null,
  status_after  text check (status_after in ('OPEN','IN_PROGRESS','RESOLVED','ESCALATED','CLOSED')),
  created_at    timestamptz not null default now()
);

create index if not exists ticket_responses_ticket_idx on public.ticket_responses (ticket_id, created_at);

-- ---------- RLS ----------
alter table public.tickets          enable row level security;
alter table public.ticket_responses enable row level security;

-- tickets
drop policy if exists "tickets_select" on public.tickets;
create policy "tickets_select" on public.tickets
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "tickets_insert_own" on public.tickets;
create policy "tickets_insert_own" on public.tickets
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "tickets_update" on public.tickets;
create policy "tickets_update" on public.tickets
  for update to authenticated
  using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());

-- ticket_responses
drop policy if exists "responses_select" on public.ticket_responses;
create policy "responses_select" on public.ticket_responses
  for select to authenticated
  using (
    public.is_admin()
    or exists (select 1 from public.tickets t
               where t.ticket_id = ticket_responses.ticket_id and t.user_id = auth.uid())
  );

-- 管理员回复
drop policy if exists "responses_insert_admin" on public.ticket_responses;
create policy "responses_insert_admin" on public.ticket_responses
  for insert to authenticated
  with check (public.is_admin());

-- 客户评分过低时，系统自动写入升级记录
drop policy if exists "responses_insert_system" on public.ticket_responses;
create policy "responses_insert_system" on public.ticket_responses
  for insert to authenticated
  with check (
    author_role = 'SYSTEM'
    and exists (select 1 from public.tickets t
                where t.ticket_id = ticket_responses.ticket_id and t.user_id = auth.uid())
  );

-- ---------- Storage: 证据图片 ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('ticket-evidence', 'ticket-evidence', false, 5242880,
        array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do nothing;

-- 文件路径格式：<user_id>/<ticket_number>/<file>
drop policy if exists "evidence_insert_own" on storage.objects;
create policy "evidence_insert_own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'ticket-evidence' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "evidence_select" on storage.objects;
create policy "evidence_select" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'ticket-evidence'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

-- 刷新 API 的 schema cache（解决 "Could not find the table ... in the schema cache"）
notify pgrst, 'reload schema';
