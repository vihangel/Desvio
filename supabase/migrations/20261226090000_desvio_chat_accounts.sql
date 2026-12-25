-- Incremental: only people with an account can write in the museum's chat.
-- Visiting, waving and reading stay open to everyone. Others go on seeing just
-- the animal; names and addresses are only for the curators. A block now holds
-- one account, and no longer everyone on the same network.
-- An account of the chat gives no access to the admin.

-- Whoever signed up with the address kept in admin_bootstrap became the
-- administrator. That was made for the very first account: with sign-ups open
-- and addresses not verified, it only holds while there is no administrator.
-- In an empty database, create that account before opening the sign-ups.
create or replace function desvio_private.claim_initial_admin() returns trigger language plpgsql security definer set search_path='' as $$
declare target desvio_private.admin_bootstrap; begin
 if new.email_confirmed_at is null then return new; end if;
 select * into target from desvio_private.admin_bootstrap where singleton=true for update;
 if target.claimed_by is null and lower(new.email)=lower(target.email)
  and not exists(select 1 from public.desvio_memberships where role='admin') then
  insert into public.desvio_memberships(user_id,role) values(new.id,'admin') on conflict(user_id) do nothing;
  update desvio_private.admin_bootstrap set claimed_by=new.id where singleton=true;
 end if;
 return new;
end $$;

create table public.desvio_chat_members (
 user_id uuid primary key references auth.users(id) on delete cascade,
 name text not null check (length(name) between 2 and 60),
 blocked_at timestamptz,
 created_at timestamptz not null default now()
);
alter table public.desvio_chat_members enable row level security;
revoke all on public.desvio_chat_members from anon, authenticated;

-- Messages from before this change have no author, and last a day at most.
alter table public.desvio_chat_messages add column author uuid references public.desvio_chat_members(user_id) on delete cascade;
create index desvio_chat_messages_author on public.desvio_chat_messages(author,created_at);

create function desvio_private.chat_line(raw text) returns text language sql immutable set search_path='' as $$
 -- One line, without characters that are invisible or turn the text around.
 select trim(regexp_replace(regexp_replace(coalesce(raw,''),'[\u200b\u200e\u200f\u202a-\u202e\u2060-\u2069\ufeff]','','g'),'[\u0001-\u0020\u007f-\u00a0\u2028\u2029]+',' ','g'));
$$;
revoke all on function desvio_private.chat_line(text) from public;

-- The account of whoever asks: null without one, and no name until they join.
create function public.desvio_chat_me() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('email',u.email,'name',m.name,'blocked',m.blocked_at is not null)
 from auth.users u left join public.desvio_chat_members m on m.user_id=u.id where u.id=auth.uid();
$$;
revoke all on function public.desvio_chat_me() from public, anon;
grant execute on function public.desvio_chat_me() to authenticated;

create function public.desvio_chat_join(member_name text) returns jsonb language plpgsql security definer set search_path='' as $$
declare called text; network text; begin
 if auth.uid() is null then raise exception 'Entre na sua conta.' using errcode='42501'; end if;
 called=desvio_private.chat_line(member_name);
 if length(called) not between 2 and 60 then raise exception 'Escreva seu nome, com até 60 letras.'; end if;
 -- Right after a block, no new accounts from the same network.
 network=desvio_private.chat_origin();
 if not exists(select 1 from public.desvio_chat_members where user_id=auth.uid())
  and exists(select 1 from public.desvio_chat_blocks where origin=network and until>now())
 then raise exception 'Não é possível abrir contas nesta rede por enquanto. Tente amanhã.'; end if;
 insert into public.desvio_chat_members(user_id,name) values(auth.uid(),called)
 on conflict(user_id) do update set name=excluded.name;
 return public.desvio_chat_me();
end $$;
revoke all on function public.desvio_chat_join(text) from public, anon;
grant execute on function public.desvio_chat_join(text) to authenticated;

-- Erases what the chat keeps of an account and, unless it also belongs to a
-- curator or an artist, the account itself.
create function desvio_private.chat_forget(who uuid) returns void language plpgsql security definer set search_path='' as $$
begin
 delete from public.desvio_chat_members where user_id=who;
 if not found then raise exception 'Esta conta já foi apagada.'; end if;
 if not exists(select 1 from public.desvio_memberships where user_id=who)
  and not exists(select 1 from public.desvio_artist_accounts where user_id=who)
 then delete from auth.users where id=who; end if;
 perform desvio_private.chat_tell(null);
end $$;
revoke all on function desvio_private.chat_forget(uuid) from public;
create function public.desvio_chat_leave() returns void language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Entre na sua conta.' using errcode='42501'; end if;
 perform desvio_private.chat_forget(auth.uid());
end $$;
revoke all on function public.desvio_chat_leave() from public, anon;
grant execute on function public.desvio_chat_leave() to authenticated;

-- "accounts" tells the site that writing asks for one.
create or replace function public.desvio_chat_read(in_space text) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform desvio_private.chat_purge();
 if not (select enabled from public.desvio_chat_settings) then return '{"enabled":false,"accounts":true,"messages":[]}'; end if;
 return jsonb_build_object('enabled',true,'accounts',true,'messages',coalesce((
  select jsonb_agg(jsonb_build_object('id',m.id,'person',m.person,'animal',m.animal,'color',m.color,'text',m.body,'at',m.created_at) order by m.created_at)
  from (select * from public.desvio_chat_messages where space=in_space and not hidden and created_at>now()-interval '30 minutes' order by created_at desc limit 40) m),'[]'));
end $$;

create or replace function public.desvio_chat_say(visit text, animal integer, color integer, in_space text, body text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare member public.desvio_chat_members; who text; network text; said text; begin
 if not (select enabled from public.desvio_chat_settings) then return '{"error":"off"}'; end if;
 -- Locked, so parallel requests of one account cannot slip past the limits.
 select * into member from public.desvio_chat_members where user_id=auth.uid() for update;
 if member.user_id is null then return '{"error":"account"}'; end if;
 if member.blocked_at is not null then return '{"error":"blocked"}'; end if;
 if visit is null or visit !~ '^[0-9a-f]{48}$' then raise exception 'Visita inválida.'; end if;
 said=desvio_private.chat_line(body);
 if length(said) not between 1 and 140 then raise exception 'Escreva até 140 letras.'; end if;
 who=left(encode(sha256(convert_to(visit,'UTF8')),'hex'),24);
 network=desvio_private.chat_origin();
 perform pg_advisory_xact_lock(hashtextextended(coalesce(network,who),0));
 if (select count(*) from public.desvio_chat_messages m where m.author=member.user_id and m.created_at>now()-interval '1 minute')>=8
  or (select count(*) from public.desvio_chat_messages m where m.origin=network and m.created_at>now()-interval '1 minute')>=40
  or (select count(*) from public.desvio_chat_messages m where m.origin=network and m.created_at>now()-interval '1 day')>=1000
 then return '{"error":"slow"}'; end if;
 insert into public.desvio_chat_messages(person,origin,animal,color,space,body,author) values(who,network,animal,color,in_space,said,member.user_id);
 perform desvio_private.chat_tell(in_space);
 return public.desvio_chat_read(in_space);
end $$;

create or replace function desvio_private.chat_review() returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or not desvio_private.is_editor() then raise exception 'Sem permissão de curadoria.' using errcode='42501'; end if;
 perform desvio_private.chat_purge();
 return jsonb_build_object(
  'enabled',(select enabled from public.desvio_chat_settings),
  'messages',coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'person',m.person,'animal',m.animal,'color',m.color,'space',m.space,'text',m.body,'at',m.created_at,'hidden',m.hidden,
    'blocked',case when a.user_id is null then desvio_private.chat_blocked(m.person,m.origin) else a.blocked_at is not null end,
    'author',case when a.user_id is null then null else jsonb_build_object('name',a.name,'email',u.email) end) order by m.created_at desc)
   from (select * from public.desvio_chat_messages order by created_at desc limit 200) m
   left join public.desvio_chat_members a on a.user_id=m.author left join auth.users u on u.id=m.author),'[]'),
  'members',coalesce((select jsonb_agg(jsonb_build_object('id',a.user_id,'name',a.name,'email',a.email,'since',a.created_at,'blocked',a.blocked_at is not null) order by a.blocked_at desc nulls last,a.created_at desc)
   from (select c.*,u.email from public.desvio_chat_members c join auth.users u on u.id=c.user_id order by c.blocked_at desc nulls last,c.created_at desc limit 500) a),'[]'));
end $$;

create or replace function desvio_private.chat_moderate(action text, target uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare m public.desvio_chat_messages; begin
 if auth.uid() is null or not desvio_private.is_editor() then raise exception 'Sem permissão de curadoria.' using errcode='42501'; end if;
 case action
 when 'enable','disable' then update public.desvio_chat_settings set enabled=(action='enable') where singleton;
 when 'hide','show','block' then
  select * into m from public.desvio_chat_messages where id=target;
  if m.id is null then raise exception 'Esta mensagem já foi apagada.'; end if;
  if action='block' then
   update public.desvio_chat_members set blocked_at=coalesce(blocked_at,now()) where user_id=m.author;
   -- For a day, no new accounts from there: see desvio_chat_join.
   if not exists(select 1 from public.desvio_chat_blocks b where b.person=m.person) then
    insert into public.desvio_chat_blocks(person,origin,animal,until) values(m.person,m.origin,m.animal,now()+interval '1 day');
   end if;
   update public.desvio_chat_messages set hidden=true where person=m.person or author=m.author;
  else update public.desvio_chat_messages set hidden=(action='hide') where id=m.id;
  end if;
 when 'unblock' then
  update public.desvio_chat_members set blocked_at=null where user_id=target;
  if not found then raise exception 'Esta conta já foi apagada.'; end if;
  delete from public.desvio_chat_blocks b where b.person in (select c.person from public.desvio_chat_messages c where c.author=target);
 when 'remove' then perform desvio_private.chat_forget(target);
 else raise exception 'Operação desconhecida.';
 end case;
 if action not in ('unblock','remove') then perform desvio_private.chat_tell(null); end if;
 return desvio_private.chat_review();
end $$;
