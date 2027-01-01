-- Incremental: badges on the people walking in the museum. Those of the team,
-- with name and position, are only written here, by whoever runs the database;
-- everyone with an account of the chat may choose to show their name on a plain
-- one. Browsers say who they are by the secret of their visit, as in the chat,
-- and read from here what each person wears: nobody can claim a badge.

create table public.desvio_team (
 user_id uuid primary key references auth.users(id) on delete cascade,
 name text not null check (length(name) between 2 and 40),
 title text not null check (length(title) between 2 and 80),
 look text not null check (look in ('linscker','angel','museu'))
);
-- Whether an account shows its badge. Without a row, only the team does.
create table public.desvio_badge_choices (
 user_id uuid primary key references auth.users(id) on delete cascade,
 shown boolean not null
);
-- Badges on someone now: the visit, as others see it, and whose it is.
create table public.desvio_badges (
 person text primary key check (person ~ '^[0-9a-f]{24}$'),
 user_id uuid not null references auth.users(id) on delete cascade,
 worn_at timestamptz not null default now()
);
create index desvio_badges_user on public.desvio_badges(user_id,worn_at);
alter table public.desvio_team enable row level security;
alter table public.desvio_badge_choices enable row level security;
alter table public.desvio_badges enable row level security;
revoke all on public.desvio_team, public.desvio_badge_choices, public.desvio_badges from anon, authenticated;

-- What is written on the badge of an account; null when it has none. Those of
-- visitors are off with the chat, and for whoever the curators blocked.
create function desvio_private.badge_of(who uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(
  (select jsonb_build_object('name',t.name,'title',t.title,'look',t.look) from public.desvio_team t where t.user_id=who),
  (select jsonb_build_object('name',m.name) from public.desvio_chat_members m
   where m.user_id=who and m.blocked_at is null and (select enabled from public.desvio_chat_settings)));
$$;
revoke all on function desvio_private.badge_of(uuid) from public;

create function desvio_private.badge_person(visit text) returns text language plpgsql immutable set search_path='' as $$
begin
 if visit is null or visit !~ '^[0-9a-f]{48}$' then raise exception 'Visita inválida.'; end if;
 return left(encode(sha256(convert_to(visit,'UTF8')),'hex'),24);
end $$;
revoke all on function desvio_private.badge_person(text) from public;

create function desvio_private.badge_tell() returns void language plpgsql security definer set search_path='' as $$
begin
 perform realtime.send('{}'::jsonb,'changed','museu-crachas',false);
exception when others then null; -- It is seen on the next look.
end $$;
revoke all on function desvio_private.badge_tell() from public;

-- Puts on the badge of the account, or takes it off. `choice` changes what the
-- account wants from now on.
create function public.desvio_badge_wear(visit text, choice boolean default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid=auth.uid(); who text=desvio_private.badge_person(visit); badge jsonb; wanted boolean; touched integer; begin
 if me is null then raise exception 'Entre na sua conta.' using errcode='42501'; end if;
 if choice is not null then
  insert into public.desvio_badge_choices(user_id,shown) values(me,choice)
  on conflict(user_id) do update set shown=excluded.shown;
 end if;
 badge=desvio_private.badge_of(me);
 wanted=coalesce((select shown from public.desvio_badge_choices where user_id=me),badge ? 'look',false);
 delete from public.desvio_badges where worn_at<now()-interval '1 day';
 if badge is not null and wanted then
  insert into public.desvio_badges as b (person,user_id) values(who,me)
  on conflict(person) do update set user_id=excluded.user_id,worn_at=now() where b.user_id<>excluded.user_id or b.worn_at<now()-interval '1 hour';
  get diagnostics touched=row_count;
  -- A few visits at a time are plenty.
  delete from public.desvio_badges where user_id=me and person not in
   (select person from public.desvio_badges where user_id=me order by worn_at desc limit 10);
 else
  delete from public.desvio_badges where person=who;
  get diagnostics touched=row_count;
 end if;
 if touched>0 then perform desvio_private.badge_tell(); end if;
 return jsonb_build_object('badge',badge,'shown',badge is not null and wanted);
end $$;
revoke all on function public.desvio_badge_wear(text,boolean) from public, anon;
grant execute on function public.desvio_badge_wear(text,boolean) to authenticated;

-- After signing out: only the secret of the visit is left to ask with.
create function public.desvio_badge_take_off(visit text) returns void language plpgsql security definer set search_path='' as $$
begin
 delete from public.desvio_badges where person=desvio_private.badge_person(visit);
 if found then perform desvio_private.badge_tell(); end if;
end $$;
revoke all on function public.desvio_badge_take_off(text) from public;
grant execute on function public.desvio_badge_take_off(text) to anon, authenticated;

-- The badges of the people someone is seeing, and of nobody else.
create function public.desvio_badges_read(people text[]) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(w.badge||jsonb_build_object('person',w.person)),'[]')
 from (select b.person,desvio_private.badge_of(b.user_id) badge from public.desvio_badges b
  where b.person=any(people[1:60]) and b.worn_at>now()-interval '1 day') w
 where w.badge is not null;
$$;
revoke all on function public.desvio_badges_read(text[]) from public;
grant execute on function public.desvio_badges_read(text[]) to anon, authenticated;
