-- Incremental: messages between the people visiting the museum.
-- Everything goes through these functions: visitors cannot read or write the
-- tables. The curators switch the chat on, hide messages and block people in
-- the admin, under "Mensagens". It starts switched off, and messages are
-- erased after a day. No existing data is changed.

create table public.desvio_chat_settings (
 singleton boolean primary key default true check (singleton),
 enabled boolean not null default false,
 -- Mixed into the network address before it is stored, so it cannot be read back.
 salt text not null default gen_random_uuid()::text||gen_random_uuid()::text
);
insert into public.desvio_chat_settings default values;

-- "person" is the random name-tag of a visit and "origin" a hash of the network
-- address (null when unknown): neither says who someone is.
create table public.desvio_chat_messages (
 id uuid primary key default gen_random_uuid(),
 person text not null,
 origin text,
 animal smallint not null check (animal between 0 and 99),
 color smallint not null check (color between 0 and 99),
 space text not null check (space ~ '^[A-Za-z0-9_-]{1,64}$'),
 body text not null check (length(body) between 1 and 140),
 hidden boolean not null default false,
 created_at timestamptz not null default now()
);
create index desvio_chat_messages_created on public.desvio_chat_messages(created_at);
create index desvio_chat_messages_space on public.desvio_chat_messages(space,created_at desc);
create index desvio_chat_messages_person on public.desvio_chat_messages(person,created_at);
create index desvio_chat_messages_origin on public.desvio_chat_messages(origin,created_at);

create table public.desvio_chat_blocks (
 id uuid primary key default gen_random_uuid(),
 person text not null,
 origin text,
 animal smallint not null,
 until timestamptz not null
);

alter table public.desvio_chat_settings enable row level security;
alter table public.desvio_chat_messages enable row level security;
alter table public.desvio_chat_blocks enable row level security;
revoke all on public.desvio_chat_settings, public.desvio_chat_messages, public.desvio_chat_blocks from anon, authenticated;

create function desvio_private.chat_purge() returns void language sql security definer set search_path='' as $$
 delete from public.desvio_chat_messages where created_at<now()-interval '1 day';
 delete from public.desvio_chat_blocks where until<now();
$$;
create function desvio_private.chat_blocked(who text, network text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.desvio_chat_blocks where until>now() and (person=who or origin=network));
$$;
-- Tells networks apart without keeping their address.
create function desvio_private.chat_origin() returns text language plpgsql stable security definer set search_path='' as $$
declare headers jsonb; address text; begin
 headers=nullif(current_setting('request.headers',true),'')::jsonb;
 address=coalesce(headers->>'cf-connecting-ip',trim(split_part(headers->>'x-forwarded-for',',',1)));
 if coalesce(address,'')='' then return null; end if;
 return (select left(encode(sha256(convert_to(salt||address,'UTF8')),'hex'),32) from public.desvio_chat_settings);
end $$;
-- Tells the open pages to look again (all of them when "space" is null). The
-- text does not go along: Realtime keeps for days what the database sends.
create function desvio_private.chat_tell(space text) returns void language plpgsql security definer set search_path='' as $$
begin
 perform realtime.send(jsonb_build_object('space',space),'changed','museu-conversa',false);
exception when others then null; -- The message is saved; it is seen on the next look.
end $$;
revoke all on function desvio_private.chat_purge() from public;
revoke all on function desvio_private.chat_blocked(text,text) from public;
revoke all on function desvio_private.chat_origin() from public;
revoke all on function desvio_private.chat_tell(text) from public;

-- What is being said in one space: the last half hour.
create function public.desvio_chat_read(in_space text) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform desvio_private.chat_purge();
 if not (select enabled from public.desvio_chat_settings) then return '{"enabled":false,"messages":[]}'; end if;
 return jsonb_build_object('enabled',true,'messages',coalesce((
  select jsonb_agg(jsonb_build_object('id',m.id,'person',m.person,'animal',m.animal,'color',m.color,'text',m.body,'at',m.created_at) order by m.created_at)
  from (select * from public.desvio_chat_messages where space=in_space and not hidden and created_at>now()-interval '30 minutes' order by created_at desc limit 40) m),'[]'));
end $$;
revoke all on function public.desvio_chat_read(text) from public;
grant execute on function public.desvio_chat_read(text) to anon, authenticated;

-- "visit" is a secret of whoever writes; others only see what is made from it,
-- so nobody can speak as someone else.
create function public.desvio_chat_say(visit text, animal integer, color integer, in_space text, body text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare who text; network text; said text; begin
 if not (select enabled from public.desvio_chat_settings) then return '{"error":"off"}'; end if;
 if visit is null or visit !~ '^[0-9a-f]{48}$' then raise exception 'Visita inválida.'; end if;
 -- One line, without characters that are invisible or turn the text around.
 said=trim(regexp_replace(regexp_replace(coalesce(body,''),'[\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]','','g'),'[\u0001-\u0020\u007f-\u00a0\u2028\u2029]+',' ','g'));
 if length(said) not between 1 and 140 then raise exception 'Escreva até 140 letras.'; end if;
 who=left(encode(sha256(convert_to(visit,'UTF8')),'hex'),24);
 network=desvio_private.chat_origin();
 if desvio_private.chat_blocked(who,network) then return '{"error":"blocked"}'; end if;
 -- One at a time per network, so parallel requests cannot slip past the limits.
 perform pg_advisory_xact_lock(hashtextextended(coalesce(network,who),0));
 if (select count(*) from public.desvio_chat_messages m where m.person=who and m.created_at>now()-interval '1 minute')>=8
  or (select count(*) from public.desvio_chat_messages m where m.origin=network and m.created_at>now()-interval '1 minute')>=40
  or (select count(*) from public.desvio_chat_messages m where m.origin=network and m.created_at>now()-interval '1 day')>=1000
 then return '{"error":"slow"}'; end if;
 insert into public.desvio_chat_messages(person,origin,animal,color,space,body) values(who,network,animal,color,in_space,said);
 perform desvio_private.chat_tell(in_space);
 return public.desvio_chat_read(in_space);
end $$;
revoke all on function public.desvio_chat_say(text,integer,integer,text,text) from public;
grant execute on function public.desvio_chat_say(text,integer,integer,text,text) to anon, authenticated;

-- What the curators see. Without the hash of the network, only used to block.
create function desvio_private.chat_review() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not desvio_private.is_editor() then raise exception 'Sem permissão de curadoria.' using errcode='42501'; end if;
 perform desvio_private.chat_purge();
 return jsonb_build_object(
  'enabled',(select enabled from public.desvio_chat_settings),
  'messages',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'person',m.person,'animal',m.animal,'color',m.color,'space',m.space,'text',m.body,'at',m.created_at,'hidden',m.hidden,'blocked',desvio_private.chat_blocked(m.person,m.origin)) order by m.created_at desc)
   from (select * from public.desvio_chat_messages order by created_at desc limit 200) m),'[]'),
  'blocks',coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'animal',b.animal,'until',b.until) order by b.until desc) from public.desvio_chat_blocks b),'[]'));
end $$;
revoke all on function desvio_private.chat_review() from public;
grant execute on function desvio_private.chat_review() to authenticated;
create function public.desvio_chat_review() returns jsonb language sql security invoker set search_path='' as $$ select desvio_private.chat_review(); $$;
revoke all on function public.desvio_chat_review() from public, anon;
grant execute on function public.desvio_chat_review() to authenticated;

create function desvio_private.chat_moderate(action text, target uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare m public.desvio_chat_messages; begin
 if auth.uid() is null or not desvio_private.is_editor() then raise exception 'Sem permissão de curadoria.' using errcode='42501'; end if;
 case action
 when 'enable','disable' then update public.desvio_chat_settings set enabled=(action='enable') where singleton;
 when 'hide','show','block' then
  select * into m from public.desvio_chat_messages where id=target;
  if m.id is null then raise exception 'Esta mensagem já foi apagada.'; end if;
  if action='block' then
   if not desvio_private.chat_blocked(m.person,m.origin) then
    insert into public.desvio_chat_blocks(person,origin,animal,until) values(m.person,m.origin,m.animal,now()+interval '1 day');
   end if;
   update public.desvio_chat_messages set hidden=true where person=m.person;
  else update public.desvio_chat_messages set hidden=(action='hide') where id=m.id;
  end if;
 when 'unblock' then delete from public.desvio_chat_blocks where id=target;
 else raise exception 'Operação desconhecida.';
 end case;
 if action<>'unblock' then perform desvio_private.chat_tell(null); end if;
 return desvio_private.chat_review();
end $$;
revoke all on function desvio_private.chat_moderate(text,uuid) from public;
grant execute on function desvio_private.chat_moderate(text,uuid) to authenticated;
create function public.desvio_chat_moderate(action text, target uuid default null) returns jsonb language sql security invoker set search_path='' as $$ select desvio_private.chat_moderate(action,target); $$;
revoke all on function public.desvio_chat_moderate(text,uuid) from public, anon;
grant execute on function public.desvio_chat_moderate(text,uuid) to authenticated;
