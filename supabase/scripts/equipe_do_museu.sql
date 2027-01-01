-- Dá acesso de administração e o crachá especial às contas da equipe.
-- Antes: 1) rode a migração 20270101090000_desvio_badges.sql; 2) crie as contas
-- no painel do Supabase, em Authentication > Users > Add user.
-- O site aceita contas sem confirmar o e-mail: se o painel disser que uma delas
-- já existe, confira na tabela do fim quando ela foi criada antes de confiar.
-- Troque os três endereços abaixo ao rodar. Não salve os endereços aqui: este
-- repositório é público. Rodar de novo não muda nada.
create temporary table equipe (email text, name text, title text, look text);
insert into equipe values
 ('EMAIL_DA_LINSCKER','Linscker','Coordenadora Museológica','linscker'),
 ('EMAIL_DE_ANGEL','Angel','Coordenador de Desenvolvimento Tecnológico','angel'),
 ('EMAIL_DO_MUSEU','Museu do Desvio','Equipe do museu','museu');

insert into public.desvio_memberships(user_id,role)
select u.id,'admin' from equipe e join auth.users u on lower(u.email)=lower(e.email)
on conflict(user_id) do update set role='admin';

insert into public.desvio_team(user_id,name,title,look)
select u.id,e.name,e.title,e.look from equipe e join auth.users u on lower(u.email)=lower(e.email)
on conflict(user_id) do update set name=excluded.name,title=excluded.title,look=excluded.look;

select e.name as pessoa,e.email,
 case when u.id is null then 'FALTA CRIAR A CONTA' else 'pronta: admin e crachá' end as situacao,
 u.created_at as conta_criada_em,u.last_sign_in_at as ultimo_acesso
from equipe e left join auth.users u on lower(u.email)=lower(e.email)
order by e.name;
