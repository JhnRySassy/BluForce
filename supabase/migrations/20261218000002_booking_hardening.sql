-- Booking hardening: start-code lockout, idempotent create.
alter table bookings
  add column if not exists start_attempts int not null default 0,
  add column if not exists start_locked_until timestamptz,
  add column if not exists idempotency_key text;

-- A customer retrying the same "Confirm booking" (network timeout, double tap) gets the same booking back.
create unique index if not exists bookings_customer_idempotency_key
  on bookings (customer_id, idempotency_key) where idempotency_key is not null;

-- Speeds up the expiry jobs (unpaid REQUESTED, stuck EXTRA_WORK_PENDING / RESCHEDULE_REQUESTED).
create index if not exists bookings_status_updated_at on bookings (status, updated_at);
