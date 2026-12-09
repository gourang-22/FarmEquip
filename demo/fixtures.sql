create table farm.demo_sessions(id uuid primary key, expires timestamptz not null);
create index demo_expiry on farm.demo_sessions(expires);
create table farm.demo_actors(session uuid references farm.demo_sessions on delete cascade,actor uuid primary key references auth.users on delete cascade);
create function farm.clear_expired_demo() returns void language plpgsql set search_path='' as $$
declare expired uuid; actors uuid[];
begin
 select id into expired from farm.demo_sessions where expires<now() order by expires limit 1 for update skip locked;
 if not found then return;end if;
 select array_agg(actor) into actors from farm.demo_actors where session=expired;
 delete from farm.bookings where item in (select id from farm.equipment where demo_scope=expired);
 delete from farm.equipment where demo_scope=expired;
 delete from auth.users where id=any(actors);
 delete from farm.demo_sessions where id=expired;
end$$;
revoke all on function farm.clear_expired_demo() from public,anon,authenticated;
create function farm.init_demo(f uuid,expires_at timestamptz) returns void language plpgsql security definer set search_path='' as $$
declare
 names text[]:=array['Mahindra 575 DI','Swaraj 963 FE','Sonalika DI 750','John Deere 5050D','Massey Ferguson 1035','New Holland 3630'];
 cats text[]:=array['tractors','harvesters','rotavators','sprayers','seed-drills','water-pumps'];
 labels text[]:=array['Tractor','Combine harvester','Rotary tiller','Boom sprayer','Seed drill','Irrigation pump'];
 villages text[]:=array['Baramati','Malegaon Budruk','Katewadi','Morgaon','Someshwarnagar','Supa'];
 lats numeric[]:=array[18.151,18.149,18.118,18.276,18.132,18.299];lngs numeric[]:=array[74.578,74.485,74.672,74.321,74.290,74.378];
 owner_names text[]:=array['Nira Farm Services','Harvest Circle','Sahyadri Implements','Green Acre Hire','Bhima Farm Tools','Deccan Field Co-op'];
 other_brands text[]:=array['Fieldcraft','Deccan','AgriLine','Sahyadri','TerraField','Nira'];
 owners uuid[]:='{}';oid uuid;eid uuid;bid uuid; reviewer uuid:=gen_random_uuid();k int;v int;e farm.equipment;cat text;brand text;model text; spec jsonb;rate int;start_day date;st farm.status;
begin
 perform pg_advisory_xact_lock(hashtext(f::text));if exists(select from farm.demo_sessions where id=f) then return;end if;
 perform farm.clear_expired_demo();
 insert into farm.demo_sessions values(f,expires_at);
 insert into auth.users values(f,'farmer@example.test','{"full_name":"Demo farmer","role":"farmer"}'),(reviewer,null,'{"full_name":"Sample renter","role":"farmer"}');
 insert into farm.demo_actors values(f,f),(f,reviewer);
 insert into farm.settings(farmer,village,taluka,district,state,lat,lng,crops) values(f,'Baramati','Baramati','Pune','Maharashtra',lats[1],lngs[1],'Sugarcane, wheat');
 for v in 1..6 loop
 oid:=gen_random_uuid();owners:=array_append(owners,oid);insert into auth.users values(oid,null,jsonb_build_object('full_name',owner_names[v],'role','owner'));
 insert into farm.demo_actors values(f,oid);
 insert into farm.owners values(oid,owner_names[v],villages[v],v%2=1);end loop;
 for k in 1..6 loop for v in 1..6 loop
 cat:=cats[k];brand:=case when k=1 then split_part(names[v],' ',1) else other_brands[v] end;
 model:=case when k=1 then substr(names[v],length(brand)+2) else (array['T','HC','RT','BS','SD','WP'])[k]||'-'||(100+v*15) end;
 spec:=case k when 1 then jsonb_build_object('Power',(35+v*3)||' hp','Drive',case when v%2=0 then '4WD' else '2WD' end)
 when 2 then jsonb_build_object('Header width',(2+v*.2)||' m','Threshing','Axial flow')
 when 3 then jsonb_build_object('Working width',(1.2+v*.1)||' m','Blades',24+v*6)
 when 4 then jsonb_build_object('Tank capacity',(200+100*v)||' L','Boom width',(5+v)||' m')
 when 5 then jsonb_build_object('Rows',5+v,'Seed metering','Fluted roller') else jsonb_build_object('Outlet',(40+v*5)||' mm','Power',(3+v)||' hp') end;
 rate:=((array[1800,5500,850,650,700,400])[k]+v*75)*100;
 insert into farm.equipment(owner,category,name,brand,model,description,condition,village,taluka,district,lat,lng,specs,tasks,crops,accessories,fuel,rate,delivery,operator,deposit,listed,demo_scope,created)
 values(owners[v],cat,case when k=1 then names[v] else brand||' '||labels[k] end,brand,model,
 labels[k]||' available for seasonal field work around '||villages[v]||'.',case when v%3=0 then 'Good' else 'Excellent' end,
 villages[v],'Baramati','Pune',lats[v],lngs[v],spec,array[(array['Field preparation','Grain harvesting','Seedbed preparation','Crop spraying','Row sowing','Field irrigation'])[k]],array['Wheat','Maize'],
 case when k=6 then array['Suction hose'] else array['Standard operating kit'] end,'Farmer supplies fuel',rate,case when v%3<>0 then 35000 end,case when k in (1,2,4) then 50000 end,case when k<3 then 100000 else 0 end,true,f,now()-((v+k)||' days')::interval) returning * into e;
 eid:=e.id;
 insert into farm.images values(eid,1,'/images/'||cat||'.webp',labels[k]||' category photograph'),(eid,2,'/images/'||cat||'-detail.webp','Detail crop of the category photograph');
 insert into farm.calendar values(eid,farm.today()+9+v,null);
 insert into farm.bookings(item,farmer,starts,ends,status,delivery,operator,price,created) values(eid,reviewer,farm.today()-40,farm.today()-40,'Completed',false,false,farm.quote(e,1,false,false),now()-interval '41 days') returning id into bid;
 insert into farm.reviews values(bid,case when v%3=0 then 4 else 5 end,'The equipment was ready for the agreed field work.',now()-interval '39 days');
 if v=1 and k<=5 then
 st:=(array['Completed','Accepted','Pending','Active','Cancelled']::farm.status[])[k];start_day:=farm.today()+(array[-8,4,7,0,-4])[k];
 insert into farm.bookings(item,farmer,starts,ends,status,delivery,operator,price,created) values(eid,f,start_day,start_day+1,st,false,false,farm.quote(e,2,false,false),now()-(8-k)*interval '1 day') returning id into bid;
 insert into farm.notifications(farmer,booking,event,created) values(f,bid,'Sample rental · '||st,now()-(8-k)*interval '1 day');
 end if;
 if v=1 and k in (1,3) then insert into farm.selections values(f,eid,'saved',now());end if;
 end loop;end loop;
end$$;
revoke all on function farm.init_demo(uuid,timestamptz) from public,anon,authenticated;
