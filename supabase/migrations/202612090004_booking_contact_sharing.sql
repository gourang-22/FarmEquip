begin;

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
      'review', (select to_jsonb(r) from farm.reviews r where r.booking = b.id),
      'contact', case
        when b.status in ('Accepted', 'Active', 'Completed') then (
          select jsonb_build_object(
            'phone', nullif(bz.phone, ''),
            'email', nullif(coalesce(nullif(bz.email, ''), u.email), ''),
            'delivery_note', nullif(bz.delivery_note, ''),
            'locality', nullif(concat_ws(', ', nullif(bz.village, ''), nullif(bz.taluka, ''), nullif(bz.district, ''), nullif(bz.state, '')), '')
          )
          from farm.business bz
          join auth.users u on u.id = bz.owner
          where bz.owner = e.owner
        )
        else null
      end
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

create or replace function public.owner_workspace() returns jsonb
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
          'review', (select to_jsonb(r) from farm.reviews r where r.booking = b.id),
          'contact', case
            when b.status in ('Accepted', 'Active', 'Completed') then (
              select jsonb_build_object(
                'phone', nullif(s.phone, ''),
                'email', nullif(u.email, ''),
                'locality', nullif(concat_ws(', ', nullif(s.village, ''), nullif(s.taluka, ''), nullif(s.district, ''), nullif(s.state, '')), '')
              )
              from auth.users u
              left join farm.settings s on s.farmer = u.id
              where u.id = b.farmer
            )
            else null
          end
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

commit;
