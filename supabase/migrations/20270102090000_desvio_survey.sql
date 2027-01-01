-- Incremental: the survey about who visits the museum. Depends on desvio_chat
-- (the hash of the network) and on desvio_badges. No existing data is changed.
-- An answer has no account, name, network or day, only the month: nobody can
-- tell whose it is. The admin reads totals, and only from five answers on.

create table public.desvio_survey_answers (
 id uuid primary key default gen_random_uuid(),
 month date not null default date_trunc('month',now())::date,
 age text check (age in ('menos-18','18-24','25-34','35-44','45-59','60-mais')),
 region text check (region in ('cuiaba-vg','mato-grosso','centro-oeste','norte','nordeste','sudeste','sul','exterior')),
 gender text check (gender in ('mulher-cis','mulher-trans','travesti','homem-cis','homem-trans','nao-binaria','outra')),
 sexuality text check (sexuality in ('assexual','bissexual','gay','heterossexual','lesbica','pansexual','outra')),
 race text check (race in ('amarela','branca','indigena','parda','preta')),
 disability text check (disability in ('sim','nao')),
 constraint answered_something check (num_nonnulls(age,region,gender,sexuality,race,disability)>0),
 -- Teenagers are only asked their age and where they live.
 constraint under_age check (age is distinct from 'menos-18' or num_nonnulls(gender,sexuality,race,disability)=0)
);
-- How many came from each network today, against floods: apart from the answers
-- and without the time, so that one cannot be matched with the other.
create table public.desvio_survey_origins (
 day date not null default current_date,
 origin text not null,
 answers integer not null default 1,
 primary key (day,origin)
);
alter table public.desvio_survey_answers enable row level security;
alter table public.desvio_survey_origins enable row level security;
revoke all on public.desvio_survey_answers, public.desvio_survey_origins from anon, authenticated;

create function public.desvio_survey_answer(answers jsonb, agreed boolean) returns void language plpgsql security definer set search_path='' as $$
declare network text=desvio_private.chat_origin(); today integer; begin
 if agreed is not true then raise exception 'É preciso concordar com o uso das respostas.'; end if;
 if answers is null or jsonb_typeof(answers)<>'object' then raise exception 'Respostas inválidas.'; end if;
 delete from public.desvio_survey_origins where day<current_date;
 if network is not null then
  insert into public.desvio_survey_origins as o (origin) values(network)
  on conflict(day,origin) do update set answers=o.answers+1 returning o.answers into today;
  -- A whole class may answer from the same school.
  if today>60 then raise exception 'Muitas respostas desta rede hoje.'; end if;
 end if;
 insert into public.desvio_survey_answers(age,region,gender,sexuality,race,disability)
 values(answers->>'age',answers->>'region',answers->>'gender',answers->>'sexuality',answers->>'race',answers->>'disability');
end $$;
revoke all on function public.desvio_survey_answer(jsonb,boolean) from public;
grant execute on function public.desvio_survey_answer(jsonb,boolean) to anon, authenticated;

create function desvio_private.survey_results() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare total integer; begin
 if auth.uid() is null or not desvio_private.is_editor() then raise exception 'Sem permissão de curadoria.' using errcode='42501'; end if;
 select count(*) into total from public.desvio_survey_answers;
 return jsonb_build_object('total',total,'counts',case when total>=5 then (
  select jsonb_object_agg(question,options) from (
   select question,jsonb_object_agg(option,people) options from (
    select a.question,a.option,count(*) people from public.desvio_survey_answers s
    cross join lateral (values('age',s.age),('region',s.region),('gender',s.gender),('sexuality',s.sexuality),('race',s.race),('disability',s.disability)) a(question,option)
    where a.option is not null group by 1,2) c group by question) q) end);
end $$;
revoke all on function desvio_private.survey_results() from public;
grant execute on function desvio_private.survey_results() to authenticated;
create function public.desvio_survey_results() returns jsonb language sql security invoker set search_path='' as $$ select desvio_private.survey_results(); $$;
revoke all on function public.desvio_survey_results() from public, anon;
grant execute on function public.desvio_survey_results() to authenticated;

-- Accounts are also for the badges now, so these no longer go away with the
-- chat. Whoever the curators blocked goes on without one.
create or replace function desvio_private.badge_of(who uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(
  (select jsonb_build_object('name',t.name,'title',t.title,'look',t.look) from public.desvio_team t where t.user_id=who),
  (select jsonb_build_object('name',m.name) from public.desvio_chat_members m where m.user_id=who and m.blocked_at is null));
$$;
