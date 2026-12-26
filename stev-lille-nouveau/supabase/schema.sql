-- STEV Lille Galax RP — schéma initial
create extension if not exists pgcrypto;

do $$ begin
  create type public.staff_role as enum ('direction','agent');
exception when duplicate_object then null; end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  role public.staff_role not null default 'agent',
  created_at timestamptz not null default now()
);

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text not null,
  published boolean not null default false,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.directions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null,
  address text,
  image_url text,
  published boolean not null default false,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  category text not null,
  description text not null,
  status text not null default 'Nouveau',
  created_at timestamptz not null default now()
);

create table if not exists public.interventions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text,
  status text not null default 'À planifier',
  scheduled_at timestamptz,
  assigned_to uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create or replace function public.current_staff_role()
returns public.staff_role language sql stable security definer
set search_path = public
as $$ select role from public.profiles where id = auth.uid() $$;

alter table public.profiles enable row level security;
alter table public.posts enable row level security;
alter table public.directions enable row level security;
alter table public.reports enable row level security;
alter table public.interventions enable row level security;

drop policy if exists "staff read own profile" on public.profiles;
create policy "staff read own profile" on public.profiles for select to authenticated using (id = auth.uid() or public.current_staff_role() = 'direction');
drop policy if exists "direction manage profiles" on public.profiles;
create policy "direction manage profiles" on public.profiles for all to authenticated using (public.current_staff_role() = 'direction') with check (public.current_staff_role() = 'direction');

drop policy if exists "public read published posts" on public.posts;
create policy "public read published posts" on public.posts for select to anon, authenticated using (published = true);
drop policy if exists "direction manage posts" on public.posts;
create policy "direction manage posts" on public.posts for all to authenticated using (public.current_staff_role() = 'direction') with check (public.current_staff_role() = 'direction');

drop policy if exists "public read published directions" on public.directions;
create policy "public read published directions" on public.directions for select to anon, authenticated using (published = true);
drop policy if exists "direction manage directions" on public.directions;
create policy "direction manage directions" on public.directions for all to authenticated using (public.current_staff_role() = 'direction') with check (public.current_staff_role() = 'direction');

drop policy if exists "citizens create reports" on public.reports;
create policy "citizens create reports" on public.reports for insert to anon, authenticated with check (true);
drop policy if exists "direction read reports" on public.reports;
create policy "direction read reports" on public.reports for select to authenticated using (public.current_staff_role() = 'direction');
drop policy if exists "direction update reports" on public.reports;
create policy "direction update reports" on public.reports for update to authenticated using (public.current_staff_role() = 'direction') with check (public.current_staff_role() = 'direction');

drop policy if exists "staff read interventions" on public.interventions;
create policy "staff read interventions" on public.interventions for select to authenticated using (public.current_staff_role() in ('direction','agent'));
drop policy if exists "direction manage interventions" on public.interventions;
create policy "direction manage interventions" on public.interventions for all to authenticated using (public.current_staff_role() = 'direction') with check (public.current_staff_role() = 'direction');
drop policy if exists "agents update assigned interventions" on public.interventions;
create policy "agents update assigned interventions" on public.interventions for update to authenticated using (assigned_to = auth.uid() and public.current_staff_role() = 'agent') with check (assigned_to = auth.uid() and public.current_staff_role() = 'agent');

-- Bucket public pour affichage des photos publiées ; écriture réservée à la Direction.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('directions', 'directions', true, 8388608, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 8388608, allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "public view direction images" on storage.objects;
create policy "public view direction images" on storage.objects for select using (bucket_id = 'directions');
drop policy if exists "direction upload images" on storage.objects;
create policy "direction upload images" on storage.objects for insert to authenticated with check (bucket_id = 'directions' and public.current_staff_role() = 'direction');
drop policy if exists "direction update images" on storage.objects;
create policy "direction update images" on storage.objects for update to authenticated using (bucket_id = 'directions' and public.current_staff_role() = 'direction') with check (bucket_id = 'directions' and public.current_staff_role() = 'direction');
drop policy if exists "direction delete images" on storage.objects;
create policy "direction delete images" on storage.objects for delete to authenticated using (bucket_id = 'directions' and public.current_staff_role() = 'direction');

-- Après création des comptes dans Supabase Auth, attribuer les rôles depuis SQL Editor :
-- insert into public.profiles (id, display_name, role)
-- select id, 'Direction STEV', 'direction' from auth.users where email = 'EMAIL_DIRECTION';
-- insert into public.profiles (id, display_name, role)
-- select id, 'Agent STEV', 'agent' from auth.users where email = 'EMAIL_AGENT';
-- Ne jamais partager les mots de passe ni les clés privées.
