begin;
create function public.farmer_workspace(p jsonb default '{}') returns jsonb language plpgsql stable security definer set search_path='' as $$
declare f uuid:=farm.farmer_id(); profile jsonb;selected jsonb;bs jsonb;notes jsonb;detail jsonb;nearby jsonb;loc farm.settings; reviews jsonb;
begin
 select * into loc from farm.settings where farmer=f;
 select jsonb_build_object('name',pr.full_name,'language',pr.preferred_language,'email',u.email)||coalesce(to_jsonb(loc)-'farmer','{}') into profile from public.profiles pr join auth.users u on u.id=pr.id where pr.id=f;
 select coalesce(jsonb_agg(jsonb_build_object('kind',s.kind,'item',to_jsonb(e)-'demo_scope'||jsonb_build_object('distance',farm.distance(loc.lat,loc.lng,e.lat,e.lng),'available',not exists(select from farm.calendar where item=e.id and day=farm.today())),'created',s.created) order by s.created desc),'[]') into selected from farm.selections s join farm.catalog e on e.id=s.item where s.farmer=f and e.listed;
 select coalesce(jsonb_agg(to_jsonb(b)-'farmer'||jsonb_build_object('equipment',jsonb_build_object('id',e.id,'name',e.name,'owner_name',e.owner_name,'images',e.images,'category',e.category),'review',(select to_jsonb(r) from farm.reviews r where r.booking=b.id)) order by b.created desc),'[]') into bs from farm.bookings b join farm.catalog e on e.id=b.item where b.farmer=f;
 select coalesce(jsonb_agg(to_jsonb(n)-'farmer' order by created desc),'[]') into notes from farm.notifications n where farmer=f;
 if nullif(p->>'id','') is not null then
 select to_jsonb(e)-'demo_scope'||jsonb_build_object('distance',farm.distance(loc.lat,loc.lng,e.lat,e.lng),'calendar',coalesce((select jsonb_agg(jsonb_build_object('day',day,'reason',case when booking is null then 'Owner block' else 'Reserved' end) order by day) from farm.calendar where item=e.id and day>=farm.today()),'[]'),
 'reviews',coalesce((select jsonb_agg(jsonb_build_object('rating',r.rating,'body',r.body,'created',r.created) order by r.created desc) from farm.reviews r join farm.bookings b on b.id=r.booking where b.item=e.id),'[]'),
 'owner_completed',(select count(*) from farm.bookings b join farm.equipment x on x.id=b.item where b.status='Completed' and x.owner=e.owner),
 'owner_rating',(select round(avg(r.rating),1) from farm.reviews r join farm.bookings b on b.id=r.booking join farm.equipment x on x.id=b.item where x.owner=e.owner))
 into detail from farm.catalog e where e.id=(p->>'id')::uuid and e.listed and (e.demo_scope is null or e.demo_scope=f);
 end if;
 nearby:=case when loc.lat is not null then farm.find(f,'{"sort":"nearby","km":"50"}') when nullif(loc.village,'') is not null then farm.find(f,jsonb_build_object('location',loc.village,'sort','nearby')) else '{"count":0,"items":[]}'::jsonb end;
 return jsonb_build_object('profile',profile,'selected',selected,'bookings',bs,'notifications',notes,'detail',detail,'nearby',nearby,'today',farm.today(),'categories',(select jsonb_agg(jsonb_build_object('slug',slug,'label',label) order by label) from farm.categories),
 'results',case when p ? 'search' then farm.find(f,p->'search') else '{"count":0,"items":[]}'::jsonb end,
 'comparison_calendar',coalesce((select jsonb_agg(jsonb_build_object('item',d.item,'day',d.day)) from farm.calendar d join farm.selections s on s.item=d.item and s.farmer=f and s.kind='compare' where d.day>=farm.today()),'[]'));
end$$;
create function public.farmer_change(action text,p jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare f uuid:=farm.farmer_id(); e farm.equipment; b farm.bookings; k text;from_day date;to_day date;d boolean;o boolean;price jsonb;bid uuid;note text;
begin
 perform 1 from public.profiles where id=f for update;
 if action in ('saved','compare','viewed','request') then
 select * into e from farm.equipment where id=(p->>'id')::uuid and listed and (demo_scope is null or demo_scope=f) for share;
 if not found then raise exception 'Listing unavailable';end if;
 end if;
 if action in ('saved','compare','viewed') then
 if coalesce((p->>'on')::boolean,true) then
 if action='compare' and not exists(select from farm.selections where farmer=f and item=e.id and kind='compare') and (select count(*) from farm.selections where farmer=f and kind='compare')>=3 then raise exception 'Compare up to three listings';end if;
 insert into farm.selections values(f,e.id,action,now()) on conflict(farmer,item,kind) do update set created=now();
 else delete from farm.selections where farmer=f and item=e.id and kind=action;end if;
 elsif action='clear_compare' then delete from farm.selections where farmer=f and kind='compare';
 elsif action='request' then
 from_day:=(p->>'start')::date;to_day:=(p->>'end')::date;
 if from_day is null or to_day is null or from_day<farm.today() or to_day<from_day or to_day-from_day>=366 then raise exception 'Choose a valid future rental of up to 366 days';end if;
 if exists(select from farm.calendar where item=e.id and day between from_day and to_day) then raise exception 'Selected dates are unavailable';end if;
 d:=coalesce((p->>'delivery')::boolean,false);o:=coalesce((p->>'operator')::boolean,false);
 if (d and e.delivery is null) or (o and e.operator is null) then raise exception 'Selected service is unavailable';end if;
 price:=farm.quote(e,to_day-from_day+1,d,o);
 if p ? 'estimate' and (p->>'estimate')::bigint<>(price->>'total')::bigint then raise exception 'Pricing changed. Review the current estimate';end if;
 insert into farm.bookings(item,farmer,starts,ends,delivery,operator,notes,price) values(e.id,f,from_day,to_day,d,o,coalesce(p->>'notes',''),price) returning id into bid;note:='Request submitted';
 elsif action in ('cancel','review','delete_review') then
 select * into b from farm.bookings where id=(p->>'id')::uuid and farmer=f for update;if not found then raise exception 'Booking unavailable';end if;bid:=b.id;
 if action='cancel' then if b.status<>'Pending' then raise exception 'Only pending requests can be cancelled';end if;
 update farm.bookings set status='Cancelled',updated=now() where id=bid;note:='Request cancelled';
 else
 if b.status<>'Completed' then raise exception 'A completed rental is required';end if;
 if action='delete_review' then delete from farm.reviews where booking=bid;
 elsif coalesce((p->>'edit')::boolean,false) then update farm.reviews set rating=(p->>'rating')::int,body=coalesce(p->>'body','') where booking=bid;if not found then raise exception 'Review unavailable';end if;
 else insert into farm.reviews(booking,rating,body) values(bid,(p->>'rating')::int,coalesce(p->>'body',''));end if;end if;
 elsif action='read' then update farm.notifications set seen=true where farmer=f and (p->>'id'='all' or id::text=p->>'id');
 elsif action='profile' then
 if length(coalesce(p->>'name','')) not between 2 and 100 or p->>'language' not in ('en','hi','mr') then raise exception 'Check name and language';end if;
 if length(coalesce(p->>'phone',''))>24 or length(coalesce(p->>'crops',''))>300 or greatest(length(p->>'village'),length(p->>'taluka'),length(p->>'district'),length(p->>'state'))>120 then raise exception 'Profile field too long';end if;
 update public.profiles set full_name=trim(p->>'name'),preferred_language=p->>'language' where id=f;
 insert into farm.settings(farmer,village,taluka,district,state,lat,lng,phone,hectares,crops,notify) values(f,trim(coalesce(p->>'village','')),trim(coalesce(p->>'taluka','')),trim(coalesce(p->>'district','')),trim(coalesce(p->>'state','')),nullif(p->>'lat','')::float8,nullif(p->>'lng','')::float8,coalesce(p->>'phone',''),nullif(p->>'hectares','')::numeric,coalesce(p->>'crops',''),coalesce((p->>'notify')::boolean,true))
 on conflict(farmer) do update set village=excluded.village,taluka=excluded.taluka,district=excluded.district,state=excluded.state,lat=excluded.lat,lng=excluded.lng,phone=excluded.phone,hectares=excluded.hectares,crops=excluded.crops,notify=excluded.notify;
 else raise exception 'Unknown farmer operation';end if;
 if note is not null and coalesce((select notify from farm.settings where farmer=f),true) then insert into farm.notifications(farmer,booking,event) values(f,bid,note);end if;
 return jsonb_build_object('booking',bid);
exception when unique_violation then raise exception 'This request or review already exists';end$$;
revoke all on function public.farmer_workspace(jsonb), public.farmer_change(text,jsonb) from public,anon;
grant execute on function public.farmer_workspace(jsonb), public.farmer_change(text,jsonb) to authenticated;
commit;
