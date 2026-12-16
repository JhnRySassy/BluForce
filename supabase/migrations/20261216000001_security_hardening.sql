-- Security hardening (2026-12-16).
-- 1. Atomic money operations: cash-out, payout approval, promo redemption, wallet credits.
--    The API used to read a value and then write it in two steps, so two requests arriving together
--    could both pass the check (double cash-out, promo used twice, one credit spent twice).
-- 2. Storage buckets only accept images (and PDFs for pro documents), with a size limit.
-- 3. Published reviews are readable by signed-in users only.
--
-- Run this once: Supabase dashboard -> SQL Editor -> paste -> Run (or `supabase db push`).

-- ---------- cash-out: balance check + payout + ledger row in one transaction ----------
create or replace function request_payout(
  p_pro_id uuid,
  p_amount int,
  p_status payout_status,
  p_method text,
  p_snapshot jsonb,
  p_hold_reason text
) returns setof payouts
language plpgsql as $$
declare
  v_available bigint;
  v_row payouts;
begin
  -- One cash-out at a time per pro: a second request waits here, then sees the lowered balance.
  perform pg_advisory_xact_lock(hashtext('payout:' || p_pro_id::text));
  select available_cents into v_available from pro_balance(p_pro_id);
  if p_amount is null or p_amount <= 0 or p_amount > coalesce(v_available, 0) then
    return; -- empty result = not enough available balance
  end if;
  insert into payouts (pro_id, amount_cents, status, method, account_snapshot, hold_reason)
  values (p_pro_id, p_amount, p_status, p_method, p_snapshot, p_hold_reason)
  returning * into v_row;
  insert into earnings_ledger (pro_id, booking_id, payout_id, kind, amount_cents, available_at, note)
  values (p_pro_id, null, v_row.id, 'payout', -p_amount, now(), 'Cash out');
  return next v_row;
end $$;

-- ---------- payout approval: claim a payout so only one admin can send it ----------
create or replace function claim_payout(
  p_payout_id uuid,
  p_approved_by uuid
) returns setof payouts
language sql as $$
  update payouts
     set status = 'approved', approved_by = p_approved_by
   where id = p_payout_id and status in ('requested', 'on_hold')
  returning *;
$$;

-- ---------- promo: check the limits and record the redemption together ----------
create or replace function redeem_promo(
  p_promo_id uuid,
  p_user_id uuid,
  p_booking_id uuid,
  p_discount_cents int
) returns boolean
language plpgsql as $$
declare
  v_max int;
  v_per_user int;
begin
  perform pg_advisory_xact_lock(hashtext('promo:' || p_promo_id::text));
  select max_redemptions, per_user_limit into v_max, v_per_user from promos where id = p_promo_id;
  if not found then return false; end if;
  if v_max is not null
     and (select count(*) from promo_redemptions where promo_id = p_promo_id) >= v_max then
    return false;
  end if;
  if (select count(*) from promo_redemptions where promo_id = p_promo_id and user_id = p_user_id) >= v_per_user then
    return false;
  end if;
  insert into promo_redemptions (promo_id, user_id, booking_id, discount_cents)
  values (p_promo_id, p_user_id, p_booking_id, p_discount_cents);
  return true;
end $$;

-- ---------- wallet credit: spend only what is really left, in one statement ----------
create or replace function consume_credit(
  p_credit_id uuid,
  p_user_id uuid,
  p_cents int
) returns boolean
language plpgsql as $$
begin
  update wallet_credits
     set consumed_cents = consumed_cents + p_cents
   where id = p_credit_id
     and user_id = p_user_id
     and p_cents > 0
     and consumed_cents + p_cents <= amount_cents
     and (expires_at is null or expires_at > now());
  return found;
end $$;

-- These are for the API (service role) only, never for app users calling them directly.
revoke all on function request_payout(uuid, int, payout_status, text, jsonb, text) from public, anon, authenticated;
revoke all on function claim_payout(uuid, uuid) from public, anon, authenticated;
revoke all on function redeem_promo(uuid, uuid, uuid, int) from public, anon, authenticated;
revoke all on function consume_credit(uuid, uuid, int) from public, anon, authenticated;

-- ---------- storage: images only, size-limited ----------
update storage.buckets
   set allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic'],
       file_size_limit = 5242880
 where id in ('avatars', 'job-photos');

update storage.buckets
   set allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
       file_size_limit = 8388608
 where id = 'pro-documents';

-- ---------- reviews: not readable by anonymous visitors ----------
drop policy if exists "published reviews" on reviews;
create policy "published reviews" on reviews for select to authenticated
  using (status = 'published' and direction = 'customer_to_pro');
