-- Tira do ar as três obras de O Sol: "Manga Coração de Boi", "Homem-fruta,
-- Homem-mato" e "De Cara com Sol". NÃO é uma migração e não roda sozinho.
--
-- As obras ficam "Desativadas" no admin, com todos os dados: para voltar atrás,
-- basta mudar o status delas em Obras. O mesmo resultado se consegue pelo
-- admin, sem este arquivo, desativando as três uma a uma.
do $$
declare
 sol constant text[]:=array['00000000-0000-4000-8000-000000000102','00000000-0000-4000-8000-000000000103','00000000-0000-4000-8000-000000000105'];
 c public.desvio_collections; s jsonb; begin
 select * into c from public.desvio_collections where id=desvio_private.collection_id() for update;
 s=desvio_private.snapshot(c.draft_version);
 if not exists(select 1 from jsonb_array_elements(s->'records') where value->>'id'=any(sol) and value->>'status'<>'archived') then
  raise notice 'As obras já estavam fora do ar.';
  return;
 end if;
 s=jsonb_set(s,'{records}',(select jsonb_agg(case when value->>'id'=any(sol) then jsonb_set(value,'{status}','"archived"') else value end) from jsonb_array_elements(s->'records')));
 perform desvio_private.commit_edit(c,s,'set_record_status');
end $$;
