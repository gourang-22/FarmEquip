-- Phase 3 extension for the isolated demo database.
create table farm.business(scope uuid primary key references auth.users on delete cascade, owner uuid not null unique references farm.owners on delete cascade,
 demo_day date,description text not null default '',email text not null default 'owner@example.test',phone text not null default '',village text not null default 'Baramati',taluka text not null default 'Baramati',district text not null default 'Pune',state text not null default 'Maharashtra',delivery_note text not null default '',notify boolean not null default true);
alter table farm.equipment add column listing_status text not null default 'Published' check(listing_status in ('Published','Paused','Maintenance','Archived')),add column year integer,add column min_days integer not null default 1 check(min_days between 1 and 366),add column pickup boolean not null default true,add column state text not null default 'Maharashtra',add column radius numeric check(radius>=0);
create table farm.fleet_states(item uuid references farm.equipment on delete cascade, since date not null, state text not null, primary key(item,since));
create or replace function farm.today() returns date language sql stable as $$select greatest((now() at time zone 'Asia/Kolkata')::date,nullif(current_setting('farm.demo_day',true),'')::date)$$;
create function farm.record_state() returns trigger language plpgsql set search_path='' as $$begin
 if tg_op='INSERT' or new.listing_status<>old.listing_status then insert into farm.fleet_states values(new.id,farm.today(),new.listing_status) on conflict(item,since) do update set state=excluded.state;end if;return new;end$$;
create trigger record_state after insert or update of listing_status on farm.equipment for each row execute function farm.record_state();
alter table farm.calendar add column reason text not null default 'Owner block';
alter table farm.bookings add column decision_note text not null default '',add column completed_on date,add column demo_milestone boolean not null default false;
create table farm.owner_notes(id uuid primary key default gen_random_uuid(),owner uuid references farm.owners on delete cascade,booking uuid references farm.bookings on delete cascade,event text not null,seen boolean not null default false,created timestamptz not null default now(),unique(booking,event));
create table farm.owner_drafts(owner uuid references farm.owners on delete cascade,slot text not null,body jsonb not null,primary key(owner,slot));
create table farm.demo_images(id uuid primary key default gen_random_uuid(),scope uuid references auth.users on delete cascade,bytes bytea not null);
create function farm.prepare_owner(f uuid) returns void language plpgsql security definer set search_path='' as $$
declare o uuid;e farm.equipment;b farm.bookings;
begin
 if exists(select from farm.business where scope=f) then return;end if;
 select x.owner into o from farm.equipment x where x.demo_scope=f and x.village='Baramati' limit 1;
 if o is null then raise exception 'Sample fleet unavailable';end if;
 insert into farm.business(scope,owner) values(f,o) on conflict do nothing;if not found then return;end if;
 update farm.equipment set created=least(created,now()-interval '94 days') where demo_scope=f;
 update farm.bookings set completed_on=ends,updated=(ends+time '17:00') at time zone 'Asia/Kolkata' where status='Completed' and item in(select id from farm.equipment where demo_scope=f);
 select * into e from farm.equipment where owner=o and category='water-pumps' limit 1;
 insert into farm.calendar(item,day,reason) values(e.id,farm.today()+2,'Maintenance') on conflict do nothing;
 select * into b from farm.bookings where item=e.id and farmer<>f limit 1;
 if found then insert into farm.bookings(item,farmer,starts,ends,status,delivery,operator,price,created,decision_note) values(e.id,b.farmer,farm.today()-3,farm.today()-3,'Declined',false,false,farm.quote(e,1,false,false),now()-interval '6 days','Equipment was scheduled for servicing.');end if;
 insert into farm.owner_notes(owner,booking,event,created) select o,bk.id,'Request received',bk.created from farm.bookings bk join farm.equipment eq on eq.id=bk.item where eq.owner=o and bk.status='Pending' on conflict do nothing;
end$$;
revoke all on function farm.prepare_owner(uuid) from public,anon,authenticated;
create function farm.owner_id() returns uuid language plpgsql stable set search_path='' as $$declare o uuid;begin
 if current_setting('farm.demo_role',true) is distinct from 'owner' then raise exception 'Owner demo required';end if;
 select owner into o from farm.business where scope=auth.uid();if o is null then raise exception 'Owner demo required';end if;return o;end$$;
create function farm.business_events() returns trigger language plpgsql set search_path='' as $$
declare b farm.bookings;o uuid;ev text;begin
 if tg_table_name='reviews' then select * into b from farm.bookings where id=new.booking;ev:='New equipment review';
 else b:=new;
 if tg_op='INSERT' then if b.status='Pending' then ev:='Request received';end if;
 elsif old.status<>b.status then ev:='Rental '||lower(b.status::text);end if;end if;
 select owner into o from farm.equipment where id=b.item;
 if ev is not null and coalesce((select notify from farm.business where owner=o),false) then insert into farm.owner_notes(owner,booking,event) values(o,b.id,ev) on conflict do nothing;
 if ev='Rental accepted' and b.starts>=farm.today() then insert into farm.owner_notes(owner,booking,event) values(o,b.id,'Upcoming handover') on conflict do nothing;end if;end if;return new;end$$;
create trigger business_booking after insert or update of status on farm.bookings for each row execute function farm.business_events();
create trigger business_review after insert on farm.reviews for each row execute function farm.business_events();
create function farm.rental_terms() returns trigger language plpgsql set search_path='' as $$declare e farm.equipment;loc farm.settings;begin
 if new.status<>'Pending' then return new;end if;select * into e from farm.equipment where id=new.item;
 if new.ends-new.starts+1<e.min_days then raise exception 'Rental is shorter than the listing minimum';end if;
 if not new.delivery and not e.pickup then raise exception 'Pickup is unavailable';end if;
 if new.delivery and e.radius is not null then select * into loc from farm.settings where farmer=new.farmer;
 if coalesce(farm.distance(e.lat,e.lng,loc.lat,loc.lng),1e10)>e.radius then raise exception 'Delivery address is outside the service radius or missing coordinates';end if;end if;return new;end$$;
create trigger demo_rental_terms before insert on farm.bookings for each row execute function farm.rental_terms();
create function public.demo_owner_workspace() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare o uuid:=farm.owner_id();begin return jsonb_build_object('today',farm.today(),
 'profile',(select to_jsonb(b)-'scope'||jsonb_build_object('name',p.full_name,'language',p.preferred_language,'business',w.name,'area',w.service_area) from farm.business b join public.profiles p on p.id=b.owner join farm.owners w on w.id=b.owner where b.owner=o),
 'categories',(select jsonb_agg(jsonb_build_object('slug',slug,'label',label) order by label) from farm.categories),
 'items',coalesce((select jsonb_agg(to_jsonb(c)-'demo_scope'||jsonb_build_object('listing_status',e.listing_status,'min_days',e.min_days,'pickup',e.pickup,'year',e.year,'state',e.state,'radius',e.radius) order by c.created desc) from farm.catalog c join farm.equipment e on e.id=c.id where c.owner=o),'[]'),
 'calendar',coalesce((select jsonb_agg(jsonb_build_object('item',d.item,'day',d.day,'reason',case when d.booking is null then d.reason when b.status='Active' then 'Rented' else 'Reserved' end)) from farm.calendar d join farm.equipment e on e.id=d.item left join farm.bookings b on b.id=d.booking where e.owner=o),'[]'),
 'bookings',coalesce((select jsonb_agg(to_jsonb(b)-'farmer'||jsonb_build_object('customer',p.full_name,'review',(select to_jsonb(r) from farm.reviews r where r.booking=b.id)) order by b.created desc) from farm.bookings b join farm.equipment e on e.id=b.item join public.profiles p on p.id=b.farmer where e.owner=o),'[]'),
 'notifications',coalesce((select jsonb_agg(to_jsonb(n)-'owner' order by created desc) from farm.owner_notes n where owner=o),'[]'),
 'states',coalesce((select jsonb_agg(to_jsonb(s) order by since) from farm.fleet_states s join farm.equipment e on e.id=s.item where e.owner=o),'[]'), 'drafts',coalesce((select jsonb_object_agg(slot,body) from farm.owner_drafts where owner=o),'{}'));end$$;
create function public.demo_asset_read(asset uuid) returns text language sql stable security definer set search_path='' as $$select encode(bytes,'base64') from farm.demo_images where id=asset and scope=auth.uid()$$;
create function public.demo_farmer_workspace(p jsonb) returns jsonb language plpgsql stable security definer set search_path='' as $$declare w jsonb:=public.farmer_workspace(p);extra jsonb;begin
 if w->'detail' <> 'null'::jsonb then select jsonb_build_object('min_days',min_days,'pickup',pickup,'radius',radius,'calendar',coalesce((select jsonb_agg(jsonb_build_object('day',d.day,'reason',case when d.booking is null then d.reason else 'Reserved' end)) from farm.calendar d where d.item=e.id and d.day>=farm.today()),'[]')) into extra from farm.equipment e where e.id=(w->'detail'->>'id')::uuid;
 w:=jsonb_set(w,'{detail}',(w->'detail')||extra);end if;return w;end$$;
create function public.demo_owner_change(action text,p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare o uuid:=farm.owner_id();f uuid:=auth.uid();e farm.equipment;b farm.bookings;s farm.status;start_day date;end_day date;d jsonb;img jsonb;i int:=0;item_id uuid;draft_slot text:=coalesce(p->>'slot','new');sim boolean:=coalesce((p->>'simulate')::boolean,false);
begin
 perform 1 from farm.business where owner=o for update;
 if action in ('listing','status','block','unblock') and nullif(p->>'id','') is not null then select * into e from farm.equipment where id=(p->>'id')::uuid and owner=o and demo_scope=f for update;if not found then raise exception 'Listing unavailable';end if;end if;
 if action='transition' then
 select bk.* into b from farm.bookings bk join farm.equipment eq on eq.id=bk.item where bk.id=(p->>'id')::uuid and eq.owner=o for update of bk;
 if not found then raise exception 'Booking unavailable';end if;s:=(p->>'status')::farm.status;
 if not ((b.status='Pending' and s in ('Accepted','Declined')) or (b.status='Accepted' and s='Active') or (b.status='Active' and s='Completed')) then raise exception 'This rental has already changed or this transition is unavailable';end if;
 select * into e from farm.equipment where id=b.item for update;
 if s='Accepted' and (not e.listed or b.starts<farm.today() or exists(select from farm.calendar where item=e.id and day between b.starts and b.ends)) then raise exception 'Cannot accept: dates conflict, have passed, or the listing is unavailable';end if;
 if s='Active' and not sim and farm.today() not between b.starts and b.ends then raise exception 'Use the demo handover to simulate the rental date';end if;
 if s='Completed' and not sim and farm.today()<b.ends then raise exception 'Use the demo return to simulate the return date';end if;
 if sim and s in ('Active','Completed') then
 update farm.business set demo_day=greatest(farm.today(),case when s='Active' then b.starts else b.ends end) where owner=o;
 perform set_config('farm.demo_day',(select demo_day::text from farm.business where owner=o),true);end if;
 update farm.bookings set status=s,updated=now(),decision_note=case when s='Declined' then left(coalesce(p->>'reason',''),500) else decision_note end,completed_on=case when s='Completed' then farm.today() end,demo_milestone=demo_milestone or sim where id=b.id;
 if coalesce((select notify from farm.settings where farmer=b.farmer),true) then insert into farm.notifications(farmer,booking,event) values(b.farmer,b.id,'Rental '||lower(s::text)||case when s='Declined' and nullif(trim(p->>'reason'),'') is not null then ' · '||left(p->>'reason',500) else '' end);end if;
 elsif action='draft' then insert into farm.owner_drafts values(o,draft_slot,p->'body') on conflict(owner,slot) do update set body=excluded.body;
 elsif action='asset' then if length(p->>'data')>1500000 or (select count(*) from farm.demo_images where scope=f)>=100 then raise exception 'Demo photo storage limit reached';end if;
 insert into farm.demo_images(scope,bytes) values(f,decode(p->>'data','base64')) returning id into item_id;
 elsif action='listing' then
 d:=p->'body';
 if e.id is not null and exists(select from farm.bookings where item=e.id and status in ('Active','Accepted')) then raise exception 'Edit this listing after its accepted and active rentals finish';end if;
 if e.id is null then
 insert into farm.equipment(owner,demo_scope,name,category,brand,model,condition,description,specs,tasks,crops,fuel,village,taluka,district,lat,lng,rate,deposit,delivery,operator,listed) values(o,f,d->>'name',d->>'category',d->>'brand',d->>'model',d->>'condition',d->>'description',d->'specs','{}','{}',d->>'fuel',d->>'village',d->>'taluka',d->>'district',nullif(d->>'lat','')::float8,nullif(d->>'lng','')::float8,(d->>'rate')::int,(d->>'deposit')::int,(d->>'delivery')::int,(d->>'operator')::int,true) returning id into item_id;
 else item_id:=e.id;end if;
 update farm.equipment set name=d->>'name',category=d->>'category',brand=d->>'brand',model=d->>'model',condition=d->>'condition',description=d->>'description',specs=d->'specs',fuel=d->>'fuel',village=d->>'village',taluka=d->>'taluka',district=d->>'district',state=d->>'state',lat=nullif(d->>'lat','')::float8,lng=nullif(d->>'lng','')::float8,rate=(d->>'rate')::int,deposit=(d->>'deposit')::int,delivery=(d->>'delivery')::int,operator=(d->>'operator')::int,year=nullif(d->>'year','')::int,min_days=(d->>'min_days')::int,pickup=(d->>'pickup')::boolean,radius=nullif(d->>'radius','')::numeric,listing_status=d->>'listing_status',listed=(d->>'listing_status'='Published') where id=item_id;
 delete from farm.images where item=item_id;
 for img in select value from jsonb_array_elements(d->'images') loop
 if img->>'src' !~ '^/images/(tractors|harvesters|rotavators|sprayers|seed-drills|water-pumps)(-detail)?\.webp$' and not exists(select from farm.demo_images where scope=f and '/api/demo-images/'||id::text=img->>'src') then raise exception 'Photo unavailable';end if;
 i:=i+1;insert into farm.images values(item_id,i,img->>'src',img->>'alt');end loop;
 if nullif(d->>'start','') is not null then start_day:=(d->>'start')::date;end_day:=(d->>'end')::date;
 if end_day is null or start_day<farm.today() or end_day<start_day or end_day-start_day>365 then raise exception 'Invalid block dates';end if;
 insert into farm.calendar(item,day,reason) select item_id,start_day+k,d->>'block_reason' from generate_series(0,end_day-start_day) k;end if;
 delete from farm.owner_drafts where owner=o and farm.owner_drafts.slot=coalesce(p->>'id','new');
 elsif action='status' then if e.id is null then raise exception 'Listing unavailable';end if;
 if exists(select from farm.bookings where item=e.id and status in ('Active','Accepted')) then raise exception 'An accepted or active rental protects this listing';end if;
 update farm.equipment set listing_status=p->>'status',listed=p->>'status'='Published' where id=e.id;
 elsif action in ('block','unblock') then start_day:=(p->>'start')::date;end_day:=(p->>'end')::date;
 if e.id is null or start_day is null or end_day is null or start_day<farm.today() or end_day<start_day or end_day-start_day>365 then raise exception 'Choose valid future dates (maximum 366 days)';end if;
 if exists(select from farm.calendar where item=e.id and day between start_day and end_day and booking is not null) then raise exception 'The range includes a reserved or active rental';end if;
 if action='block' then insert into farm.calendar(item,day,reason) select e.id,start_day+k,case when p->>'reason'='Maintenance' then 'Maintenance' else 'Owner block' end from generate_series(0,end_day-start_day) k on conflict(item,day) do update set reason=excluded.reason where farm.calendar.booking is null;
 else delete from farm.calendar where item=e.id and day between start_day and end_day and booking is null;end if;
 elsif action='read' then update farm.owner_notes set seen=true where owner=o and (p->>'id'='all' or id::text=p->>'id');
 elsif action='profile' then if least(length(trim(p->>'name')),length(trim(p->>'business')))<2 then raise exception 'Name and business must contain at least two characters';end if;
 update public.profiles set full_name=p->>'name',preferred_language=p->>'language' where id=o;
 update farm.owners set name=p->>'business',service_area=p->>'area' where id=o;
 update farm.business set description=p->>'description',email=p->>'email',phone=p->>'phone',village=p->>'village',taluka=p->>'taluka',district=p->>'district',state=p->>'state',delivery_note=p->>'delivery_note',notify=(p->>'notify')::boolean where owner=o;
 else raise exception 'Unknown owner operation';end if;return jsonb_build_object('id',item_id);
exception when unique_violation then raise exception 'This date range conflicts with an existing reservation or block';end$$;
revoke all on function public.demo_owner_workspace(),public.demo_owner_change(text,jsonb),public.demo_asset_read(uuid),public.demo_farmer_workspace(jsonb) from public,anon;
grant execute on function public.demo_owner_workspace(),public.demo_owner_change(text,jsonb),public.demo_asset_read(uuid),public.demo_farmer_workspace(jsonb) to authenticated;
