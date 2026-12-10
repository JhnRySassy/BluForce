-- Cash jobs no longer touch the pro's wallet.
--
-- Before: a cash job wrote +earnings and −cash collected to earnings_ledger, so the wallet showed a big negative.
-- Now:
--   * earnings_ledger.cash = true marks earnings the pro already holds in cash. They still count in the
--     earnings charts and history, but pro_balance() (the cash-out wallet) ignores them.
--   * pro_due_ledger tracks what the pro owes BLUFORCE from cash jobs (platform fee + service fee).
--     due = sum(amount_cents); positive means the pro owes BLUFORCE.
--   * The due is paid by automatic deduction from online earnings, or by the pro with GCash / bank (due_payments).
--   * Past dueLimitCents or dueMaxDays the pro stops getting cash jobs until the due is paid.

alter table earnings_ledger add column if not exists cash boolean not null default false;

create or replace function pro_balance(p_pro_id uuid)
returns table (available_cents bigint, pending_cents bigint)
language sql stable as $$
  select coalesce(sum(amount_cents) filter (where available_at <= now()), 0),
         coalesce(sum(amount_cents) filter (where available_at > now()), 0)
  from earnings_ledger where pro_id = p_pro_id and not cash;
$$;

create table due_payments (
  id uuid primary key default gen_random_uuid(),
  pro_id uuid not null references profiles(id),
  amount_cents int not null check (amount_cents > 0),
  method text not null,
  provider text not null,
  provider_ref text,
  provider_payment_id text,
  checkout_url text,
  status text not null default 'pending' check (status in ('pending','paid','failed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger due_payments_updated before update on due_payments for each row execute function set_updated_at();
create index due_payments_pro_idx on due_payments(pro_id, created_at desc);
create unique index due_payments_provider_ref_idx on due_payments(provider, provider_ref) where provider_ref is not null;

-- Never update rows; add entries.
create table pro_due_ledger (
  id bigserial primary key,
  pro_id uuid not null references profiles(id),
  booking_id uuid references bookings(id),
  due_payment_id uuid references due_payments(id),
  kind text not null check (kind in ('cash_job','offset','payment','adjustment')),
  amount_cents int not null,
  note text,
  created_at timestamptz not null default now()
);
create index pro_due_ledger_pro_idx on pro_due_ledger(pro_id, created_at);
create unique index pro_due_ledger_cash_job_idx on pro_due_ledger(booking_id) where kind = 'cash_job';

alter table due_payments enable row level security;
alter table pro_due_ledger enable row level security;
create policy "pro reads own due" on pro_due_ledger for select using (pro_id = auth.uid());
create policy "pro reads own due payments" on due_payments for select using (pro_id = auth.uid());

insert into platform_settings (key, value) values
  ('dueLimitCents', '150000'), ('dueMaxDays', '7')
on conflict (key) do nothing;

-- Backfill cash jobs settled under the old rule (+earnings and −"Cash collected" in the wallet):
-- their earnings become cash, BLUFORCE's share becomes due, and the old "Cash collected" rows are removed
-- because the due now carries them.
with old as (
  select l.id as job_entry_id, l.pro_id, l.booking_id, l.amount_cents as earned, b.total_cents, b.code, l.created_at
  from earnings_ledger l
  join bookings b on b.id = l.booking_id
  where l.kind = 'job' and b.payment_method = 'cash' and not l.cash
)
insert into pro_due_ledger (pro_id, booking_id, kind, amount_cents, note, created_at)
select pro_id, booking_id, 'cash_job', greatest(0, total_cents - earned), 'Cash job ' || code, created_at from old
on conflict do nothing;

update earnings_ledger l set cash = true
from bookings b
where b.id = l.booking_id and l.kind = 'job' and b.payment_method = 'cash' and not l.cash;

delete from earnings_ledger
where kind = 'adjustment' and booking_id is not null and note like 'Cash collected · %';
