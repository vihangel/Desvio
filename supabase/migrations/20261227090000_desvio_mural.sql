-- Incremental: the wall where visitors leave their name. Depends on
-- desvio_chat (the hash of the network). No existing data is changed.
-- Visitors only reach it through the functions. A name is seen by everyone
-- after the curators approve it in the admin, under "Mural".

create table public.desvio_signatures (
 id uuid primary key default gen_random_uuid(),
 name text not null check (length(name) between 1 and 40),
 -- The name without accents or capitals, to find who already signed.
 folded text not null,
 -- Hash of a secret kept in the browser of whoever signed, to take it off.
 owner text not null unique,
 -- Hash of the network address, kept for a day, against floods.
 origin text,
 status text not null default 'pending' check (status in ('pending','shown','hidden')),
 created_at timestamptz not null default now()
);
create index desvio_signatures_folded on public.desvio_signatures(folded,created_at);
create index desvio_signatures_shown on public.desvio_signatures(status,created_at desc);
create index desvio_signatures_origin on public.desvio_signatures(origin,created_at) where origin is not null;
alter table public.desvio_signatures enable row level security;
revoke all on public.desvio_signatures from anon, authenticated;

create function desvio_private.mural_owner(secret text) returns text language plpgsql immutable set search_path='' as $$
begin
 if secret is null or secret !~ '^[0-9a-f]{48}$' then raise exception 'Assinatura inválida.'; end if;
 return encode(sha256(convert_to(secret,'UTF8')),'hex');
end $$;
revoke all on function desvio_private.mural_owner(text) from public;

create function public.desvio_mural_read(secret text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare who text=desvio_private.mural_owner(secret); begin
 return jsonb_build_object(
  'signatures',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'at',s.created_at) order by s.created_at desc)
   from (select * from public.desvio_signatures where status='shown' order by created_at desc limit 300) s),'[]'),
  'total',(select count(*) from public.desvio_signatures where status='shown'),
  'mine',(select jsonb_build_object('id',s.id,'name',s.name,'at',s.created_at,'status',s.status) from public.desvio_signatures s where s.owner=who));
end $$;
revoke all on function public.desvio_mural_read(text) from public;
grant execute on function public.desvio_mural_read(text) to anon, authenticated;

create function public.desvio_mural_sign(secret text, signature text, another boolean) returns jsonb language plpgsql security definer set search_path='' as $$
declare who text=desvio_private.mural_owner(secret); network text; said text; fold text; first public.desvio_signatures; begin
 said=trim(regexp_replace(regexp_replace(coalesce(signature,''),'[\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]','','g'),'[\u0001-\u0020\u007f-\u00a0\u2028\u2029]+',' ','g'));
 if length(said) not between 1 and 40 then raise exception 'Escreva um nome de até 40 letras.'; end if;
 fold=lower(regexp_replace(normalize(said,NFD),'[\u0300-\u036f]','','g'));
 -- One at a time, so two people cannot be the first with the same name.
 perform pg_advisory_xact_lock(hashtextextended('desvio_mural',0));
 update public.desvio_signatures set origin=null where origin is not null and created_at<now()-interval '1 day';
 if exists(select 1 from public.desvio_signatures where owner=who) then return public.desvio_mural_read(secret); end if;
 select * into first from public.desvio_signatures where folded=fold and status<>'hidden' order by created_at limit 1;
 if first.id is not null and not coalesce(another,false) then
  return jsonb_build_object('known',jsonb_build_object('name',first.name,'at',first.created_at));
 end if;
 network=desvio_private.chat_origin();
 -- A whole class may sign from the same school.
 if (select count(*) from public.desvio_signatures where origin=network)>=60
  or (select count(*) from public.desvio_signatures where status='pending')>=2000
 then return '{"error":"slow"}'; end if;
 insert into public.desvio_signatures(name,folded,owner,origin) values(said,fold,who,network);
 return public.desvio_mural_read(secret);
end $$;
revoke all on function public.desvio_mural_sign(text,text,boolean) from public;
grant execute on function public.desvio_mural_sign(text,text,boolean) to anon, authenticated;

create function public.desvio_mural_erase(secret text) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 delete from public.desvio_signatures where owner=desvio_private.mural_owner(secret);
 return public.desvio_mural_read(secret);
end $$;
revoke all on function public.desvio_mural_erase(text) from public;
grant execute on function public.desvio_mural_erase(text) to anon, authenticated;

create function desvio_private.mural_review() returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not desvio_private.is_editor() then raise exception 'Sem permissão de curadoria.' using errcode='42501'; end if;
 return jsonb_build_object('signatures',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'name',s.name,'at',s.created_at,'status',s.status) order by (s.status='pending') desc,s.created_at desc)
  from (select * from public.desvio_signatures order by (status='pending') desc,created_at desc limit 500) s),'[]'));
end $$;
revoke all on function desvio_private.mural_review() from public;
grant execute on function desvio_private.mural_review() to authenticated;
create function public.desvio_mural_review() returns jsonb language sql security invoker set search_path='' as $$ select desvio_private.mural_review(); $$;
revoke all on function public.desvio_mural_review() from public, anon;
grant execute on function public.desvio_mural_review() to authenticated;

create function desvio_private.mural_moderate(action text, target uuid) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not desvio_private.is_editor() then raise exception 'Sem permissão de curadoria.' using errcode='42501'; end if;
 case action
 when 'approve' then update public.desvio_signatures set status='shown' where id=target;
 when 'approve_all' then update public.desvio_signatures set status='shown' where status='pending';
 when 'hide' then update public.desvio_signatures set status='hidden' where id=target;
 when 'erase' then delete from public.desvio_signatures where id=target;
 else raise exception 'Operação desconhecida.';
 end case;
 return desvio_private.mural_review();
end $$;
revoke all on function desvio_private.mural_moderate(text,uuid) from public;
grant execute on function desvio_private.mural_moderate(text,uuid) to authenticated;
create function public.desvio_mural_moderate(action text, target uuid default null) returns jsonb language sql security invoker set search_path='' as $$ select desvio_private.mural_moderate(action,target); $$;
revoke all on function public.desvio_mural_moderate(text,uuid) from public, anon;
grant execute on function public.desvio_mural_moderate(text,uuid) to authenticated;
