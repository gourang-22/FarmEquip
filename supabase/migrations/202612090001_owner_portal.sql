begin;

create table farm.business (
  owner uuid primary key references farm.owners on delete cascade,
  description text not null default '',
  email text not null default '',
  phone text not null default '',
  village text not null default '',
  taluka text not null default '',
  district text not null default '',
  state text not null default '',
  delivery_note text not null default '',
  notify boolean not null default true
);

alter table farm.equipment
  add column listing_status text not null default 'Published'
    check (listing_status in ('Published', 'Paused', 'Maintenance', 'Archived')),
  add column year integer check (year is null or (year between 1900 and 2100)),
  add column min_days integer not null default 1 check (min_days between 1 and 366),
  add column pickup boolean not null default true,
  add column state text not null default '',
  add column radius numeric check (radius is null or radius >= 0);

create table farm.fleet_states (
  item uuid references farm.equipment on delete cascade,
  since date not null,
  state text not null check (state in ('Published', 'Paused', 'Maintenance', 'Archived')),
  primary key (item, since)
);

insert into farm.fleet_states (item, since, state)
select id, (created at time zone 'Asia/Kolkata')::date, listing_status
from farm.equipment
on conflict do nothing;

create function farm.record_state() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.listing_status <> old.listing_status then
    insert into farm.fleet_states values (new.id, farm.today(), new.listing_status)
    on conflict (item, since) do update set state = excluded.state;
  end if;
  return new;
end $$;

create trigger record_state
after insert or update of listing_status on farm.equipment
for each row execute function farm.record_state();

alter table farm.calendar
  add column reason text not null default 'Owner block'
  check (reason in ('Owner block', 'Maintenance'));

alter table farm.bookings
  add column decision_note text not null default '' check (length(decision_note) <= 500),
  add column completed_on date;

update farm.bookings
set completed_on = ends
where status = 'Completed' and completed_on is null;

create table farm.owner_notes (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references farm.owners on delete cascade,
  booking uuid references farm.bookings on delete cascade,
  event text not null,
  seen boolean not null default false,
  created timestamptz not null default now(),
  unique (booking, event)
);

create index owner_notifications on farm.owner_notes (owner, created desc);

create table farm.owner_drafts (
  owner uuid references farm.owners on delete cascade,
  slot text not null,
  body jsonb not null,
  primary key (owner, slot)
);

do $$
declare t text;
begin
  foreach t in array array['business', 'fleet_states', 'owner_notes', 'owner_drafts'] loop
    execute format('alter table farm.%I enable row level security', t);
  end loop;
end $$;

create or replace function public.initialize_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_name text := trim(new.raw_user_meta_data->>'full_name');
  v_role public.account_role := (new.raw_user_meta_data->>'role')::public.account_role;
begin
  insert into public.profiles (id, full_name, role)
  values (new.id, v_name, v_role);

  if v_role = 'owner' then
    insert into farm.owners (id, name, service_area, verified)
    values (new.id, v_name, '', false)
    on conflict (id) do nothing;

    insert into farm.business (owner, email)
    values (new.id, coalesce(new.email, ''))
    on conflict (owner) do nothing;
  end if;

  return new;
end $$;

insert into farm.owners (id, name, service_area, verified)
select p.id, p.full_name, '', false
from public.profiles p
where p.role = 'owner'
on conflict (id) do nothing;

insert into farm.business (owner, email)
select o.id, coalesce(u.email, '')
from farm.owners o
join auth.users u on u.id = o.id
on conflict (owner) do nothing;

create function farm.business_events() returns trigger
language plpgsql set search_path = '' as $$
declare
  b farm.bookings;
  o uuid;
  ev text;
begin
  if tg_table_name = 'reviews' then
    select * into b from farm.bookings where id = new.booking;
    ev := 'New equipment review';
  else
    b := new;
    if tg_op = 'INSERT' then
      if b.status = 'Pending' then ev := 'Request received'; end if;
    elsif old.status <> b.status then
      ev := 'Rental ' || lower(b.status::text);
    end if;
  end if;

  select owner into o from farm.equipment where id = b.item;
  if ev is not null and coalesce((select notify from farm.business where owner = o), true) then
    insert into farm.owner_notes (owner, booking, event)
    values (o, b.id, ev)
    on conflict do nothing;

    if ev = 'Rental accepted' and b.starts >= farm.today() then
      insert into farm.owner_notes (owner, booking, event)
      values (o, b.id, 'Upcoming handover')
      on conflict do nothing;
    end if;
  end if;

  return new;
end $$;

create trigger business_booking
after insert or update of status on farm.bookings
for each row execute function farm.business_events();

create trigger business_review
after insert on farm.reviews
for each row execute function farm.business_events();

create function farm.rental_terms() returns trigger
language plpgsql set search_path = '' as $$
declare
  e farm.equipment;
  loc farm.settings;
begin
  if new.status <> 'Pending' then return new; end if;
  select * into e from farm.equipment where id = new.item;
  if new.ends - new.starts + 1 < e.min_days then
    raise exception 'Rental is shorter than the listing minimum';
  end if;
  if not new.delivery and not e.pickup then
    raise exception 'Pickup is unavailable';
  end if;
  if new.delivery and e.radius is not null then
    select * into loc from farm.settings where farmer = new.farmer;
    if coalesce(farm.distance(e.lat, e.lng, loc.lat, loc.lng), 1e10) > e.radius then
      raise exception 'Delivery address is outside the service radius or missing coordinates';
    end if;
  end if;
  return new;
end $$;

create trigger rental_terms
before insert on farm.bookings
for each row execute function farm.rental_terms();

commit;
