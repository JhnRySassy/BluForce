-- =====================================================================
-- BLUFORCE · initial schema
-- Money is stored as integer centavos. All timestamps are timestamptz.
-- The API uses the service role; Row Level Security protects direct
-- client access (auth, realtime, storage) from the mobile app and admin web.
-- =====================================================================
create extension if not exists "pgcrypto";
create extension if not exists "citext";

-- ---------- enums ----------
create type booking_status as enum (
  'REQUESTED','MATCHING','ACCEPTED','RESCHEDULE_REQUESTED','EN_ROUTE','ARRIVED','IN_PROGRESS',
  'EXTRA_WORK_PENDING','AWAITING_CONFIRMATION','COMPLETED','PAID','CANCELLED','EXPIRED','DISPUTED'
);
create type verification_status as enum ('draft','submitted','in_review','approved','action_needed','rejected','suspended');
create type document_type as enum ('government_id','selfie','nbi_clearance','certificate');
create type review_status as enum ('pending','approved','rejected');
create type admin_role as enum ('admin','ops','verifier','support','finance');
create type payment_status as enum ('pending','paid','failed','refunded','partially_refunded','cash_due','cash_collected');
create type payout_status as enum ('requested','approved','sent','failed','on_hold');
create type offer_status as enum ('pending','accepted','declined','expired','cancelled');
create type dispute_type as enum ('dispute','customer_report','pro_report','safety');
create type profile_status as enum ('active','deactivated','deletion_requested');

-- ---------- helpers ----------
create or replace function set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- ---------- people ----------
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  email citext,
  phone text,
  avatar_url text,
  is_customer boolean not null default true,
  is_pro boolean not null default false,
  active_mode text not null default 'customer' check (active_mode in ('customer','pro')),
  status profile_status not null default 'active',
  deletion_requested_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated before update on profiles for each row execute function set_updated_at();

-- Create a profile row for every new auth user.
create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email, phone, full_name)
  values (new.id, new.email, new.phone, coalesce(new.raw_user_meta_data->>'full_name', null))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

create table addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  label text not null,
  line1 text not null,
  city text not null,
  lat double precision not null,
  lng double precision not null,
  notes text,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);
create index addresses_user_idx on addresses(user_id);

create table admin_members (
  user_id uuid primary key references profiles(id) on delete cascade,
  role admin_role not null,
  invited_by uuid references profiles(id),
  created_at timestamptz not null default now()
);

-- ---------- catalog ----------
create table service_areas (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  city text not null,
  center_lat double precision not null,
  center_lng double precision not null,
  radius_km double precision not null default 8,
  is_active boolean not null default true
);

create table service_categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  sort int not null default 0
);

create table services (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references service_categories(id),
  slug text not null unique,
  name text not null,
  description text not null default '',
  inclusions text[] not null default '{}',
  base_price_cents int check (base_price_cents is null or base_price_cents >= 0),
  price_unit text not null default 'job' check (price_unit in ('job','unit','hour')),
  est_duration text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger services_updated before update on services for each row execute function set_updated_at();

create table platform_settings (
  key text primary key,
  value jsonb not null,
  updated_by uuid references profiles(id),
  updated_at timestamptz not null default now()
);

-- ---------- pros ----------
create table pro_profiles (
  user_id uuid primary key references profiles(id) on delete cascade,
  verification_status verification_status not null default 'draft',
  bio text,
  years_experience int,
  rating_avg numeric(3,2) not null default 0,
  rating_count int not null default 0,
  completed_jobs int not null default 0,
  offers_received int not null default 0,
  offers_accepted int not null default 0,
  is_online boolean not null default false,
  last_lat double precision,
  last_lng double precision,
  last_seen_at timestamptz,
  orientation_completed_at timestamptz,
  quiz_score int,
  quiz_passed_at timestamptz,
  submitted_at timestamptz,
  approved_at timestamptz,
  approved_by uuid references profiles(id),
  suspended_until timestamptz,
  suspension_reason text,
  warnings int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger pro_profiles_updated before update on pro_profiles for each row execute function set_updated_at();
create index pro_profiles_online_idx on pro_profiles(is_online) where verification_status = 'approved';

create table pro_documents (
  id uuid primary key default gen_random_uuid(),
  pro_id uuid not null references pro_profiles(user_id) on delete cascade,
  type document_type not null,
  storage_path text not null,
  status review_status not null default 'pending',
  expires_at date,
  reviewer_note text,
  reviewed_by uuid references profiles(id),
  created_at timestamptz not null default now()
);
create index pro_documents_pro_idx on pro_documents(pro_id);

create table pro_services (
  pro_id uuid not null references pro_profiles(user_id) on delete cascade,
  service_id uuid not null references services(id) on delete cascade,
  price_cents int not null check (price_cents > 0),
  primary key (pro_id, service_id)
);
create table pro_service_areas (
  pro_id uuid not null references pro_profiles(user_id) on delete cascade,
  area_id uuid not null references service_areas(id) on delete cascade,
  primary key (pro_id, area_id)
);
create table pro_availability (
  id uuid primary key default gen_random_uuid(),
  pro_id uuid not null references pro_profiles(user_id) on delete cascade,
  weekday smallint not null check (weekday between 0 and 6),
  start_time time not null,
  end_time time not null check (end_time > start_time)
);
-- Payout details are only reachable through the API (no RLS policies = no client access).
create table payout_accounts (
  pro_id uuid primary key references pro_profiles(user_id) on delete cascade,
  type text not null check (type in ('gcash','bank')),
  account_name text not null,
  bank_name text,
  account_number text not null,
  account_last4 text not null,
  updated_at timestamptz not null default now()
);

-- ---------- promos & credits ----------
create table promos (
  id uuid primary key default gen_random_uuid(),
  code citext not null unique,
  description text not null default '',
  kind text not null check (kind in ('fixed','percent')),
  value int not null check (value > 0),
  max_discount_cents int,
  min_spend_cents int,
  max_redemptions int,
  per_user_limit int not null default 1,
  new_customers_only boolean not null default false,
  service_id uuid references services(id),
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  is_active boolean not null default true,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);
create table wallet_credits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  amount_cents int not null check (amount_cents > 0),
  consumed_cents int not null default 0,
  reason text not null,
  created_by uuid references profiles(id),
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  check (consumed_cents <= amount_cents)
);
create index wallet_credits_user_idx on wallet_credits(user_id);
create table referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references profiles(id) on delete cascade,
  referee_id uuid unique references profiles(id) on delete cascade,
  code text not null,
  rewarded_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------- bookings ----------
create sequence booking_code_seq start 20000;
create table bookings (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('BF-' || nextval('booking_code_seq')::text),
  customer_id uuid not null references profiles(id),
  pro_id uuid references profiles(id),
  requested_pro_id uuid references profiles(id),
  service_id uuid not null references services(id),
  quantity int not null default 1 check (quantity between 1 and 20),
  address jsonb not null,
  lat double precision not null,
  lng double precision not null,
  description text not null,
  photo_paths text[] not null default '{}',
  scheduled_at timestamptz,
  status booking_status not null default 'REQUESTED',
  unit_price_cents int not null,
  job_price_cents int not null,
  service_fee_cents int not null,
  discount_cents int not null default 0,
  credits_applied_cents int not null default 0,
  total_cents int not null,
  platform_fee_cents int not null,
  pro_earnings_cents int not null,
  promo_id uuid references promos(id),
  payment_method text not null check (payment_method in ('gcash','card','paymaya','cash')),
  start_code text not null default lpad((floor(random() * 10000))::int::text, 4, '0'),
  offers_sent int not null default 0,
  cancelled_reason text,
  cancelled_by uuid references profiles(id),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger bookings_updated before update on bookings for each row execute function set_updated_at();
create index bookings_customer_idx on bookings(customer_id, created_at desc);
create index bookings_pro_idx on bookings(pro_id, created_at desc);
create index bookings_status_idx on bookings(status);

create table booking_events (
  id bigserial primary key,
  booking_id uuid not null references bookings(id) on delete cascade,
  from_status booking_status,
  to_status booking_status not null,
  actor_id uuid references profiles(id),
  actor_role text not null,
  note text,
  created_at timestamptz not null default now()
);
create index booking_events_booking_idx on booking_events(booking_id, created_at);

create table booking_offers (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings(id) on delete cascade,
  pro_id uuid not null references profiles(id),
  status offer_status not null default 'pending',
  distance_km double precision,
  expires_at timestamptz not null,
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  unique (booking_id, pro_id)
);
create index booking_offers_pending_idx on booking_offers(expires_at) where status = 'pending';
create index booking_offers_pro_idx on booking_offers(pro_id, status);

create table extra_work_requests (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings(id) on delete cascade,
  description text not null,
  amount_cents int not null check (amount_cents > 0),
  status text not null default 'pending' check (status in ('pending','approved','declined')),
  decided_at timestamptz,
  created_at timestamptz not null default now()
);
create table reschedule_requests (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings(id) on delete cascade,
  requested_by uuid not null references profiles(id),
  proposed_at timestamptz not null,
  previous_at timestamptz,
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  created_at timestamptz not null default now()
);
create table messages (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings(id) on delete cascade,
  sender_id uuid not null references profiles(id),
  body text not null check (length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index messages_booking_idx on messages(booking_id, created_at);

-- ---------- money ----------
create table payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings(id) on delete cascade,
  provider text not null,
  provider_ref text,
  provider_payment_id text,
  method text not null,
  purpose text not null default 'booking' check (purpose in ('booking','extra_work','tip','cancellation_fee')),
  amount_cents int not null,
  refunded_cents int not null default 0,
  status payment_status not null default 'pending',
  checkout_url text,
  failure_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger payments_updated before update on payments for each row execute function set_updated_at();
create unique index payments_provider_ref_idx on payments(provider, provider_ref) where provider_ref is not null;

create table refunds (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references payments(id),
  amount_cents int not null check (amount_cents > 0),
  reason text not null,
  status text not null default 'pending' check (status in ('pending','succeeded','failed')),
  provider_ref text,
  created_by uuid references profiles(id),
  created_at timestamptz not null default now()
);

-- Pro earnings ledger: balance = sum(amount_cents). Never update rows; add adjustments.
create table earnings_ledger (
  id bigserial primary key,
  pro_id uuid not null references profiles(id),
  booking_id uuid references bookings(id),
  payout_id uuid,
  kind text not null check (kind in ('job','extra_work','tip','adjustment','payout','payout_reversal')),
  amount_cents int not null,
  available_at timestamptz not null default now(),
  note text,
  created_at timestamptz not null default now()
);
create index earnings_ledger_pro_idx on earnings_ledger(pro_id, created_at desc);

create table payouts (
  id uuid primary key default gen_random_uuid(),
  pro_id uuid not null references profiles(id),
  amount_cents int not null check (amount_cents > 0),
  status payout_status not null default 'requested',
  method text not null,
  account_snapshot jsonb not null,
  provider_ref text,
  approved_by uuid references profiles(id),
  hold_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger payouts_updated before update on payouts for each row execute function set_updated_at();
alter table earnings_ledger add constraint earnings_ledger_payout_fk foreign key (payout_id) references payouts(id);

create table promo_redemptions (
  id uuid primary key default gen_random_uuid(),
  promo_id uuid not null references promos(id),
  user_id uuid not null references profiles(id),
  booking_id uuid not null references bookings(id) on delete cascade,
  discount_cents int not null,
  created_at timestamptz not null default now()
);

-- ---------- trust & safety ----------
create table disputes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default ('DS-' || lpad((floor(random()*100000))::int::text, 5, '0')),
  booking_id uuid not null references bookings(id),
  type dispute_type not null,
  opened_by uuid not null references profiles(id),
  reason text not null,
  details text not null,
  status text not null default 'open' check (status in ('open','resolved')),
  resolution text,
  resolution_note text,
  refund_cents int,
  resolved_by uuid references profiles(id),
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);
create index disputes_open_idx on disputes(status, created_at desc);

create table reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings(id) on delete cascade,
  author_id uuid not null references profiles(id),
  subject_id uuid not null references profiles(id),
  direction text not null check (direction in ('customer_to_pro','pro_to_customer')),
  rating smallint not null check (rating between 1 and 5),
  comment text,
  tip_cents int not null default 0,
  reply text,
  status text not null default 'published' check (status in ('published','flagged','hidden')),
  flag_reason text,
  created_at timestamptz not null default now(),
  unique (booking_id, direction)
);
create index reviews_subject_idx on reviews(subject_id, created_at desc);

-- ---------- notifications & audit ----------
create table notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  kind text not null,
  title text not null,
  body text not null,
  data jsonb not null default '{}',
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on notifications(user_id, created_at desc);
create table push_tokens (
  token text primary key,
  user_id uuid not null references profiles(id) on delete cascade,
  platform text not null,
  created_at timestamptz not null default now()
);
create table audit_logs (
  id bigserial primary key,
  actor_id uuid references profiles(id),
  action text not null,
  entity text not null,
  entity_id text,
  meta jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index audit_logs_created_idx on audit_logs(created_at desc);

-- ---------- functions used by the API ----------
-- Pros near a point who offer a service, ranked for matching.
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
  where pp.verification_status = 'approved'
    and pp.is_online
    and (pp.suspended_until is null or pp.suspended_until < now())
    and pp.last_lat is not null
    and d.km <= p_radius_km
    and not (pp.user_id = any(coalesce(p_exclude, '{}')))
    and not exists (select 1 from bookings b where b.pro_id = pp.user_id and b.status in ('EN_ROUTE','ARRIVED','IN_PROGRESS','EXTRA_WORK_PENDING'))
  order by d.km asc, pp.rating_avg desc
  limit p_limit;
$$;

create or replace function pro_balance(p_pro_id uuid)
returns table (available_cents bigint, pending_cents bigint)
language sql stable as $$
  select coalesce(sum(amount_cents) filter (where available_at <= now()), 0),
         coalesce(sum(amount_cents) filter (where available_at > now()), 0)
  from earnings_ledger where pro_id = p_pro_id;
$$;

-- Atomic status change with optimistic check. Returns the updated row or nothing when the status moved meanwhile.
create or replace function transition_booking(p_booking_id uuid, p_from booking_status, p_to booking_status, p_actor uuid, p_actor_role text, p_note text, p_patch jsonb default '{}')
returns setof bookings language plpgsql as $$
declare r bookings;
begin
  update bookings set
    status = p_to,
    pro_id = coalesce((p_patch->>'pro_id')::uuid, case when p_patch ? 'clear_pro' then null else pro_id end),
    scheduled_at = coalesce((p_patch->>'scheduled_at')::timestamptz, scheduled_at),
    cancelled_reason = coalesce(p_patch->>'cancelled_reason', cancelled_reason),
    cancelled_by = coalesce((p_patch->>'cancelled_by')::uuid, cancelled_by),
    completed_at = case when p_to = 'COMPLETED' then now() else completed_at end
  where id = p_booking_id and status = p_from
  returning * into r;
  if not found then return; end if;
  insert into booking_events (booking_id, from_status, to_status, actor_id, actor_role, note)
  values (p_booking_id, p_from, p_to, p_actor, p_actor_role, p_note);
  return next r;
end $$;

-- Sign a user out of every device (used by admin W5 and account security I14b).
create or replace function revoke_user_sessions(p_user_id uuid) returns void language plpgsql security definer set search_path = auth, public as $$
begin
  delete from auth.sessions where user_id = p_user_id;
end $$;
revoke all on function revoke_user_sessions(uuid) from public, anon, authenticated;

-- =====================================================================
-- Row Level Security
-- =====================================================================
alter table profiles enable row level security;
alter table addresses enable row level security;
alter table admin_members enable row level security;
alter table service_areas enable row level security;
alter table service_categories enable row level security;
alter table services enable row level security;
alter table platform_settings enable row level security;
alter table pro_profiles enable row level security;
alter table pro_documents enable row level security;
alter table pro_services enable row level security;
alter table pro_service_areas enable row level security;
alter table pro_availability enable row level security;
alter table payout_accounts enable row level security;
alter table promos enable row level security;
alter table wallet_credits enable row level security;
alter table referrals enable row level security;
alter table bookings enable row level security;
alter table booking_events enable row level security;
alter table booking_offers enable row level security;
alter table extra_work_requests enable row level security;
alter table reschedule_requests enable row level security;
alter table messages enable row level security;
alter table payments enable row level security;
alter table refunds enable row level security;
alter table earnings_ledger enable row level security;
alter table payouts enable row level security;
alter table promo_redemptions enable row level security;
alter table disputes enable row level security;
alter table reviews enable row level security;
alter table notifications enable row level security;
alter table push_tokens enable row level security;
alter table audit_logs enable row level security;

create or replace function is_booking_party(p_booking_id uuid) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from bookings b where b.id = p_booking_id and (b.customer_id = auth.uid() or b.pro_id = auth.uid()));
$$;

create policy "own profile read" on profiles for select using (id = auth.uid());
create policy "own addresses" on addresses for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "catalog read" on service_categories for select using (true);
create policy "services read" on services for select using (is_active);
create policy "areas read" on service_areas for select using (is_active);
create policy "own pro profile read" on pro_profiles for select using (user_id = auth.uid());
create policy "party reads booking" on bookings for select using (customer_id = auth.uid() or pro_id = auth.uid());
create policy "party reads events" on booking_events for select using (is_booking_party(booking_id));
create policy "pro reads own offers" on booking_offers for select using (pro_id = auth.uid());
create policy "party reads messages" on messages for select using (is_booking_party(booking_id));
create policy "party reads extra work" on extra_work_requests for select using (is_booking_party(booking_id));
create policy "own notifications" on notifications for select using (user_id = auth.uid());
create policy "published reviews" on reviews for select using (status = 'published' and direction = 'customer_to_pro');
-- Every write goes through the API (service role), which enforces business rules.

-- Realtime for live status, chat and job requests.
alter publication supabase_realtime add table bookings, messages, booking_offers, notifications;

-- =====================================================================
-- Storage: private buckets; the API hands out signed URLs.
-- =====================================================================
insert into storage.buckets (id, name, public) values
  ('pro-documents', 'pro-documents', false),
  ('job-photos', 'job-photos', false),
  ('avatars', 'avatars', true)
on conflict (id) do nothing;

create policy "users upload own avatar" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "users upload own job photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'job-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "pros upload own documents" on storage.objects for insert to authenticated
  with check (bucket_id = 'pro-documents' and (storage.foldername(name))[1] = auth.uid()::text);
