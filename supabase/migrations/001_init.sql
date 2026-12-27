-- ============================================================================
-- CARETRACK — Initial Schema, RLS, Storage, and Realtime (English)
-- ============================================================================

-- 1. PROFILES TABLE (Role Management)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  role text not null default 'reporter' check (role in ('reporter', 'operator')),
  created_at timestamptz not null default now()
);

-- Auto-create profile when a new user signs up
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, role)
  values (new.id, new.email, 'reporter')
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Helper function to check operator role without RLS recursion
create or replace function public.is_operator()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'operator'
  );
$$;

-- 2. REPORTS TABLE (Campus Facility Damage Reports)
create table if not exists public.reports (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  location text not null check (char_length(btrim(location)) between 1 and 80),
  status text not null default 'open' check (status in ('open', 'in_progress', 'resolved')),
  photo_url text,
  photo_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_reports_status_created_at
  on public.reports (status, created_at desc);

create index if not exists idx_reports_created_at
  on public.reports (created_at desc);

-- Auto-update updated_at timestamp
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_reports_updated_at on public.reports;
create trigger trg_reports_updated_at
  before update on public.reports
  for each row execute procedure public.set_updated_at();

-- 3. ROW LEVEL SECURITY (RLS)
alter table public.profiles enable row level security;
alter table public.reports enable row level security;

-- Profiles policies
drop policy if exists "Users can view own profile" on public.profiles;
create policy "Users can view own profile"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

-- Reports policies
drop policy if exists "Anyone can view reports" on public.reports;
create policy "Anyone can view reports"
  on public.reports for select
  to anon, authenticated
  using (true);

drop policy if exists "Authenticated users can create reports" on public.reports;
create policy "Authenticated users can create reports"
  on public.reports for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and status = 'open'
  );

drop policy if exists "Operators can update reports" on public.reports;
create policy "Operators can update reports"
  on public.reports for update
  to authenticated
  using (public.is_operator())
  with check (public.is_operator());

drop policy if exists "Operators or owners can delete reports" on public.reports;
create policy "Operators or owners can delete reports"
  on public.reports for delete
  to authenticated
  using (public.is_operator() or auth.uid() = user_id);

-- 4. STORAGE BUCKET & POLICIES (report-photos)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'report-photos',
  'report-photos',
  true,
  5242880, -- 5 MB
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can view report photos" on storage.objects;
create policy "Public can view report photos"
  on storage.objects for select
  to public
  using (bucket_id = 'report-photos');

drop policy if exists "Authenticated users can upload own report photos" on storage.objects;
create policy "Authenticated users can upload own report photos"
  on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'report-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Owners or operators can delete report photos" on storage.objects;
create policy "Owners or operators can delete report photos"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'report-photos'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_operator()
    )
  );

-- 5. SUPABASE REALTIME
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'reports'
  ) then
    alter publication supabase_realtime add table public.reports;
  end if;
end $$;
