-- Acerta os créditos e o texto alternativo de "A Neca da Boneca", na sala de
-- Linscker Marim: a reconstituição 3D ganhou a genitália de tecido que dá nome
-- à obra. NÃO é uma migração e não roda sozinho. Rode uma vez, como postgres,
-- depois de publicar o site com a boneca refeita.
--
-- Só mudam os dois trechos abaixo, onde ainda estiverem como
-- boneca_em_3d_linscker.sql os escreveu; o que foi editado no admin fica como
-- está. Rodar de novo não faz nada.
do $$
declare
 arquivo constant text:='/art/linscker/a-neca-da-boneca.glb';
 c public.desvio_collections; s jsonb; midia jsonb; nova jsonb; quantas integer; begin
 c=desvio_private.lock_collection((select revision from public.desvio_collections where id=desvio_private.collection_id()));
 s=desvio_private.snapshot(c.draft_version);
 select count(*) into quantas from jsonb_array_elements(s->'media') where value->>'src'=arquivo;
 if quantas<>1 then raise exception 'Esperava uma obra com a boneca em 3D e há %.',quantas; end if;
 select value into midia from jsonb_array_elements(s->'media') where value->>'src'=arquivo;
 nova=midia||jsonb_build_object(
  'attribution',replace(midia->>'attribution','sem a genitália de tecido da obra original','com a genitália de tecido simplificada'),
  'alt',replace(midia->>'alt','a cintura é franzida e as pernas','a cintura é franzida, do quadril pende a genitália de tecido, um cilindro costurado, e as pernas'));
 if nova=midia then
  raise notice 'Os textos já estão assim, ou foram editados. Nada mudou.';
  return;
 end if;
 s=jsonb_set(s,'{media}',(select jsonb_agg(case when value->>'id'=midia->>'id' then nova else value end order by n)
  from jsonb_array_elements(s->'media') with ordinality t(value,n)));
 perform desvio_private.commit_edit(c,s,'save_record');
end $$;
