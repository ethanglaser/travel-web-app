-- Run this in your Supabase SQL Editor (Dashboard → SQL Editor → New query)

-- Profiles (extends auth.users)
create table if not exists public.profiles (
  id uuid references auth.users(id) on delete cascade primary key,
  username text unique,
  bio text,
  avatar_url text,
  updated_at timestamptz default now()
);

-- Automatically create a profile row when a user signs up
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id)
  values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Trips (either visited or planned)
create table if not exists public.trips (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  title text not null,
  status text not null default 'visited' check (status in ('visited', 'planned')),
  created_at timestamptz default now()
);

-- Locations (map pins attached to trips)
create table if not exists public.locations (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid references public.trips(id) on delete cascade not null,
  name text not null,
  latitude double precision not null,
  longitude double precision not null,
  date date,
  created_at timestamptz default now()
);

-- Posts (travel stories, linked to trips)
create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  trip_id uuid references public.trips(id) on delete set null,
  location_id uuid references public.locations(id) on delete set null,
  title text not null,
  content jsonb,
  created_at timestamptz default now()
);

-- Plans (trip planning documents)
create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  title text not null,
  destination text,
  start_date date,
  end_date date,
  content jsonb,
  created_at timestamptz default now()
);

-- Follows
create table if not exists public.follows (
  follower_id uuid references auth.users(id) on delete cascade not null,
  following_id uuid references auth.users(id) on delete cascade not null,
  created_at timestamptz default now(),
  primary key (follower_id, following_id)
);

-- ============================
-- Row Level Security (RLS)
-- ============================

alter table public.profiles enable row level security;
alter table public.trips enable row level security;
alter table public.locations enable row level security;
alter table public.posts enable row level security;
alter table public.plans enable row level security;
alter table public.follows enable row level security;

-- Profiles: anyone can read, only owner can update
create policy "Profiles are viewable by everyone" on public.profiles for select using (true);
create policy "Users can update own profile" on public.profiles for update using (auth.uid() = id);
create policy "Users can insert own profile" on public.profiles for insert with check (auth.uid() = id);

-- Trips: owner full access, others can read (for feed purposes)
create policy "Trips are viewable by everyone" on public.trips for select using (true);
create policy "Users manage own trips" on public.trips for all using (auth.uid() = user_id);

-- Locations: viewable by all, managed by trip owner
create policy "Locations are viewable by everyone" on public.locations for select using (true);
create policy "Users manage own locations" on public.locations for all
  using (exists (select 1 from public.trips where trips.id = locations.trip_id and trips.user_id = auth.uid()));

-- Posts: viewable by all, managed by owner
create policy "Posts are viewable by everyone" on public.posts for select using (true);
create policy "Users manage own posts" on public.posts for all using (auth.uid() = user_id);

-- Plans: private to owner
create policy "Users manage own plans" on public.plans for all using (auth.uid() = user_id);

-- Follows: viewable by all, managed by follower
create policy "Follows are viewable by everyone" on public.follows for select using (true);
create policy "Users manage own follows" on public.follows for all using (auth.uid() = follower_id);

-- ============================
-- Storage bucket for media
-- ============================
-- In Supabase Dashboard → Storage → Create bucket named "post-media" (enable Public)
-- Then run the policies below in a NEW SQL Editor query (separate from this file):

create policy "Authenticated users can upload"
on storage.objects for insert
to authenticated
with check (bucket_id = 'post-media');

create policy "Public can read post-media"
on storage.objects for select
to public
using (bucket_id = 'post-media');

create policy "Users can delete own uploads"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'post-media'
  AND auth.uid()::text = (storage.foldername(name))[1]
);
