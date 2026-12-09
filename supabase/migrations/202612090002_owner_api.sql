begin;

create function farm.owner_id() returns uuid
language plpgsql stable set search_path = '' as $$
declare o uuid := auth.uid();
begin
  if o is null or not exists (
    select from public.profiles where id = o and role = 'owner'
  ) then
    raise exception 'Owner sign-in required' using errcode = '42501';
  end if;
  return o;
end $$;

create or replace function public.farmer_workspace(p jsonb default '{}') returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  f uuid := farm.farmer_id();
  profile jsonb;
  selected jsonb;
  bs jsonb;
  notes jsonb;
  detail jsonb;
  nearby jsonb;
  loc farm.settings;
begin
  select * into loc from farm.settings where farmer = f;
  select jsonb_build_object('name', pr.full_name, 'language', pr.preferred_language, 'email', u.email)
    || coalesce(to_jsonb(loc) - 'farmer', '{}')
  into profile
  from public.profiles pr
  join auth.users u on u.id = pr.id
  where pr.id = f;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'kind', s.kind,
      'item', to_jsonb(e) - 'demo_scope' || jsonb_build_object(
        'distance', farm.distance(loc.lat, loc.lng, e.lat, e.lng),
        'available', not exists (select from farm.calendar where item = e.id and day = farm.today())
      ),
      'created', s.created
    ) order by s.created desc
  ), '[]')
  into selected
  from farm.selections s
  join farm.catalog e on e.id = s.item
  where s.farmer = f and e.listed;

  select coalesce(jsonb_agg(
    to_jsonb(b) - 'farmer' || jsonb_build_object(
      'equipment', jsonb_build_object(
        'id', e.id,
        'name', e.name,
        'owner_name', e.owner_name,
        'images', e.images,
        'category', e.category
      ),
      'review', (select to_jsonb(r) from farm.reviews r where r.booking = b.id)
    ) order by b.created desc
  ), '[]')
  into bs
  from farm.bookings b
  join farm.catalog e on e.id = b.item
  where b.farmer = f;

  select coalesce(jsonb_agg(to_jsonb(n) - 'farmer' order by created desc), '[]')
  into notes
  from farm.notifications n
  where farmer = f;

  if nullif(p->>'id', '') is not null then
    select to_jsonb(e) - 'demo_scope' || jsonb_build_object(
      'min_days', eq.min_days,
      'pickup', eq.pickup,
      'radius', eq.radius,
      'distance', farm.distance(loc.lat, loc.lng, e.lat, e.lng),
      'calendar', coalesce((
        select jsonb_agg(
          jsonb_build_object(
            'day', day,
            'reason', case when booking is null then reason else 'Reserved' end
          ) order by day
        )
        from farm.calendar
        where item = e.id and day >= farm.today()
      ), '[]'),
      'reviews', coalesce((
        select jsonb_agg(
          jsonb_build_object('rating', r.rating, 'body', r.body, 'created', r.created)
          order by r.created desc
        )
        from farm.reviews r
        join farm.bookings b on b.id = r.booking
        where b.item = e.id
      ), '[]'),
      'owner_completed', (
        select count(*)
        from farm.bookings b
        join farm.equipment x on x.id = b.item
        where b.status = 'Completed' and x.owner = e.owner
      ),
      'owner_rating', (
        select round(avg(r.rating), 1)
        from farm.reviews r
        join farm.bookings b on b.id = r.booking
        join farm.equipment x on x.id = b.item
        where x.owner = e.owner
      )
    )
    into detail
    from farm.catalog e
    join farm.equipment eq on eq.id = e.id
    where e.id = (p->>'id')::uuid
      and e.listed
      and (e.demo_scope is null or e.demo_scope = f);
  end if;

  nearby := case
    when loc.lat is not null then farm.find(f, '{"sort":"nearby","km":"50"}')
    when nullif(loc.village, '') is not null then farm.find(f, jsonb_build_object('location', loc.village, 'sort', 'nearby'))
    else '{"count":0,"items":[]}'::jsonb
  end;

  return jsonb_build_object(
    'profile', profile,
    'selected', selected,
    'bookings', bs,
    'notifications', notes,
    'detail', detail,
    'nearby', nearby,
    'today', farm.today(),
    'categories', (select jsonb_agg(jsonb_build_object('slug', slug, 'label', label) order by label) from farm.categories),
    'results', case when p ? 'search' then farm.find(f, p->'search') else '{"count":0,"items":[]}'::jsonb end,
    'comparison_calendar', coalesce((
      select jsonb_agg(jsonb_build_object('item', d.item, 'day', d.day))
      from farm.calendar d
      join farm.selections s on s.item = d.item and s.farmer = f and s.kind = 'compare'
      where d.day >= farm.today()
    ), '[]')
  );
end $$;

create function public.owner_workspace() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare o uuid := farm.owner_id();
begin
  return jsonb_build_object(
    'today', farm.today(),
    'profile', (
      select to_jsonb(b) || jsonb_build_object(
        'name', p.full_name,
        'language', p.preferred_language,
        'business', w.name,
        'area', w.service_area,
        'email', coalesce(nullif(b.email, ''), u.email, '')
      )
      from farm.business b
      join public.profiles p on p.id = b.owner
      join farm.owners w on w.id = b.owner
      join auth.users u on u.id = b.owner
      where b.owner = o
    ),
    'categories', (
      select jsonb_agg(jsonb_build_object('slug', slug, 'label', label) order by label)
      from farm.categories
    ),
    'items', coalesce((
      select jsonb_agg(
        to_jsonb(c) - 'demo_scope' || jsonb_build_object(
          'listing_status', e.listing_status,
          'min_days', e.min_days,
          'pickup', e.pickup,
          'year', e.year,
          'state', e.state,
          'radius', e.radius
        ) order by c.created desc
      )
      from farm.catalog c
      join farm.equipment e on e.id = c.id
      where c.owner = o and e.demo_scope is null
    ), '[]'),
    'calendar', coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'item', d.item,
          'day', d.day,
          'reason', case
            when d.booking is null then d.reason
            when b.status = 'Active' then 'Rented'
            else 'Reserved'
          end
        )
      )
      from farm.calendar d
      join farm.equipment e on e.id = d.item
      left join farm.bookings b on b.id = d.booking
      where e.owner = o and e.demo_scope is null
    ), '[]'),
    'bookings', coalesce((
      select jsonb_agg(
        to_jsonb(b) - 'farmer' || jsonb_build_object(
          'customer', p.full_name,
          'demo_milestone', false,
          'review', (select to_jsonb(r) from farm.reviews r where r.booking = b.id)
        ) order by b.created desc
      )
      from farm.bookings b
      join farm.equipment e on e.id = b.item
      join public.profiles p on p.id = b.farmer
      where e.owner = o and e.demo_scope is null
    ), '[]'),
    'notifications', coalesce((
      select jsonb_agg(to_jsonb(n) - 'owner' order by created desc)
      from farm.owner_notes n
      where owner = o
    ), '[]'),
    'states', coalesce((
      select jsonb_agg(to_jsonb(s) order by since)
      from farm.fleet_states s
      join farm.equipment e on e.id = s.item
      where e.owner = o and e.demo_scope is null
    ), '[]'),
    'drafts', coalesce((
      select jsonb_object_agg(slot, body)
      from farm.owner_drafts
      where owner = o
    ), '{}')
  );
end $$;

create function public.owner_change(action text, p jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  o uuid := farm.owner_id();
  e farm.equipment;
  b farm.bookings;
  s farm.status;
  start_day date;
  end_day date;
  d jsonb;
  img jsonb;
  i int := 0;
  item_id uuid;
  draft_slot text := coalesce(p->>'slot', 'new');
begin
  perform 1 from farm.owners where id = o for update;

  if action in ('listing', 'status', 'block', 'unblock') and nullif(p->>'id', '') is not null then
    select * into e
    from farm.equipment
    where id = (p->>'id')::uuid and owner = o and demo_scope is null
    for update;
    if not found then raise exception 'Listing unavailable'; end if;
  end if;

  if action = 'transition' then
    select bk.* into b
    from farm.bookings bk
    join farm.equipment eq on eq.id = bk.item
    where bk.id = (p->>'id')::uuid and eq.owner = o and eq.demo_scope is null
    for update of bk;
    if not found then raise exception 'Booking unavailable'; end if;

    s := (p->>'status')::farm.status;
    if not (
      (b.status = 'Pending' and s in ('Accepted', 'Declined'))
      or (b.status = 'Accepted' and s = 'Active')
      or (b.status = 'Active' and s = 'Completed')
    ) then
      raise exception 'This rental has already changed or this transition is unavailable';
    end if;

    select * into e from farm.equipment where id = b.item for update;

    if s = 'Accepted' and (
      not e.listed
      or b.starts < farm.today()
      or exists (select from farm.calendar where item = e.id and day between b.starts and b.ends)
    ) then
      raise exception 'Cannot accept: dates conflict, have passed, or the listing is unavailable';
    end if;

    if s = 'Active' and farm.today() not between b.starts and b.ends then
      raise exception 'Handover is only available during the rental dates';
    end if;

    if s = 'Completed' and farm.today() < b.ends then
      raise exception 'Return can be completed on or after the rental end date';
    end if;

    update farm.bookings
    set status = s,
        updated = now(),
        decision_note = case when s = 'Declined' then left(coalesce(p->>'reason', ''), 500) else decision_note end,
        completed_on = case when s = 'Completed' then farm.today() else completed_on end
    where id = b.id;

    if coalesce((select notify from farm.settings where farmer = b.farmer), true) then
      insert into farm.notifications (farmer, booking, event)
      values (
        b.farmer,
        b.id,
        'Rental ' || lower(s::text) || case
          when s = 'Declined' and nullif(trim(p->>'reason'), '') is not null
            then ' · ' || left(p->>'reason', 500)
          else ''
        end
      );
    end if;

  elsif action = 'draft' then
    insert into farm.owner_drafts values (o, draft_slot, p->'body')
    on conflict (owner, slot) do update set body = excluded.body;

  elsif action = 'listing' then
    d := p->'body';
    if d->>'listing_status' not in ('Published', 'Paused', 'Maintenance', 'Archived') then
      raise exception 'Invalid listing status';
    end if;

    if e.id is not null and exists (
      select from farm.bookings where item = e.id and status in ('Active', 'Accepted')
    ) then
      raise exception 'Edit this listing after its accepted and active rentals finish';
    end if;

    if e.id is null then
      insert into farm.equipment (
        owner, demo_scope, name, category, brand, model, condition, description,
        specs, tasks, crops, fuel, village, taluka, district, state, lat, lng,
        rate, deposit, delivery, operator, year, min_days, pickup, radius,
        listing_status, listed
      ) values (
        o, null, d->>'name', d->>'category', d->>'brand', d->>'model',
        d->>'condition', d->>'description', d->'specs', '{}', '{}',
        d->>'fuel', d->>'village', d->>'taluka', d->>'district',
        coalesce(d->>'state', ''), nullif(d->>'lat', '')::float8, nullif(d->>'lng', '')::float8,
        (d->>'rate')::int, (d->>'deposit')::int, (d->>'delivery')::int, (d->>'operator')::int,
        nullif(d->>'year', '')::int, (d->>'min_days')::int, (d->>'pickup')::boolean,
        nullif(d->>'radius', '')::numeric, d->>'listing_status', (d->>'listing_status' = 'Published')
      )
      returning id into item_id;
    else
      item_id := e.id;
      update farm.equipment
      set name = d->>'name',
          category = d->>'category',
          brand = d->>'brand',
          model = d->>'model',
          condition = d->>'condition',
          description = d->>'description',
          specs = d->'specs',
          fuel = d->>'fuel',
          village = d->>'village',
          taluka = d->>'taluka',
          district = d->>'district',
          state = coalesce(d->>'state', ''),
          lat = nullif(d->>'lat', '')::float8,
          lng = nullif(d->>'lng', '')::float8,
          rate = (d->>'rate')::int,
          deposit = (d->>'deposit')::int,
          delivery = (d->>'delivery')::int,
          operator = (d->>'operator')::int,
          year = nullif(d->>'year', '')::int,
          min_days = (d->>'min_days')::int,
          pickup = (d->>'pickup')::boolean,
          radius = nullif(d->>'radius', '')::numeric,
          listing_status = d->>'listing_status',
          listed = (d->>'listing_status' = 'Published')
      where id = item_id;
    end if;

    delete from farm.images where item = item_id;
    for img in select value from jsonb_array_elements(d->'images') loop
      if img->>'src' !~ '^/images/(tractors|harvesters|rotavators|sprayers|seed-drills|water-pumps)(-detail)?\.webp$'
         and img->>'src' !~ ('^https://[^/]+/storage/v1/object/public/equipment-images/' || o::text || '/[a-f0-9-]{36}\.webp$') then
        raise exception 'Photo unavailable';
      end if;
      i := i + 1;
      insert into farm.images values (item_id, i, img->>'src', img->>'alt');
    end loop;

    if nullif(d->>'start', '') is not null then
      start_day := (d->>'start')::date;
      end_day := (d->>'end')::date;
      if end_day is null or start_day < farm.today() or end_day < start_day or end_day - start_day > 365 then
        raise exception 'Invalid block dates';
      end if;
      insert into farm.calendar (item, day, reason)
      select item_id, start_day + k, case when d->>'block_reason' = 'Maintenance' then 'Maintenance' else 'Owner block' end
      from generate_series(0, end_day - start_day) k
      on conflict (item, day) do update set reason = excluded.reason where farm.calendar.booking is null;
    end if;

    delete from farm.owner_drafts where owner = o and slot = coalesce(p->>'id', 'new');

  elsif action = 'status' then
    if e.id is null then raise exception 'Listing unavailable'; end if;
    if p->>'status' not in ('Published', 'Paused', 'Maintenance', 'Archived') then
      raise exception 'Invalid listing status';
    end if;
    if exists (select from farm.bookings where item = e.id and status in ('Active', 'Accepted')) then
      raise exception 'An accepted or active rental protects this listing';
    end if;
    update farm.equipment
    set listing_status = p->>'status',
        listed = (p->>'status' = 'Published')
    where id = e.id;

  elsif action in ('block', 'unblock') then
    start_day := (p->>'start')::date;
    end_day := (p->>'end')::date;
    if e.id is null or start_day is null or end_day is null or start_day < farm.today() or end_day < start_day or end_day - start_day > 365 then
      raise exception 'Choose valid future dates (maximum 366 days)';
    end if;
    if exists (select from farm.calendar where item = e.id and day between start_day and end_day and booking is not null) then
      raise exception 'The range includes a reserved or active rental';
    end if;
    if action = 'block' then
      insert into farm.calendar (item, day, reason)
      select e.id, start_day + k, case when p->>'reason' = 'Maintenance' then 'Maintenance' else 'Owner block' end
      from generate_series(0, end_day - start_day) k
      on conflict (item, day) do update set reason = excluded.reason where farm.calendar.booking is null;
    else
      delete from farm.calendar
      where item = e.id and day between start_day and end_day and booking is null;
    end if;

  elsif action = 'read' then
    update farm.owner_notes
    set seen = true
    where owner = o and (p->>'id' = 'all' or id::text = p->>'id');

  elsif action = 'profile' then
    if least(length(trim(coalesce(p->>'name', ''))), length(trim(coalesce(p->>'business', '')))) < 2 then
      raise exception 'Name and business must contain at least two characters';
    end if;
    if p->>'language' not in ('en', 'hi', 'mr') then
      raise exception 'Check language selection';
    end if;

    update public.profiles
    set full_name = trim(p->>'name'),
        preferred_language = p->>'language'
    where id = o;

    update farm.owners
    set name = trim(p->>'business'),
        service_area = trim(coalesce(p->>'area', ''))
    where id = o;

    update farm.business
    set description = coalesce(p->>'description', ''),
        email = trim(coalesce(p->>'email', '')),
        phone = trim(coalesce(p->>'phone', '')),
        village = trim(coalesce(p->>'village', '')),
        taluka = trim(coalesce(p->>'taluka', '')),
        district = trim(coalesce(p->>'district', '')),
        state = trim(coalesce(p->>'state', '')),
        delivery_note = coalesce(p->>'delivery_note', ''),
        notify = coalesce((p->>'notify')::boolean, true)
    where owner = o;

  else
    raise exception 'Unknown owner operation';
  end if;

  return jsonb_build_object('id', item_id);
exception when unique_violation then
  raise exception 'This date range conflicts with an existing reservation or block';
end $$;

revoke all on function public.owner_workspace(), public.owner_change(text, jsonb) from public, anon;
grant execute on function public.owner_workspace(), public.owner_change(text, jsonb) to authenticated;

commit;
