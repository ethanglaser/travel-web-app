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

-- ============================
-- Shared blogs (multi-member blogs, co-authored posts)
-- ============================
-- A blog is now its own entity that one or more accounts belong to, instead
-- of being "whatever posts a user_id wrote". Posts/trips belong to a blog;
-- followers and email subscribers attach to the blog. Every existing user
-- gets a one-member "solo" blog holding their current posts, so nothing
-- changes visibly until a second member is invited.
--
-- SAFE-BY-DESIGN: this block is additive. Old user_id columns, old RLS
-- policies and the old `follows` / post_subscribers.blogger_id data are left
-- in place so the currently deployed frontend and edge functions keep
-- working until they're switched over. A BEFORE INSERT trigger fills in
-- blog_id for inserts that don't send it yet. Cleanup of the old columns
-- and policies is a separate, later step (see end of block).
--
-- Take a backup first (npm run backup). Runs in one transaction: any error
-- rolls the whole thing back.

begin;

-- ---------- Tables ----------

create table if not exists public.blogs (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{0,38}$'),
  name text not null,
  bio text,
  created_at timestamptz default now()
);

-- status: a member can invite someone ('pending'); the invitee flips it to
-- 'accepted'. All members are equal (no admin tier).
create table if not exists public.blog_members (
  blog_id uuid references public.blogs(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  status text not null default 'accepted' check (status in ('pending', 'accepted')),
  created_at timestamptz default now(),
  primary key (blog_id, user_id)
);
create index if not exists blog_members_user_idx on public.blog_members (user_id);

-- Who is credited on a post. Filled automatically by trigger (below) with
-- the creator and anyone who saves an edit.
create table if not exists public.post_authors (
  post_id uuid references public.posts(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  created_at timestamptz default now(),
  primary key (post_id, user_id)
);

-- Profiles follow blogs (replaces `follows`, which pointed at users).
create table if not exists public.blog_follows (
  follower_id uuid references auth.users(id) on delete cascade not null,
  blog_id uuid references public.blogs(id) on delete cascade not null,
  created_at timestamptz default now(),
  primary key (follower_id, blog_id)
);

alter table public.posts add column if not exists blog_id uuid references public.blogs(id) on delete cascade;
-- Visited trips belong to a blog; planned trips (from the Plan page) stay
-- personal to their creator for now, so blog_id is nullable here.
alter table public.trips add column if not exists blog_id uuid references public.blogs(id) on delete cascade;
alter table public.post_subscribers add column if not exists blog_id uuid references public.blogs(id) on delete cascade;
alter table public.post_subscribers alter column blogger_id drop not null;

-- ---------- Helper functions ----------

-- security definer so policies on blog_members can call it without
-- recursing into blog_members' own RLS.
create or replace function public.is_blog_member(b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.blog_members
    where blog_id = b and user_id = auth.uid() and status = 'accepted'
  );
$$;

-- The only way to create a blog: makes the caller its first member.
create or replace function public.create_blog(p_slug text, p_name text)
returns public.blogs language plpgsql security definer set search_path = public as $$
declare
  b public.blogs;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  insert into public.blogs (slug, name) values (p_slug, p_name) returning * into b;
  insert into public.blog_members (blog_id, user_id, status) values (b.id, auth.uid(), 'accepted');
  return b;
end;
$$;

-- ---------- Backfill: one solo blog per existing user ----------

do $$
declare
  r record;
  base text;
  candidate text;
  new_blog uuid;
begin
  for r in
    select p.id, p.username, p.bio
    from public.profiles p
    where not exists (select 1 from public.blog_members m where m.user_id = p.id)
  loop
    base := left(trim(both '-' from lower(regexp_replace(coalesce(r.username, ''), '[^a-zA-Z0-9]+', '-', 'g'))), 39);
    candidate := base;
    if candidate = '' or exists (select 1 from public.blogs where slug = candidate) then
      candidate := 'blog-' || substr(replace(r.id::text, '-', ''), 1, 8);
    end if;
    insert into public.blogs (slug, name, bio)
    values (candidate, coalesce(r.username, 'My Travel Blog'), r.bio)
    returning id into new_blog;
    insert into public.blog_members (blog_id, user_id, status) values (new_blog, r.id, 'accepted');
  end loop;
end;
$$;

-- Point existing content at each author's solo blog.
update public.posts p
set blog_id = (select m.blog_id from public.blog_members m where m.user_id = p.user_id order by m.created_at limit 1)
where p.blog_id is null;

update public.trips t
set blog_id = (select m.blog_id from public.blog_members m where m.user_id = t.user_id order by m.created_at limit 1)
where t.blog_id is null and t.status = 'visited';

update public.post_subscribers s
set blog_id = (select m.blog_id from public.blog_members m where m.user_id = s.blogger_id order by m.created_at limit 1)
where s.blog_id is null and s.blogger_id is not null;

insert into public.blog_follows (follower_id, blog_id, created_at)
select f.follower_id,
       (select m.blog_id from public.blog_members m where m.user_id = f.following_id order by m.created_at limit 1),
       f.created_at
from public.follows f
where exists (select 1 from public.blog_members m where m.user_id = f.following_id)
on conflict do nothing;

insert into public.post_authors (post_id, user_id)
select id, user_id from public.posts
on conflict do nothing;

create unique index if not exists post_subscribers_blog_email_unique
  on public.post_subscribers (blog_id, email) where blog_id is not null;

-- Every post must belong to a blog (the trigger below fills it in for
-- inserts from the not-yet-updated frontend).
create or replace function public.default_blog_id()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.blog_id is null then
    select m.blog_id into new.blog_id
    from public.blog_members m
    where m.user_id = new.user_id and m.status = 'accepted'
    order by m.created_at limit 1;
  end if;
  return new;
end;
$$;

drop trigger if exists posts_default_blog on public.posts;
create trigger posts_default_blog before insert on public.posts
  for each row execute procedure public.default_blog_id();

-- Planned trips intentionally stay without a blog.
create or replace function public.default_trip_blog_id()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.blog_id is null and new.status = 'visited' then
    select m.blog_id into new.blog_id
    from public.blog_members m
    where m.user_id = new.user_id and m.status = 'accepted'
    order by m.created_at limit 1;
  end if;
  return new;
end;
$$;

drop trigger if exists trips_default_blog on public.trips;
create trigger trips_default_blog before insert on public.trips
  for each row execute procedure public.default_trip_blog_id();

alter table public.posts alter column blog_id set not null;
create index if not exists posts_blog_idx on public.posts (blog_id);
create index if not exists trips_blog_idx on public.trips (blog_id);

-- ---------- Automatic byline ----------
-- Whoever creates a post, and whoever saves an edit to it, is credited.
-- Credit is only ever added, never removed automatically.

create or replace function public.credit_post_author()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.post_authors (post_id, user_id) values (new.id, new.user_id)
  on conflict do nothing;
  if auth.uid() is not null and public.is_blog_member(new.blog_id) then
    insert into public.post_authors (post_id, user_id) values (new.id, auth.uid())
    on conflict do nothing;
  end if;
  return new;
end;
$$;

drop trigger if exists posts_credit_author on public.posts;
create trigger posts_credit_author after insert or update on public.posts
  for each row execute procedure public.credit_post_author();

-- New signups get a solo blog too, so they can post right away.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  new_blog uuid;
begin
  insert into public.profiles (id) values (new.id) on conflict (id) do nothing;
  insert into public.blogs (slug, name)
  values ('blog-' || substr(replace(new.id::text, '-', ''), 1, 8), 'My Travel Blog')
  returning id into new_blog;
  insert into public.blog_members (blog_id, user_id, status) values (new_blog, new.id, 'accepted');
  return new;
end;
$$;

-- ---------- Row Level Security ----------

alter table public.blogs enable row level security;
alter table public.blog_members enable row level security;
alter table public.post_authors enable row level security;
alter table public.blog_follows enable row level security;

-- Blogs: public to read, members edit. Creation goes through create_blog().
drop policy if exists "Blogs are viewable by everyone" on public.blogs;
create policy "Blogs are viewable by everyone" on public.blogs for select using (true);
drop policy if exists "Members update their blog" on public.blogs;
create policy "Members update their blog" on public.blogs for update
  using (public.is_blog_member(id)) with check (public.is_blog_member(id));

-- Membership: accepted members are public (for bylines); pending rows are
-- visible only to the invitee and the blog's members.
drop policy if exists "Members are viewable" on public.blog_members;
create policy "Members are viewable" on public.blog_members for select
  using (status = 'accepted' or user_id = auth.uid() or public.is_blog_member(blog_id));
drop policy if exists "Members invite others" on public.blog_members;
create policy "Members invite others" on public.blog_members for insert
  with check (status = 'pending' and user_id <> auth.uid() and public.is_blog_member(blog_id));
drop policy if exists "Invitee accepts" on public.blog_members;
create policy "Invitee accepts" on public.blog_members for update
  using (user_id = auth.uid()) with check (user_id = auth.uid() and status = 'accepted');
drop policy if exists "Leave or remove" on public.blog_members;
create policy "Leave or remove" on public.blog_members for delete
  using (user_id = auth.uid() or public.is_blog_member(blog_id));

-- Post authors: read-only to clients (rows are written by the trigger).
drop policy if exists "Post authors viewable with their post" on public.post_authors;
create policy "Post authors viewable with their post" on public.post_authors for select
  using (exists (
    select 1 from public.posts p
    where p.id = post_authors.post_id and (p.status = 'published' or public.is_blog_member(p.blog_id))
  ));

drop policy if exists "Blog follows are viewable by everyone" on public.blog_follows;
create policy "Blog follows are viewable by everyone" on public.blog_follows for select using (true);
drop policy if exists "Users manage own blog follows" on public.blog_follows;
create policy "Users manage own blog follows" on public.blog_follows for all
  using (auth.uid() = follower_id) with check (auth.uid() = follower_id);

-- Content: members of the blog get full access, alongside the old
-- owner-only policies (policies are OR'd together).
drop policy if exists "Blog members manage posts" on public.posts;
create policy "Blog members manage posts" on public.posts for all
  using (public.is_blog_member(blog_id))
  with check (public.is_blog_member(blog_id));

drop policy if exists "Blog members manage trips" on public.trips;
create policy "Blog members manage trips" on public.trips for all
  using (blog_id is not null and public.is_blog_member(blog_id))
  with check (blog_id is not null and public.is_blog_member(blog_id));

drop policy if exists "Blog members manage locations" on public.locations;
create policy "Blog members manage locations" on public.locations for all
  using (exists (select 1 from public.trips t where t.id = locations.trip_id and t.blog_id is not null and public.is_blog_member(t.blog_id)))
  with check (exists (select 1 from public.trips t where t.id = locations.trip_id and t.blog_id is not null and public.is_blog_member(t.blog_id)));

drop policy if exists "Blog members manage post highlights" on public.highlights;
create policy "Blog members manage post highlights" on public.highlights for all
  using (post_id is not null and exists (select 1 from public.posts p where p.id = highlights.post_id and public.is_blog_member(p.blog_id)))
  with check (post_id is not null and exists (select 1 from public.posts p where p.id = highlights.post_id and public.is_blog_member(p.blog_id)));

drop policy if exists "Blog members manage post tags" on public.post_tags;
create policy "Blog members manage post tags" on public.post_tags for all
  using (exists (select 1 from public.posts p where p.id = post_tags.post_id and public.is_blog_member(p.blog_id)))
  with check (exists (select 1 from public.posts p where p.id = post_tags.post_id and public.is_blog_member(p.blog_id)));

commit;

-- ---------- Verify (run after; counts should line up) ----------
-- select (select count(*) from auth.users) users, (select count(*) from public.blogs) blogs,
--        (select count(*) from public.blog_members) members;
-- select count(*) as posts_without_blog from public.posts where blog_id is null;      -- 0
-- select (select count(*) from public.follows) old_follows, (select count(*) from public.blog_follows) blog_follows;
-- select (select count(*) from public.posts) posts, (select count(*) from public.post_authors) author_rows;

-- ---------- Later cleanup (NOT part of this run) ----------
-- Once the new frontend + edge functions are live and verified, drop the old
-- owner-only policies ("Users manage own posts", "Users can view own posts"),
-- the `follows` table, and post_subscribers.blogger_id.

-- ============================
-- Blog invite links
-- ============================
-- A member generates a single-use link (valid 14 days) and sends it to
-- whoever they want to add — it works whether or not that person already has
-- an account (opening it prompts a sign-in, which creates the account).
-- Opening the link shows the blog name; accepting it makes the signed-in
-- user an accepted member. No email service involved.

begin;

create table if not exists public.blog_invites (
  id uuid primary key default gen_random_uuid(),
  blog_id uuid references public.blogs(id) on delete cascade not null,
  token uuid not null unique default gen_random_uuid(),
  created_by uuid references auth.users(id) on delete cascade not null default auth.uid(),
  created_at timestamptz default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  used_by uuid references auth.users(id) on delete set null,
  used_at timestamptz
);

alter table public.blog_invites enable row level security;

drop policy if exists "Members view invites" on public.blog_invites;
create policy "Members view invites" on public.blog_invites for select
  using (public.is_blog_member(blog_id));
drop policy if exists "Members create invites" on public.blog_invites;
create policy "Members create invites" on public.blog_invites for insert
  with check (public.is_blog_member(blog_id) and created_by = auth.uid());
drop policy if exists "Members revoke invites" on public.blog_invites;
create policy "Members revoke invites" on public.blog_invites for delete
  using (public.is_blog_member(blog_id));

-- Lets a not-yet-signed-in visitor see which blog a link is for (and whether
-- it's still usable) without being able to list invites.
create or replace function public.get_blog_invite(p_token uuid)
returns table (blog_name text, blog_slug text, valid boolean)
language sql stable security definer set search_path = public as $$
  select b.name, b.slug, (i.used_at is null and i.expires_at > now())
  from public.blog_invites i
  join public.blogs b on b.id = i.blog_id
  where i.token = p_token;
$$;

create or replace function public.accept_blog_invite(p_token uuid)
returns public.blogs language plpgsql security definer set search_path = public as $$
declare
  inv public.blog_invites;
  b public.blogs;
begin
  if auth.uid() is null then
    raise exception 'Not signed in';
  end if;
  select * into inv from public.blog_invites
  where token = p_token and used_at is null and expires_at > now()
  for update;
  if not found then
    raise exception 'This invite link is invalid or has expired';
  end if;
  insert into public.blog_members (blog_id, user_id, status)
  values (inv.blog_id, auth.uid(), 'accepted')
  on conflict (blog_id, user_id) do update set status = 'accepted';
  update public.blog_invites set used_by = auth.uid(), used_at = now() where id = inv.id;
  select * into b from public.blogs where id = inv.blog_id;
  return b;
end;
$$;

commit;

-- ============================
-- Hide draft/planned places from the public API
-- ============================
-- Locations and trips were readable by anyone, so the places and titles
-- behind draft posts and planned trips could be fetched straight from the
-- API even though the blog UI hid them. Now the public (and non-members) can
-- only read places and trips that belong to a PUBLISHED post. Owners and blog
-- members keep full access through the existing "manage" policies, and plan
-- owners keep their planned trips.

begin;

drop policy if exists "Locations are viewable by everyone" on public.locations;
drop policy if exists "Locations of published posts are viewable" on public.locations;
create policy "Locations of published posts are viewable" on public.locations for select
  using (exists (select 1 from public.posts p where p.id = locations.post_id and p.status = 'published'));

drop policy if exists "Trips are viewable by everyone" on public.trips;
drop policy if exists "Trips of published posts are viewable" on public.trips;
create policy "Trips of published posts are viewable" on public.trips for select
  using (exists (select 1 from public.posts p where p.trip_id = trips.id and p.status = 'published'));

commit;

-- ============================
-- Blog home page (cover photo, intro, pinned tags)
-- ============================
-- The blog's landing page shows one cover photo, a short intro (the
-- existing blogs.bio column), up to 6 pinned tags (each with its own
-- background photo) and up to 6 pinned posts (posts.pinned, already
-- present). Pinned tags live in one jsonb array on the blog —
-- [{ "tag_id": "<uuid>", "image_url": "<url or null>" }, ...] in display
-- order — so saving them is a single atomic update covered by the existing
-- "Members update their blog" policy.

alter table public.blogs add column if not exists cover_url text;
alter table public.blogs add column if not exists pinned_tags jsonb not null default '[]'::jsonb;
alter table public.blogs drop constraint if exists blogs_pinned_tags_max6;
alter table public.blogs add constraint blogs_pinned_tags_max6
  check (jsonb_typeof(pinned_tags) = 'array' and jsonb_array_length(pinned_tags) <= 6);


-- Blog look & feel (colors, fonts, light/dark). Shape: {preset, accent?, font?, mode?}.
-- Existing "Members update their blog" policy already covers writing it.
alter table public.blogs add column if not exists theme jsonb;

-- Post comments: anyone can read comments on published posts; logged-in users
-- can comment; a commenter can delete their own, and blog members can delete
-- any comment on their blog's posts (moderation).
create table if not exists public.post_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid references public.posts(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null default auth.uid(),
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz default now()
);
create index if not exists post_comments_post_idx on public.post_comments (post_id, created_at);
alter table public.post_comments enable row level security;

drop policy if exists "Comments on published posts are public" on public.post_comments;
create policy "Comments on published posts are public" on public.post_comments for select
  using (exists (select 1 from public.posts p where p.id = post_id and (p.status = 'published' or public.is_blog_member(p.blog_id))));
drop policy if exists "Signed-in users comment on published posts" on public.post_comments;
create policy "Signed-in users comment on published posts" on public.post_comments for insert
  with check (auth.uid() = user_id and exists (select 1 from public.posts p where p.id = post_id and p.status = 'published'));
drop policy if exists "Delete own or moderate blog comments" on public.post_comments;
create policy "Delete own or moderate blog comments" on public.post_comments for delete
  using (auth.uid() = user_id or exists (select 1 from public.posts p where p.id = post_id and public.is_blog_member(p.blog_id)));

-- A blog served from its own domain. Store the bare domain (no www, no scheme),
-- e.g. 'globespinners.com'. Set by the platform owner after the DNS and Vercel
-- domain are configured. Then: update public.blogs set custom_domain =
-- 'globespinners.com' where slug = 'globespinners';
alter table public.blogs add column if not exists custom_domain text;
alter table public.blogs drop constraint if exists blogs_custom_domain_format;
alter table public.blogs add constraint blogs_custom_domain_format
  check (custom_domain is null or (custom_domain = lower(custom_domain) and custom_domain ~ '^[a-z0-9]([a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$' and custom_domain not like 'www.%'));
create unique index if not exists blogs_custom_domain_key on public.blogs (custom_domain) where custom_domain is not null;

-- ── Skip the "new post" email on publish ───────────────────────────────────
-- The Publish checkbox "Email subscribers" writes this. notify-subscribers
-- skips posts where it is true. Only matters on the draft → published change.
alter table public.posts add column if not exists skip_notification boolean not null default false;

-- ── Feedback / ideas inbox ─────────────────────────────────────────────────
-- Written only by the submit-feedback edge function (service role), which also
-- emails the platform owner. RLS on with no policies = private; read it in the
-- Supabase Table Editor.
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'other' check (kind in ('ux', 'feature', 'bug', 'other')),
  message text not null check (char_length(btrim(message)) between 1 and 5000),
  contact_email text,
  user_id uuid references auth.users(id) on delete set null,
  page_url text,
  user_agent text,
  ip text,
  created_at timestamptz default now()
);
create index if not exists feedback_ip_idx on public.feedback (ip, created_at);
alter table public.feedback enable row level security;

-- ── Who follows / subscribes (blog members only) ───────────────────────────
-- Returns each account follower (username, else email) and each confirmed
-- email subscriber. security definer because it reads auth.users and
-- post_subscribers; it checks membership itself.
create or replace function public.blog_audience(p_blog uuid)
returns table (kind text, label text, since timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_blog_member(p_blog) then
    raise exception 'not a member of this blog';
  end if;
  return query
    select 'follower'::text,
           coalesce('@' || p.username, u.email::text),
           f.created_at
    from public.blog_follows f
    join auth.users u on u.id = f.follower_id
    left join public.profiles p on p.id = f.follower_id
    where f.blog_id = p_blog
    union all
    select 'email'::text, s.email, s.created_at
    from public.post_subscribers s
    where s.blog_id = p_blog and s.confirmed
    order by 3 desc;
end;
$$;
revoke all on function public.blog_audience(uuid) from public, anon;
grant execute on function public.blog_audience(uuid) to authenticated;

-- ── First-run walkthrough ──────────────────────────────────────────────────
-- New accounts see a short tour once. Adding the column with default true marks
-- every EXISTING account as done; the default is then flipped so accounts
-- created from now on start at false and see the tour.
alter table public.profiles add column if not exists walkthrough_done boolean not null default true;
alter table public.profiles alter column walkthrough_done set default false;
