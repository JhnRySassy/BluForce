-- Catalog from the BLUFORCE brief. Prices left null still need to be set in the admin (W8).
insert into platform_settings (key, value) values
  ('platformFeeBps', '1500'), ('serviceFeeCents', '19900'), ('acceptWindowSeconds', '60'),
  ('matchingRadiusKm', '10'), ('maxOffersPerBooking', '5'), ('lateCancelFeeCents', '10000'),
  ('lateCancelWindowMinutes', '60'), ('noShowWaitMinutes', '30'), ('autoConfirmHours', '24'), ('minCashOutCents', '50000'),
  ('dueLimitCents', '150000'), ('dueMaxDays', '7')
on conflict (key) do nothing;

insert into service_areas (name, city, center_lat, center_lng, radius_km, is_active) values
  ('Taguig / BGC', 'Taguig', 14.5509, 121.0503, 6, true),
  ('Makati', 'Makati', 14.5547, 121.0244, 6, true),
  ('Pasig', 'Pasig', 14.5764, 121.0851, 7, true),
  ('Mandaluyong', 'Mandaluyong', 14.5794, 121.0359, 4, true),
  ('Quezon City', 'Quezon City', 14.6760, 121.0437, 12, true),
  ('Parañaque', 'Parañaque', 14.4793, 121.0198, 7, true),
  ('Manila', 'Manila', 14.5995, 120.9842, 7, false),
  ('Caloocan', 'Caloocan', 14.6507, 120.9676, 7, false)
on conflict (name) do nothing;

insert into service_categories (slug, name, sort) values
  ('home-services', 'Home Services', 1), ('appliance-repair', 'Appliance Repair', 2), ('motorcycle-services', 'Motorcycle Services', 3)
on conflict (slug) do nothing;

with c as (select id, slug from service_categories)
insert into services (category_id, slug, name, description, base_price_cents, price_unit, est_duration) values
  ((select id from c where slug='home-services'), 'aircon-cleaning', 'Aircon cleaning', 'Indoor and outdoor unit cleaning, filter wash, drain check.', 110000, 'unit', '1–2 h'),
  ((select id from c where slug='home-services'), 'aircon-repair', 'Aircon repair', 'Diagnosis and repair of split and window units.', 59900, 'job', '1–2 h'),
  ((select id from c where slug='home-services'), 'electrical', 'Electrical troubleshooting', 'Outlets, breakers, wiring and lighting.', 49900, 'job', '1 h'),
  ((select id from c where slug='home-services'), 'plumbing', 'Plumbing & leak repair', 'Leaks, clogs, faucets and fixtures.', 54900, 'job', '1 h'),
  ((select id from c where slug='home-services'), 'deep-cleaning', 'Deep cleaning', 'Whole-home deep clean.', 189900, 'job', '4–6 h'),
  ((select id from c where slug='home-services'), 'painting', 'Painting', 'Interior and exterior painting.', null, 'job', 'varies'),
  ((select id from c where slug='home-services'), 'carpentry', 'Carpentry', 'Repairs and custom woodwork.', null, 'job', 'varies'),
  ((select id from c where slug='home-services'), 'furniture-assembly', 'Furniture assembly', 'Flat-pack and furniture assembly.', null, 'job', '1–2 h'),
  ((select id from c where slug='home-services'), 'handyman', 'General handyman', 'Small fixes around the house.', null, 'hour', '1–2 h'),
  ((select id from c where slug='appliance-repair'), 'refrigerator-repair', 'Refrigerator repair', '', null, 'job', '1–2 h'),
  ((select id from c where slug='appliance-repair'), 'washing-machine-repair', 'Washing machine repair', '', 69900, 'job', '1–2 h'),
  ((select id from c where slug='appliance-repair'), 'tv-repair', 'TV repair', '', null, 'job', '1–2 h'),
  ((select id from c where slug='appliance-repair'), 'microwave-repair', 'Microwave repair', '', null, 'job', '1 h'),
  ((select id from c where slug='appliance-repair'), 'other-appliances', 'Other appliances', '', null, 'job', 'varies'),
  ((select id from c where slug='motorcycle-services'), 'motorcycle-repair', 'Motorcycle repair', '', null, 'job', 'varies'),
  ((select id from c where slug='motorcycle-services'), 'motorcycle-pms', 'PMS', 'Preventive maintenance service.', null, 'job', '1–2 h'),
  ((select id from c where slug='motorcycle-services'), 'oil-change', 'Oil change', '', null, 'job', '30 min'),
  ((select id from c where slug='motorcycle-services'), 'tire-replacement', 'Tire replacement', '', null, 'job', '45 min'),
  ((select id from c where slug='motorcycle-services'), 'battery-replacement', 'Battery replacement', '', null, 'job', '30 min'),
  ((select id from c where slug='motorcycle-services'), 'brake-repair', 'Brake repair', '', null, 'job', '1 h'),
  ((select id from c where slug='motorcycle-services'), 'motorcycle-diagnostics', 'Diagnostics', '', null, 'job', '1 h')
on conflict (slug) do nothing;

insert into promos (code, description, kind, value, new_customers_only, per_user_limit) values
  ('WELCOME100', '₱100 off your first booking', 'fixed', 10000, true, 1)
on conflict (code) do nothing;

-- Make yourself the first admin after signing up once (replace the email):
-- insert into admin_members (user_id, role) select id, 'admin' from profiles where email = 'you@company.com';
