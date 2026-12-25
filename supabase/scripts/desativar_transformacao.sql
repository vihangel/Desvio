-- Tira do ar "Trans•forma•ação", a única obra da sala "Arquivos em movimento",
-- onde agora fica a gaiola. NÃO é uma migração e não roda sozinho.
--
-- A obra fica "Desativada" no admin, com todos os dados e o lugar dela na sala:
-- para voltar atrás, basta mudar o status em Obras. Ela também sai do acervo. O
-- mesmo resultado se consegue pelo admin, sem este arquivo.
do $$
declare
 obra constant text:='00000000-0000-4000-8000-000000000104';
 c public.desvio_collections; s jsonb; begin
 select * into c from public.desvio_collections where id=desvio_private.collection_id() for update;
 s=desvio_private.snapshot(c.draft_version);
 if not exists(select 1 from jsonb_array_elements(s->'records') where value->>'id'=obra and value->>'status'<>'archived') then
  raise notice 'A obra já estava fora do ar.';
  return;
 end if;
 s=jsonb_set(s,'{records}',(select jsonb_agg(case when value->>'id'=obra then jsonb_set(value,'{status}','"archived"') else value end) from jsonb_array_elements(s->'records')));
 perform desvio_private.commit_edit(c,s,'set_record_status');
end $$;
