-- Admin-managed completion checklist per service (what the pro confirms and the customer reviews).
alter table services
  add column if not exists checklist text[] not null default '{}';

-- Seed the former built-in lists so existing services aren't blank. Admins can edit them afterwards.
update services set checklist = case
  when name ~* 'aircon|air ?con|freon|split|window type' then array['Filters, coils & blower cleaned','Drain line flushed','Cooling test passed']
  when name ~* 'plumb|leak|pipe|faucet|toilet|drain|water heater' then array['Leak fixed and pipes dry','Water pressure tested','Work area wiped clean']
  when name ~* 'electric|wiring|outlet|breaker|light|switch' then array['Power tested at every point','Covers and plates back on','Breaker labeled']
  when name ~* 'wash|fridge|refrigerator|appliance|oven|microwave|dryer' then array['Appliance runs a full cycle','No error codes or leaks','Old parts shown to the customer']
  when name ~* 'car|auto|battery|tire|vehicle' then array['Test drive or start check done','Fluids and tools put back','Old parts shown to the customer']
  when name ~* 'clean|sofa|carpet|mattress|deep' then array['All agreed areas cleaned','Furniture put back','Trash taken out']
  when name ~* 'carpent|paint|door|cabinet|furniture|wood' then array['Work checked for level and finish','Screws and fittings tight','Dust and offcuts cleaned up']
  else array['Work done as agreed','Tested with the customer','Work area cleaned up']
end
where checklist = '{}';
