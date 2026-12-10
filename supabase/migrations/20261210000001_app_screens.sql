-- =====================================================================
-- BLUFORCE · data for every Customer and Pro screen in the design file
-- (favorites, safety contacts, trusted devices, saved payment methods,
--  preferences, referrals, coverage waitlist, support chat, pro home base,
--  breaks and vacation mode, job photos, review tags, offer decline reasons).
-- =====================================================================

alter type document_type add value if not exists 'work_photo';

-- ---------- people ----------
alter table profiles
  add column if not exists referral_code text unique,
  add column if not exists preferences jsonb not null default '{}';

create table if not exists favorite_pros (
  customer_id uuid not null references profiles(id) on delete cascade,
  pro_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (customer_id, pro_id)
);

-- H7 / P7m · Safety center emergency contacts.
create table if not exists emergency_contacts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  name text not null,
  relation text not null default '',
  phone text not null,
  created_at timestamptz not null default now()
);
create index if not exists emergency_contacts_user_idx on emergency_contacts(user_id);

-- I14b · Trusted devices. session_id is the Supabase auth session (JWT `session_id` claim).
create table if not exists user_devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  session_id uuid,
  name text not null,
  platform text not null,
  location text,
  last_active_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (user_id, session_id)
);
create index if not exists user_devices_user_idx on user_devices(user_id, last_active_at desc);

-- I4 / I10 · Saved payment methods. Only display details and the gateway token are stored, never a full card number.
create table if not exists payment_methods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  type text not null check (type in ('gcash','card','paymaya')),
  label text not null,
  brand text,
  last4 text not null,
  exp_month smallint,
  exp_year smallint,
  provider_ref text,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists payment_methods_user_idx on payment_methods(user_id);

-- A6b · "Tell me when you arrive".
create table if not exists coverage_waitlist (
  id uuid primary key default gen_random_uuid(),
  email citext not null,
  lat double precision,
  lng double precision,
  created_at timestamptz not null default now()
);

-- I6 / P7j · "Talk to us" support chat.
create table if not exists support_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  from_support boolean not null default false,
  author_id uuid references profiles(id),
  body text not null check (length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists support_messages_user_idx on support_messages(user_id, created_at);

-- ---------- pros ----------
alter table pro_profiles
  add column if not exists home_lat double precision,
  add column if not exists home_lng double precision,
  add column if not exists home_label text,
  add column if not exists travel_radius_km int not null default 5 check (travel_radius_km between 1 and 50),
  add column if not exists vacation_mode boolean not null default false,
  add column if not exists break_start time,
  add column if not exists break_end time;

-- ---------- catalog & bookings ----------
alter table services add column if not exists variants text[] not null default '{}';
-- The customer app groups services into the design's tiles (Aircon, Electrical, Plumbing, Appliance, Auto, Cleaning, Carpentry);
-- admin categories (Home Services, Appliance Repair, Motorcycle Services) stay as they are.
alter table services add column if not exists display_group text not null default 'carpentry'
  check (display_group in ('aircon','electrical','plumbing','appliance','auto','cleaning','carpentry'));
update services set display_group = case
  when slug like 'aircon%' then 'aircon'
  when slug in ('electrical') then 'electrical'
  when slug in ('plumbing') then 'plumbing'
  when slug in ('deep-cleaning') then 'cleaning'
  when slug in ('painting','carpentry','furniture-assembly','handyman') then 'carpentry'
  when category_id = (select id from service_categories where slug = 'appliance-repair') then 'appliance'
  when category_id = (select id from service_categories where slug = 'motorcycle-services') then 'auto'
  else display_group end;
alter table bookings
  add column if not exists variant text,
  add column if not exists before_photo_paths text[] not null default '{}',
  add column if not exists after_photo_paths text[] not null default '{}',
  add column if not exists checklist text[] not null default '{}';
alter table booking_offers add column if not exists decline_reason text;
alter table reviews add column if not exists tags text[] not null default '{}';
alter table extra_work_requests
  add column if not exists photo_path text,
  add column if not exists note text;
alter table disputes add column if not exists photo_paths text[] not null default '{}';

update services set variants = array['Window type','Split type','Floor-mounted'] where slug in ('aircon-cleaning','aircon-repair') and variants = '{}';

-- ---------- functions ----------
-- Matching skips pros on vacation and pros whose home-base travel radius doesn't reach the job.
create or replace function find_candidate_pros(p_service_id uuid, p_lat double precision, p_lng double precision, p_radius_km double precision, p_exclude uuid[], p_limit int)
returns table (pro_id uuid, distance_km double precision, rating_avg numeric, price_cents int)
language sql stable as $$
  select pp.user_id, d.km, pp.rating_avg, ps.price_cents
  from pro_profiles pp
  join pro_services ps on ps.pro_id = pp.user_id and ps.service_id = p_service_id
  cross join lateral (
    select 6371 * 2 * asin(sqrt(power(sin(radians(pp.last_lat - p_lat) / 2), 2)
      + cos(radians(p_lat)) * cos(radians(pp.last_lat)) * power(sin(radians(pp.last_lng - p_lng) / 2), 2))) as km
  ) d
  left join lateral (
    select 6371 * 2 * asin(sqrt(power(sin(radians(pp.home_lat - p_lat) / 2), 2)
      + cos(radians(p_lat)) * cos(radians(pp.home_lat)) * power(sin(radians(pp.home_lng - p_lng) / 2), 2))) as km
  ) h on pp.home_lat is not null
  where pp.verification_status = 'approved'
    and pp.is_online
    and not pp.vacation_mode
    and (pp.suspended_until is null or pp.suspended_until < now())
    and pp.last_lat is not null
    and d.km <= p_radius_km
    and (h.km is null or h.km <= pp.travel_radius_km)
    and not (pp.user_id = any(coalesce(p_exclude, '{}')))
    and not exists (select 1 from bookings b where b.pro_id = pp.user_id and b.status in ('EN_ROUTE','ARRIVED','IN_PROGRESS','EXTRA_WORK_PENDING'))
  order by d.km asc, pp.rating_avg desc
  limit p_limit;
$$;

-- F · Pro profile "on time": share of jobs where the pro arrived within an hour of the booked time.
create or replace function pro_on_time_rate(p_pro_id uuid) returns int language sql stable as $$
  select case when count(*) = 0 then null else round(100.0 * count(*) filter (where e.created_at <= coalesce(b.scheduled_at, b.created_at) + interval '60 minutes') / count(*))::int end
  from bookings b
  join booking_events e on e.booking_id = b.id and e.to_status = 'ARRIVED'
  where b.pro_id = p_pro_id;
$$;

-- D · Service details rating and booking count.
create or replace function service_stats(p_service_id uuid) returns table (rating_avg numeric, rating_count bigint, bookings bigint) language sql stable as $$
  select coalesce(round(avg(r.rating)::numeric, 1), 0), count(r.id), (select count(*) from bookings b2 where b2.service_id = p_service_id and b2.status in ('COMPLETED','PAID'))
  from reviews r join bookings b on b.id = r.booking_id
  where b.service_id = p_service_id and r.direction = 'customer_to_pro' and r.status = 'published';
$$;

-- I14b · Sign one device out (deletes a single auth session).
create or replace function revoke_user_session(p_user_id uuid, p_session_id uuid) returns void language plpgsql security definer set search_path = auth, public as $$
begin
  delete from auth.sessions where user_id = p_user_id and id = p_session_id;
end $$;
revoke all on function revoke_user_session(uuid, uuid) from public, anon, authenticated;

-- ---------- row level security ----------
alter table favorite_pros enable row level security;
alter table emergency_contacts enable row level security;
alter table user_devices enable row level security;
alter table payment_methods enable row level security;
alter table coverage_waitlist enable row level security;
alter table support_messages enable row level security;

create policy "own favorites read" on favorite_pros for select using (customer_id = auth.uid());
create policy "own contacts read" on emergency_contacts for select using (user_id = auth.uid());
create policy "own devices read" on user_devices for select using (user_id = auth.uid());
create policy "own payment methods read" on payment_methods for select using (user_id = auth.uid());
create policy "own support chat read" on support_messages for select using (user_id = auth.uid());

alter publication supabase_realtime add table support_messages;
