-- Incremental: the room editor (lights, colours and positions of a room),
-- the curators' review of works sent by artists, and artists' own profiles.
-- No data is changed; rooms without lights keep the original lighting.

-- Lights and colours of each room. Mirrors validateRoomScene in the app.
create function desvio_private.validate_room_scene(s jsonb) returns void language plpgsql set search_path='' as $$
declare room jsonb; l jsonb; p jsonb; k text; n integer; begin
 for room in select value from jsonb_array_elements(s->'rooms') loop
  if room ? 'lights' then
   if jsonb_typeof(room->'lights') is distinct from 'array' then raise exception 'Luzes inválidas.'; end if;
   if jsonb_array_length(room->'lights')>8 then raise exception 'Use no máximo 8 luzes por sala.'; end if;
   select count(*) into n from jsonb_array_elements(room->'lights') x where (x.value->>'castShadow')::boolean is true;
   if n>2 then raise exception 'No máximo 2 luzes da sala podem fazer sombra.'; end if;
   for l in select value from jsonb_array_elements(room->'lights') loop
    if coalesce(l->>'id','')='' or l->>'kind' not in ('spot','point') then raise exception 'Tipo de luz inválido.'; end if;
    if coalesce(l->>'color','') !~ '^#[0-9a-fA-F]{6}$' then raise exception 'Cor de luz inválida.'; end if;
    if jsonb_typeof(l->'intensity')<>'number' or (l->>'intensity')::numeric not between 0 and 60 then raise exception 'Intensidade da luz entre 0 e 60.'; end if;
    if jsonb_typeof(l->'distance')<>'number' or (l->>'distance')::numeric not between 1 and 20 then raise exception 'Alcance da luz entre 1 e 20 m.'; end if;
    foreach k in array array['position','target'] loop
     p=l->k;
     if k='target' and p is null then continue; end if;
     if jsonb_typeof(p) is distinct from 'array' or jsonb_array_length(p)<>3
      or exists(select 1 from jsonb_array_elements(p) v where jsonb_typeof(v.value)<>'number')
      or abs((p->>0)::numeric)>4.9 or (p->>1)::numeric not between 0 and 4 or abs((p->>2)::numeric)>5.9
     then raise exception 'Mantenha as luzes dentro da sala.'; end if;
    end loop;
    if l->>'kind'='spot' then
     if jsonb_typeof(l->'angle')<>'number' or degrees((l->>'angle')::numeric)::numeric not between 4.5 and 80.5 then raise exception 'Abertura do foco entre 5° e 80°.'; end if;
     if l ? 'penumbra' and (jsonb_typeof(l->'penumbra')<>'number' or (l->>'penumbra')::numeric not between 0 and 1) then raise exception 'Suavidade do foco entre 0 e 1.'; end if;
    end if;
   end loop;
  end if;
  if room ? 'ambience' then
   if coalesce(room->'ambience'->>'wallColor','') !~ '^#[0-9a-fA-F]{6}$' or coalesce(room->'ambience'->>'floorColor','') !~ '^#[0-9a-fA-F]{6}$' then raise exception 'Cor de parede ou piso inválida.'; end if;
   if jsonb_typeof(room->'ambience'->'ambient')<>'number' or (room->'ambience'->>'ambient')::numeric not between 0 and 2 then raise exception 'Luz geral entre 0 e 2.'; end if;
  end if;
 end loop;
 for p in select value from jsonb_array_elements(s->'records') loop
  if p ? 'reviewNote' and (jsonb_typeof(p->'reviewNote')<>'string' or length(p->>'reviewNote')>2000) then raise exception 'Comentário da curadoria inválido.'; end if;
 end loop;
end $$;
revoke all on function desvio_private.validate_room_scene(jsonb) from public;

create or replace function desvio_private.commit_edit(c public.desvio_collections, s jsonb, event text) returns jsonb language plpgsql set search_path='' as $$
begin
 perform desvio_private.validate_snapshot(s);
 perform desvio_private.validate_room_scene(s);
 perform desvio_private.write_version(c.draft_version,s);
 perform desvio_private.sync_public(c.id,s);
 update public.desvio_collections set revision=revision+1 where id=c.id;
 insert into public.desvio_editorial_events(collection_id,user_id,operation,revision) values(c.id,auth.uid(),event,c.revision+1);
 return public.desvio_load_collection();
end $$;

-- Lights, colours and the positions of the works of one room. `allowed`
-- limits it to these rooms (artists); null means every room.
create function desvio_private.apply_room_layout(s jsonb, payload jsonb, allowed text[]) returns jsonb language plpgsql set search_path='' as $$
declare rid text; change jsonb; current jsonb; begin
 rid=payload->>'roomId';
 if not exists(select 1 from jsonb_array_elements(s->'rooms') where value->>'id'=rid) then raise exception 'Sala inexistente.'; end if;
 if allowed is not null and not (rid=any(allowed)) then raise exception 'Esta sala não está vinculada a você.' using errcode='42501'; end if;
 if jsonb_typeof(payload->'lights') is distinct from 'array' or jsonb_typeof(payload->'ambience') is distinct from 'object' or jsonb_typeof(payload->'placements') is distinct from 'array' then raise exception 'Montagem incompleta.'; end if;
 s=jsonb_set(s,'{rooms}',(select jsonb_agg(case when value->>'id'=rid then value||jsonb_build_object('lights',payload->'lights','ambience',payload->'ambience') else value end) from jsonb_array_elements(s->'rooms')));
 for change in select value from jsonb_array_elements(payload->'placements') loop
  select value into current from jsonb_array_elements(s->'placements') where value->>'id'=change->>'id';
  if current is null or current->>'roomId'<>rid then raise exception 'Só dá para mover obras desta sala.'; end if;
  s=jsonb_set(s,'{placements}',(select jsonb_agg(case when value->>'id'=change->>'id' then value||jsonb_strip_nulls(jsonb_build_object(
    'slotId',change->'slotId','position',change->'position','rotation',change->'rotation','scale',change->'scale','presentation',change->'presentation')) else value end)
   from jsonb_array_elements(s->'placements')));
 end loop;
 if exists(select 1 from jsonb_array_elements(s->'placements') where value->>'roomId'=rid group by value->>'slotId' having count(*)>1) then raise exception 'Duas obras na mesma posição.'; end if;
 return s;
end $$;
revoke all on function desvio_private.apply_room_layout(jsonb,jsonb,text[]) from public;

create or replace function desvio_private.edit_collection(operation text,payload jsonb,expected_revision bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare c public.desvio_collections; s jsonb; x jsonb; a jsonb; old_order integer; target_id text; st text; note text; begin
 if auth.uid() is null or not desvio_private.is_editor() then raise exception 'Sem permissão de curadoria.' using errcode='42501'; end if;
 c=desvio_private.lock_collection(expected_revision);
 s=coalesce(desvio_private.snapshot(c.draft_version),desvio_private.empty_snapshot());
 case operation
 when 'save_record' then
  target_id=payload->'record'->>'id';
  st=coalesce(payload->'record'->>'status','draft');
  if st not in ('draft','published','archived') then st='draft'; end if;
  x=jsonb_set(payload->'record','{status}',to_jsonb(st));
  if st='published' then x=x-'reviewRequested'-'reviewNote'; end if;
  s=desvio_private.put_work(s,x,payload->'media',payload->'placement');
 when 'set_record_status' then
  target_id=payload->>'id';
  st=payload->>'status';
  if st is null or st not in ('draft','published','archived') then raise exception 'Status inválido.'; end if;
  if not exists(select 1 from jsonb_array_elements(s->'records') where value->>'id'=target_id) then raise exception 'Obra inexistente.'; end if;
  s=jsonb_set(s,'{records}',(select jsonb_agg(case when value->>'id'=target_id then case when st='published' then jsonb_set(value,'{status}',to_jsonb(st))-'reviewRequested' else jsonb_set(value,'{status}',to_jsonb(st)) end else value end) from jsonb_array_elements(s->'records')));
 -- The curators' answer to a work an artist sent.
 when 'review_record' then
  target_id=payload->>'id';
  note=trim(coalesce(payload->>'note',''));
  if not exists(select 1 from jsonb_array_elements(s->'records') where value->>'id'=target_id) then raise exception 'Obra inexistente.'; end if;
  if payload->>'decision'='approve' then
   x='{"status":"published"}'::jsonb;
  elsif payload->>'decision'='return' then
   if note='' then raise exception 'Explique o que precisa mudar antes de devolver a obra.'; end if;
   if length(note)>2000 then raise exception 'Comentário longo demais.'; end if;
   x=jsonb_build_object('status','draft','reviewNote',note);
  else raise exception 'Decisão inválida.';
  end if;
  s=jsonb_set(s,'{records}',(select jsonb_agg(case when value->>'id'=target_id then (value-'reviewRequested'-'reviewNote')||x else value end) from jsonb_array_elements(s->'records')));
 when 'save_room_layout' then s=desvio_private.apply_room_layout(s,payload,null);
 when 'delete_record' then s=desvio_private.drop_work(s,payload->>'id');
 when 'swap_placements' then s=desvio_private.swap_placements(s,payload->>'firstId',payload->>'secondId',null);
 when 'delete_artist' then
  if exists(select 1 from jsonb_array_elements(s->'records') r, jsonb_array_elements(r.value->'credits') cr where cr.value->>'artistId'=payload->>'id') then raise exception 'Remova os créditos desta pessoa artista nas obras antes de excluí-la.'; end if;
  if exists(select 1 from jsonb_array_elements(s->'rooms') where coalesce(value->'artistIds','[]') ? (payload->>'id')) then raise exception 'Desvincule esta pessoa artista das salas antes de excluí-la.'; end if;
  s=desvio_private.without_item(s,'artists','id',payload->>'id');
  delete from public.desvio_artist_accounts where artist_id=(payload->>'id')::uuid;
 when 'save_artist' then s=desvio_private.put_item(s,'artists','id',payload);
 -- The on-air state is changed only by publish/archive, never by editing the texts.
 when 'save_exhibition' then
  if jsonb_typeof(payload) is distinct from 'object' then raise exception 'Exposição incompleta.'; end if;
  s=jsonb_set(s,'{exhibition}',payload||jsonb_build_object('status',s->'exhibition'->'status'));
 when 'save_room' then
  select (value->>'order')::integer into old_order from jsonb_array_elements(s->'rooms') where value->>'id'=payload->>'id';
  s=desvio_private.put_item(s,'rooms','id',jsonb_set(payload,'{order}',to_jsonb(coalesce(old_order,jsonb_array_length(s->'rooms')))));
 when 'delete_room' then
  if exists(select 1 from jsonb_array_elements(s->'placements') where value->>'roomId'=payload->>'id') then raise exception 'Mova as obras antes de excluir a sala.'; end if;
  select (value->>'order')::int into old_order from jsonb_array_elements(s->'rooms') where value->>'id'=payload->>'id';
  if old_order is null then raise exception 'Sala inexistente.'; end if;
  s=jsonb_set(s,'{rooms}',coalesce((select jsonb_agg(jsonb_set(value,'{order}',to_jsonb((value->>'order')::int-case when (value->>'order')::int>old_order then 1 else 0 end))) from jsonb_array_elements(s->'rooms') where value->>'id'<>payload->>'id'),'[]'));
  s=jsonb_set(s,'{placements}',coalesce((select jsonb_agg(case when (select (value->>'order')::int from jsonb_array_elements(s->'rooms') where value->>'id'=p->>'roomId')>=old_order then jsonb_set(p,'{position,2}',to_jsonb((p->'position'->>2)::numeric+12)) else p end) from jsonb_array_elements(s->'placements') p),'[]'));
 when 'reorder_rooms' then
  if jsonb_array_length(payload->'ids')<>jsonb_array_length(s->'rooms') or (select count(distinct value) from jsonb_array_elements_text(payload->'ids'))<>jsonb_array_length(s->'rooms') or exists(select 1 from jsonb_array_elements_text(payload->'ids') i where not exists(select 1 from jsonb_array_elements(s->'rooms') r where r->>'id'=i)) then raise exception 'Ordem inválida.'; end if;
  a='[]';
  for x in select jsonb_build_object('id',value,'order',ordinality-1) from jsonb_array_elements_text(payload->'ids') with ordinality loop
   select (value->>'order')::int into old_order from jsonb_array_elements(s->'rooms') where value->>'id'=x->>'id';
   a=a||jsonb_build_array((select jsonb_set(value,'{order}',x->'order') from jsonb_array_elements(s->'rooms') where value->>'id'=x->>'id'));
   s=jsonb_set(s,'{placements}',coalesce((select jsonb_agg(case when p->>'roomId'=x->>'id' then jsonb_set(p,'{position,2}',to_jsonb((p->'position'->>2)::numeric+(old_order-(x->>'order')::int)*12)) else p end) from jsonb_array_elements(s->'placements') p),'[]'));
  end loop;
  s=jsonb_set(s,'{rooms}',a);
 when 'initialize' then
  if jsonb_array_length(s->'records')>0 then raise exception 'O acervo já contém obras.'; end if;
  s=payload;
 when 'publish' then s=jsonb_set(s,'{exhibition,status}','"published"');
 when 'archive' then s=jsonb_set(s,'{exhibition,status}','"archived"');
 else raise exception 'Operação desconhecida.';
 end case;
 if operation in ('save_record','set_record_status','review_record') then perform desvio_private.validate_live_record(s,target_id); end if;
 return desvio_private.commit_edit(c,s,operation);
end $$;

create or replace function desvio_private.artist_edit(operation text,payload jsonb,expected_revision bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare c public.desvio_collections; s jsonb; aid uuid; mine text[]; target_id text; old jsonb; room jsonb; begin
 aid=desvio_private.current_artist();
 if auth.uid() is null or aid is null then raise exception 'Sem permissão de artista.' using errcode='42501'; end if;
 c=desvio_private.lock_collection(expected_revision);
 s=coalesce(desvio_private.snapshot(c.draft_version),desvio_private.empty_snapshot());
 select coalesce(array_agg(value->>'id'),'{}') into mine from jsonb_array_elements(s->'rooms') where coalesce(value->'artistIds','[]'::jsonb) ? aid::text;
 case operation
 -- Only the descriptive fields and capacity; membership and order stay with the curators.
 when 'save_room' then
  select value into room from jsonb_array_elements(s->'rooms') where value->>'id'=payload->>'id';
  if room is null or not (room->>'id'=any(mine)) then raise exception 'Esta sala não está vinculada a você.' using errcode='42501'; end if;
  room=room||jsonb_strip_nulls(jsonb_build_object('name',payload->'name','subtitle',payload->'subtitle','wallSlots',payload->'wallSlots','pedestalSlots',payload->'pedestalSlots'));
  s=jsonb_set(s,'{rooms}',(select jsonb_agg(case when value->>'id'=room->>'id' then room else value end) from jsonb_array_elements(s->'rooms')));
 when 'save_record' then
  target_id=payload->'record'->>'id';
  if payload->'media'->>'recordId' is distinct from target_id or payload->'placement'->>'recordId' is distinct from target_id then raise exception 'Vínculos da obra inválidos.'; end if;
  if not (payload->'placement'->>'roomId'=any(mine)) then raise exception 'Escolha uma das suas salas.' using errcode='42501'; end if;
  select value into old from jsonb_array_elements(s->'placements') where value->>'recordId'=target_id;
  if old is not null and not (old->>'roomId'=any(mine)) then raise exception 'Esta obra não está nas suas salas.' using errcode='42501'; end if;
  if old is null and exists(select 1 from jsonb_array_elements(s->'records') where value->>'id'=target_id) then raise exception 'Esta obra não está nas suas salas.' using errcode='42501'; end if;
  -- Resubmitting answers the curators' comment, so it goes away.
  s=desvio_private.put_work(s,(jsonb_set(payload->'record','{status}','"draft"')-'reviewNote')||'{"reviewRequested":true}'::jsonb,payload->'media',payload->'placement');
 when 'delete_record' then
  target_id=payload->>'id';
  select value into old from jsonb_array_elements(s->'placements') where value->>'recordId'=target_id;
  if old is null or not (old->>'roomId'=any(mine)) then raise exception 'Esta obra não está nas suas salas.' using errcode='42501'; end if;
  if (select value->>'status' from jsonb_array_elements(s->'records') where value->>'id'=target_id)<>'draft' then raise exception 'Só obras em rascunho podem ser excluídas. Peça à curadoria para despublicar.'; end if;
  s=desvio_private.drop_work(s,target_id);
 when 'swap_placements' then s=desvio_private.swap_placements(s,payload->>'firstId',payload->>'secondId',mine);
 -- Arranging a room does not change the works' status: it goes live directly,
 -- like the room's name and capacity.
 when 'save_room_layout' then
  if not (payload->>'roomId'=any(mine)) then raise exception 'Esta sala não está vinculada a você.' using errcode='42501'; end if;
  s=desvio_private.apply_room_layout(s,payload,mine);
 -- The artist's own text and photo; the name stays with the curators.
 when 'save_profile' then
  if not exists(select 1 from jsonb_array_elements(s->'artists') where value->>'id'=aid::text) then raise exception 'Perfil inexistente.'; end if;
  s=jsonb_set(s,'{artists}',(select jsonb_agg(case when value->>'id'=aid::text then
    (value-'photo')||jsonb_build_object('location',coalesce(payload->>'location',''),'bio',coalesce(payload->>'bio',''),'source',coalesce(payload->>'source',''))
    ||case when jsonb_typeof(payload->'photo')='object' then jsonb_build_object('photo',payload->'photo') else '{}'::jsonb end
   else value end) from jsonb_array_elements(s->'artists')));
 else raise exception 'Operação não permitida para artistas.' using errcode='42501';
 end case;
 return desvio_private.commit_edit(c,s,'artist:'||operation);
end $$;
notify pgrst,'reload schema';
