begin;
create schema farm;
revoke all on schema farm from public,anon,authenticated;
create table farm.categories(slug text primary key,label text not null);
insert into farm.categories values ('tractors','Tractors'),('harvesters','Harvesters'),('rotavators','Rotavators'),('sprayers','Sprayers'),('seed-drills','Seed Drills'),('water-pumps','Water Pumps');
create table farm.settings(
 farmer uuid primary key references public.profiles on delete cascade,
 village text not null default '',taluka text not null default '',district text not null default '',state text not null default '',
 lat double precision check(lat between -90 and 90), lng double precision check(lng between -180 and 180),
 phone text not null default '', hectares numeric check(hectares>=0),crops text not null default '',notify boolean not null default true,check((lat is null)=(lng is null))
);
create table farm.owners(id uuid primary key references public.profiles on delete cascade,name text not null, service_area text not null,verified boolean not null default false);
create table farm.equipment(
 id uuid primary key default gen_random_uuid(),owner uuid not null references farm.owners,category text not null references farm.categories,
 name text not null,brand text not null,model text not null,description text not null,condition text not null check(condition in ('Excellent','Good','Fair')),
 village text not null,taluka text not null,district text not null,lat double precision check(lat between -90 and 90),lng double precision check(lng between -180 and 180),check((lat is null)=(lng is null)),
 specs jsonb not null default '{}',tasks text[] not null default '{}',crops text[] not null default '{}',accessories text[] not null default '{}',fuel text not null,
 rate integer not null check(rate>0),delivery integer check(delivery>=0),operator integer check(operator>=0),fee integer not null default 0 check(fee>=0),fee_label text,deposit integer not null default 0 check(deposit>=0),
 listed boolean not null default false,created timestamptz not null default now(),
 demo_scope uuid references public.profiles on delete cascade,check(fee=0 or length(trim(fee_label))>0)
);
create index equipment_visibility on farm.equipment(demo_scope,listed,category);
create table farm.images(item uuid references farm.equipment on delete cascade,position integer not null,src text not null,alt text not null,primary key(item,position));
create type farm.status as enum('Pending','Accepted','Declined','Active','Completed','Cancelled');
create table farm.bookings(id uuid primary key default gen_random_uuid(), item uuid not null references farm.equipment,farmer uuid not null references public.profiles,
 starts date not null, ends date not null check(ends>=starts and ends-starts<366), status farm.status not null default 'Pending',
 delivery boolean not null,operator boolean not null,notes text not null default '' check(length(notes)<=1000),price jsonb not null,
 created timestamptz not null default now(),updated timestamptz not null default now()
);
create unique index one_live_request on farm.bookings(farmer,item,starts,ends) where status in ('Pending','Accepted','Active');
create index booking_history on farm.bookings(farmer,created desc);
create index booking_item on farm.bookings(item,status);
-- Owner blocks and accepted rentals share the same unique calendar slot.
create table farm.calendar(item uuid references farm.equipment on delete cascade,day date not null,booking uuid references farm.bookings on delete cascade,primary key(item,day));
create function farm.reserve_days() returns trigger language plpgsql set search_path='' as $$
begin
 if tg_op='UPDATE' then
  if (new.farmer,new.item,new.starts,new.ends,new.price) is distinct from (old.farmer,old.item,old.starts,old.ends,old.price) then raise exception 'Rental details are immutable';end if;
  if new.status<>old.status and not ((old.status='Pending' and new.status in ('Cancelled','Accepted','Declined')) or (old.status='Accepted' and new.status='Active') or (old.status='Active' and new.status='Completed')) then raise exception 'Unsupported booking transition';end if;
  if old.status in ('Accepted','Active') and new.status not in ('Accepted','Active') then delete from farm.calendar where booking=new.id;end if;
 end if;
 if new.status in ('Accepted','Active') and (tg_op='INSERT' or old.status not in ('Accepted','Active')) then
 insert into farm.calendar(item,day,booking) select new.item,new.starts+i,new.id from generate_series(0,new.ends-new.starts) i;
 end if;return new;
end $$;
create trigger reserve_days after insert or update on farm.bookings for each row execute function farm.reserve_days();
create table farm.reviews(booking uuid primary key references farm.bookings on delete cascade,rating smallint not null check(rating between 1 and 5),body text not null check(length(body)<=1500),created timestamptz not null default now());
create function farm.completed_only() returns trigger language plpgsql set search_path='' as $$begin
 if not exists(select from farm.bookings where id=new.booking and status='Completed') then raise exception 'A completed rental is required';end if;return new;end$$;
create trigger completed_only before insert or update on farm.reviews for each row execute function farm.completed_only();
create table farm.selections(farmer uuid references public.profiles on delete cascade,item uuid references farm.equipment on delete cascade,kind text check(kind in ('saved','compare','viewed')),created timestamptz not null default now(),primary key(farmer,item,kind));
create table farm.notifications(id uuid primary key default gen_random_uuid(),farmer uuid not null references public.profiles on delete cascade,booking uuid references farm.bookings on delete cascade,event text not null,seen boolean not null default false,created timestamptz not null default now());
create index farmer_notifications on farm.notifications(farmer,created desc);
do $$declare t text;begin foreach t in array array['categories','settings','owners','equipment','images','bookings','calendar','reviews','selections','notifications'] loop execute format('alter table farm.%I enable row level security',t);end loop;end$$;
-- All API access uses the following identity-checked, narrowly scoped functions.
create function farm.farmer_id() returns uuid language plpgsql stable set search_path='' as $$declare f uuid:=auth.uid();begin
 if f is null or not exists(select from public.profiles where id=f and role='farmer') then raise exception 'Farmer sign-in required' using errcode='42501';end if;return f;end$$;
create function farm.today() returns date language sql stable as $$select (now() at time zone 'Asia/Kolkata')::date$$;
create function farm.quote(e farm.equipment,days int,d boolean,o boolean) returns jsonb language sql immutable as $$select jsonb_build_object('days',days,'rate',e.rate,'rental',e.rate::bigint*days,'delivery',case when d then e.delivery else 0 end,'operator',case when o then e.operator::bigint*days else 0 end,'fee',e.fee,'fee_label',e.fee_label,'deposit',e.deposit,'total',e.rate::bigint*days+case when d then e.delivery else 0 end+case when o then e.operator::bigint*days else 0 end+e.fee+e.deposit)$$;
create function farm.distance(lat1 float8,lng1 float8,lat2 float8,lng2 float8) returns float8 language sql immutable strict as $$select 12742*asin(sqrt(least(1.0,power(sin(radians(lat2-lat1)/2),2)+cos(radians(lat1))*cos(radians(lat2))*power(sin(radians(lng2-lng1)/2),2))))$$;
create view farm.catalog as select e.*,c.label as category_label,o.name as owner_name,o.verified,o.service_area,
 coalesce((select jsonb_agg(jsonb_build_object('src',i.src,'alt',i.alt) order by position) from farm.images i where i.item=e.id),'[]') as images,
 (select round(avg(r.rating),1) from farm.reviews r join farm.bookings b on b.id=r.booking where b.item=e.id) as rating,
 (select count(*) from farm.reviews r join farm.bookings b on b.id=r.booking where b.item=e.id) as review_count
 from farm.equipment e join farm.categories c on c.slug=e.category join farm.owners o on o.id=e.owner;
create function farm.find(f uuid,p jsonb) returns jsonb language sql stable set search_path='' as $$
 with items as (select e.*,farm.distance(s.lat,s.lng,e.lat,e.lng) as distance,not exists(select from farm.calendar d where d.item=e.id and d.day=farm.today()) as available
 from farm.catalog e left join farm.settings s on s.farmer=f where e.listed and (e.demo_scope is null or e.demo_scope=f)),
 filtered as(select * from items e where
 (nullif(p->>'q','') is null or strpos(lower(concat_ws(' ',name,brand,model,category_label,description,specs::text,village,taluka,district)),lower(trim(p->>'q')))>0)
 and (nullif(p->>'category','') is null or category=p->>'category')
 and (nullif(p->>'location','') is null or strpos(lower(concat_ws(' ',village,taluka,district)),lower(p->>'location'))>0)
 and (nullif(p->>'min','') is null or rate>=100*(p->>'min')::numeric)
 and (nullif(p->>'max','') is null or rate<=100*(p->>'max')::numeric)
 and (nullif(p->>'km','') is null or distance<=(p->>'km')::numeric)
 and (nullif(p->>'rating','') is null or rating>=(p->>'rating')::numeric)
 and (nullif(p->>'condition','') is null or condition=p->>'condition')
 and (p->>'delivery' is distinct from 'yes' or delivery is not null)
 and (p->>'operator' is distinct from 'yes' or operator is not null)
 and (p->>'verified' is distinct from 'yes' or verified)
 and not exists(select from farm.calendar d where d.item=e.id and d.day between coalesce(nullif(p->>'start','')::date,nullif(p->>'end','')::date) and coalesce(nullif(p->>'end','')::date,nullif(p->>'start','')::date))),
 ordered as(select *,row_number() over(order by case when p->>'sort'='nearby' then available end desc,case when coalesce(p->>'sort','nearest') in ('nearest','nearby') then distance end nulls last,case when p->>'sort' in ('low','nearby') then rate end,case when p->>'sort'='high' then rate end desc,case when p->>'sort'='rating' then rating end desc nulls last,case when p->>'sort'='new' then created end desc,id) as seq from filtered),
 page as(select * from ordered order by seq limit 12 offset greatest(0,coalesce((p->>'page')::int,1)-1)::bigint*12)
 select jsonb_build_object('count',(select count(*) from filtered),'items',coalesce((select jsonb_agg(to_jsonb(page)-'demo_scope'-'seq' order by seq) from page),'[]'))$$;
commit;
