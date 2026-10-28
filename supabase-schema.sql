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

-- ============================
-- Plan stops & budgets
-- ============================
-- Run this block in the Supabase SQL Editor to upgrade existing "plans" rows
-- to the stop/budget structure. A plan now links to a "trip" (status 'planned')
-- so its stops' locations can show up as pins on the Home map.

alter table public.plans add column if not exists trip_id uuid references public.trips(id) on delete set null;
alter table public.plans add column if not exists travelers integer not null default 1;
alter table public.plans drop column if exists destination;
alter table public.plans drop column if exists start_date;
alter table public.plans drop column if exists end_date;

-- Stops: one per destination within a plan (e.g. Dublin, then Galway)
create table if not exists public.plan_stops (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid references public.plans(id) on delete cascade not null,
  location_id uuid references public.locations(id) on delete set null,
  name text not null,
  order_index integer not null default 0,
  start_date date,
  end_date date,
  duration_days integer,
  notes jsonb,
  created_at timestamptz default now()
);

-- Budget line items: category breakdown within a stop
-- "cost" is the low/only estimate; "cost_max" is optional for a range
-- (e.g. still-researching "$50-80") and left null once you have a firm number.
create table if not exists public.plan_budget_items (
  id uuid primary key default gen_random_uuid(),
  stop_id uuid references public.plan_stops(id) on delete cascade not null,
  category text not null,
  description text,
  cost numeric not null default 0,
  cost_max numeric,
  currency text not null default 'USD',
  per_person boolean not null default false,
  per_day boolean not null default false,
  order_index integer not null default 0,
  created_at timestamptz default now()
);

alter table public.plan_stops enable row level security;
alter table public.plan_budget_items enable row level security;

create policy "Users manage own plan stops" on public.plan_stops for all
  using (exists (select 1 from public.plans where plans.id = plan_stops.plan_id and plans.user_id = auth.uid()));

create policy "Users manage own plan budget items" on public.plan_budget_items for all
  using (exists (
    select 1 from public.plan_stops
    join public.plans on plans.id = plan_stops.plan_id
    where plan_stops.id = plan_budget_items.stop_id and plans.user_id = auth.uid()
  ));

-- ============================
-- Highlights (zoomed-in points of interest within a stop or post)
-- ============================
-- A highlight belongs to exactly one of: a plan stop (private, owner-only)
-- or a post (public, viewable by everyone like the post itself).

create table if not exists public.highlights (
  id uuid primary key default gen_random_uuid(),
  stop_id uuid references public.plan_stops(id) on delete cascade,
  post_id uuid references public.posts(id) on delete cascade,
  name text not null,
  latitude double precision,
  longitude double precision,
  note text,
  kind text not null default 'sight' check (kind in ('sight', 'destination', 'divider')),
  order_index integer not null default 0,
  created_at timestamptz default now(),
  constraint highlights_one_parent check (
    (stop_id is not null and post_id is null) or (stop_id is null and post_id is not null)
  ),
  constraint highlights_divider_no_coords check (
    (kind = 'divider' and latitude is null and longitude is null)
    or (kind <> 'divider' and latitude is not null and longitude is not null)
  )
);

alter table public.highlights add column if not exists kind text not null default 'sight';
alter table public.highlights alter column latitude drop not null;
alter table public.highlights alter column longitude drop not null;

alter table public.highlights enable row level security;

create policy "Highlights are viewable via public posts" on public.highlights for select
  using (post_id is not null);

create policy "Users manage own highlights" on public.highlights for all
  using (
    (stop_id is not null and exists (
      select 1 from public.plan_stops
      join public.plans on plans.id = plan_stops.plan_id
      where plan_stops.id = highlights.stop_id and plans.user_id = auth.uid()
    ))
    or
    (post_id is not null and exists (
      select 1 from public.posts where posts.id = highlights.post_id and posts.user_id = auth.uid()
    ))
  );

-- ============================
-- Cost ranges for budget items
-- ============================
-- Run this if plan_budget_items already exists from an earlier migration.

alter table public.plan_budget_items add column if not exists cost_max numeric;

-- ============================
-- Transfers between stops (train/flight/drive/etc. leaving a stop)
-- ============================
-- One optional transfer per stop, representing the trip from that stop to
-- whichever stop comes next in the plan's order.

create table if not exists public.plan_transfers (
  id uuid primary key default gen_random_uuid(),
  from_stop_id uuid references public.plan_stops(id) on delete cascade not null unique,
  mode text,
  description text,
  cost numeric not null default 0,
  cost_max numeric,
  currency text not null default 'USD',
  per_person boolean not null default false,
  created_at timestamptz default now()
);

-- Run this if plan_transfers already exists from an earlier migration.
alter table public.plan_transfers add column if not exists per_person boolean not null default false;

alter table public.plan_transfers enable row level security;

create policy "Users manage own plan transfers" on public.plan_transfers for all
  using (exists (
    select 1 from public.plan_stops
    join public.plans on plans.id = plan_stops.plan_id
    where plan_stops.id = plan_transfers.from_stop_id and plans.user_id = auth.uid()
  ));

-- ============================
-- Post thumbnails
-- ============================
-- A cover image for a post/trip, chosen by the author, shown on the blog timeline.

alter table public.posts add column if not exists thumbnail_url text;

-- ============================
-- Tags
-- ============================
-- A fixed set of preset tags (user_id is null) plus per-user custom tags,
-- attached to posts many-to-many so a blog can be filtered/grouped by tag.

create table if not exists public.tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  name text not null,
  created_at timestamptz default now()
);

-- NULLs don't collide under a plain unique constraint, so preset name
-- uniqueness and per-user custom tag name uniqueness need separate partial indexes.
create unique index if not exists tags_preset_name_unique on public.tags (name) where user_id is null;
create unique index if not exists tags_user_name_unique on public.tags (user_id, name) where user_id is not null;

create table if not exists public.post_tags (
  post_id uuid references public.posts(id) on delete cascade not null,
  tag_id uuid references public.tags(id) on delete cascade not null,
  primary key (post_id, tag_id)
);

alter table public.tags enable row level security;
alter table public.post_tags enable row level security;

create policy "Tags are viewable by everyone" on public.tags for select using (true);
create policy "Users create own custom tags" on public.tags for insert with check (auth.uid() = user_id);
create policy "Users delete own custom tags" on public.tags for delete using (auth.uid() = user_id);

create policy "Post tags are viewable by everyone" on public.post_tags for select using (true);
create policy "Users manage own post tags" on public.post_tags for all
  using (exists (select 1 from public.posts where posts.id = post_tags.post_id and posts.user_id = auth.uid()));

insert into public.tags (user_id, name)
select null, name from (values
  ('National Park'), ('International'), ('Backpacking'), ('Camping'), ('Nature'),
  ('City'), ('Weekend Trip'), ('Road Trip'), ('Beach'), ('Hiking'),
  ('Mountains'), ('Food & Drink'), ('Culture'), ('Solo Travel'), ('Island')
) as preset(name)
on conflict (name) where user_id is null do nothing;

-- ============================
-- Multiple locations per post
-- ============================
-- A post can now pin several locations (each shows up as its own pin on the
-- Home map), instead of just one. Locations link directly to their post via
-- post_id; the old single posts.location_id column is retired.

alter table public.locations add column if not exists post_id uuid references public.posts(id) on delete cascade;

update public.locations set post_id = posts.id
from public.posts
where posts.location_id = locations.id and locations.post_id is null;

alter table public.posts drop column if exists location_id;

-- ============================
-- Draft posts
-- ============================
-- A post can be saved as a draft: it still shows up in "My Posts" for the
-- owner to keep editing, but is excluded from the public blog and from
-- followers' feeds until published.

alter table public.posts add column if not exists status text not null default 'published' check (status in ('draft', 'published'));

-- ============================
-- AI usage (rate limiting for the AI plan-assist edge function)
-- ============================
-- One row per user per day; the edge function increments this with the
-- service role key (bypassing RLS) before calling Claude, and rejects the
-- request once the day's count exceeds its limit. Regular clients can only
-- read their own row — writes are edge-function-only by omission of any
-- insert/update policy.

create table if not exists public.ai_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  day date not null default current_date,
  count integer not null default 0,
  unique (user_id, day)
);

alter table public.ai_usage enable row level security;

create policy "Users view own ai usage" on public.ai_usage for select using (auth.uid() = user_id);

-- ============================
-- Public blog access (anon RLS fix)
-- ============================
-- Posts and highlights were previously selectable by anyone regardless of
-- status — drafts were only hidden by client-side filtering. Now that
-- unauthenticated visitors can hit the API directly via /u/:username, that
-- has to be enforced at the RLS layer: anon/public sees only published
-- posts, the owner still sees their own drafts too.

drop policy if exists "Posts are viewable by everyone" on public.posts;
create policy "Published posts are viewable by everyone" on public.posts for select using (status = 'published');
create policy "Users can view own posts" on public.posts for select using (auth.uid() = user_id);

drop policy if exists "Highlights are viewable via public posts" on public.highlights;
create policy "Highlights are viewable via published or own posts" on public.highlights for select using (
  post_id in (select id from public.posts where status = 'published' or user_id = auth.uid())
);

-- ============================
-- Email-only post subscribers
-- ============================
-- Lets a visitor with no app account subscribe by email to one blogger's new
-- posts — separate from `follows`, whose follower_id/following_id are both
-- non-nullable auth.users FKs and so can't represent an account-less
-- subscriber. RLS is enabled with no policies at all: every read/write goes
-- through the service-role key inside the subscribe / manage-subscription /
-- notify-subscribers edge functions, so there's no anon read or write
-- surface (and no email-enumeration risk) on this table.

create table if not exists public.post_subscribers (
  id uuid primary key default gen_random_uuid(),
  blogger_id uuid references auth.users(id) on delete cascade not null,
  email text not null,
  confirmed boolean not null default false,
  confirm_token uuid not null default gen_random_uuid(),
  unsubscribe_token uuid not null default gen_random_uuid(),
  created_at timestamptz default now(),
  unique (blogger_id, email)
);

alter table public.post_subscribers enable row level security;

-- ============================
-- Follow-notification preference
-- ============================
-- A logged-in user's own opt-in/out for "email me when someone I follow
-- publishes a post", edited from the Profile page. Separate from
-- post_subscribers (which is for email-only, account-less followers of one
-- specific blogger) — this is a single per-account toggle covering every
-- user they follow. Read/write already covered by the existing
-- "Users can update own profile" policy.

alter table public.profiles add column if not exists notify_on_follow_posts boolean not null default true;

-- ============================
-- Pinned posts (non-chronological "pages")
-- ============================
-- A pinned post is shown in a "Featured" section at the top of a blog,
-- outside the year-grouped timeline/tags views — for things like a trip
-- overview that don't represent a single dated trip. Still an ordinary
-- post otherwise (same editor, locations, tags); just excluded from
-- chronological grouping on the frontend.

alter table public.posts add column if not exists pinned boolean not null default false;
