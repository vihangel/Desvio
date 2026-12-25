-- Troca a imagem de "Retificada", na sala de Linscker Marim, pela certidão em
-- 3D, presa na parede no mesmo lugar. NÃO é uma migração e não roda sozinho.
-- Rode uma vez, como postgres, depois de publicar o site com o arquivo
-- public/art/linscker/retificada.glb.
--
-- Só mudam a mídia e a montagem dessa obra (título, ano, descrição e ficha
-- técnica ficam iguais), e a mudança aparece no museu na hora. Se ela não
-- estiver como em montar_sala_linscker.sql, nada muda. Rodar de novo não faz
-- nada.
--
-- Para voltar atrás, mude "voltar" para true, logo abaixo, e rode outra vez: a
-- imagem do catálogo volta ao lugar em que estava. O que havia antes também é
-- mostrado como aviso ao rodar; guarde se o texto alternativo ou os créditos
-- da imagem tiverem sido editados no admin.
do $$
declare
 voltar constant boolean:=false;
 sala constant text:='00000000-0000-4000-8000-000000000010';
 titulo constant text:='Retificada';
 -- Posições em metros a partir do centro da sala, como em mountAt.
 imagem constant jsonb:=$imagem${
  "midia": {"type": "image", "src": "/art/linscker/retificada.png", "rights": "preview",
   "alt": "Imagem rosa de uma certidão de nascimento bordada e cercada por apliques, com o título Retificada na lateral.",
   "attribution": "Linscker Marim — catálogo Entre Fios & Tramas. Reprodução de demonstração já exibida no site; autorização editorial pendente."},
  "montagem": {"slotId": "wall-left-0", "presentation": "frame", "position": [-4.8, 1.7, 4.5], "rotation": [0, 1.5707963267948966, 0], "scale": [0.42, 0.42, 0.42]}
 }$imagem$;
 modelo constant jsonb:=$modelo${
  "midia": {"type": "model", "modelFormat": "glb", "src": "/art/linscker/retificada.glb", "rights": "preview",
   "alt": "Certidão de nascimento bordada em tecido rosa, contornada por pérolas claras presas com linha. No alto, “República Federativa do Brasil” em arco sobre uma flor lilás; no meio, “Certidão de Nascimento” em roxo. Nas linhas em vermelho e rosa, o nome Linscker Marim aparece bordado mais forte que o resto.",
   "attribution": "Linscker Marim — Entre Fios & Tramas. Modelo 3D fornecido pela equipe do museu; autoria do modelo não informada. Autorização editorial pendente."},
  "montagem": {"slotId": "pedestal-3", "presentation": "floor", "position": [-4.8, 1.37, 4.5], "rotation": [0, 1.5707963267948966, 0], "scale": [0.44, 0.44, 0.44]}
 }$modelo$;
 de constant jsonb:=case when voltar then modelo else imagem end;
 para constant jsonb:=case when voltar then imagem else modelo end;
 c public.desvio_collections; s jsonb; r jsonb; obra jsonb; midia jsonb; lugar jsonb; quantas integer; begin
 c=desvio_private.lock_collection((select revision from public.desvio_collections where id=desvio_private.collection_id()));
 s=desvio_private.snapshot(c.draft_version);
 select value into r from jsonb_array_elements(s->'rooms') where value->>'id'=sala;
 if r is null then raise exception 'A sala de Linscker não existe.'; end if;
 select count(*) into quantas from jsonb_array_elements(s->'records') where trim(value->>'title')=titulo;
 if quantas<>1 then raise exception 'Esperava uma obra com o título "%" e há %.',titulo,quantas; end if;
 select value into obra from jsonb_array_elements(s->'records') where trim(value->>'title')=titulo;
 select count(*) into quantas from jsonb_array_elements(s->'placements') where value->>'recordId'=obra->>'id';
 select value into lugar from jsonb_array_elements(s->'placements') where value->>'recordId'=obra->>'id' and value->>'roomId'=sala;
 if quantas<>1 or lugar is null then raise exception '"%" não está montada só na sala de Linscker.',titulo; end if;
 select value into midia from jsonb_array_elements(s->'media') where value->>'id'=lugar->>'mediaId';
 if midia->>'type'=para->'midia'->>'type' and midia->>'src'=para->'midia'->>'src' and lugar->>'slotId'=para->'montagem'->>'slotId' then
  raise notice '"%" já está assim. Nada mudou.',titulo;
  return;
 end if;
 if midia->>'type' is distinct from de->'midia'->>'type' or midia->>'src' is distinct from de->'midia'->>'src'
  or coalesce(midia->>'path','')<>'' or lugar->>'slotId' is distinct from de->'montagem'->>'slotId' then
  raise exception '"%" não está como esperado (% em %). Confira no admin antes de rodar.',titulo,coalesce(midia->>'src',midia->>'path','sem arquivo'),lugar->>'slotId';
 end if;
 if exists(select 1 from jsonb_array_elements(s->'placements') where value->>'roomId'=sala and value->>'slotId'=para->'montagem'->>'slotId') then
  raise exception 'A posição % já está ocupada.',para->'montagem'->>'slotId';
 end if;
 raise notice 'Antes: % %',midia,lugar;
 -- A autorização registrada para um arquivo não vale para o outro.
 s=jsonb_set(s,'{media}',(select jsonb_agg(case when value->>'id'=midia->>'id'
   then (value-'modelFormat'-'authorization')||(para->'midia') else value end order by n)
  from jsonb_array_elements(s->'media') with ordinality t(value,n)));
 s=jsonb_set(s,'{placements}',(select jsonb_agg(case when value->>'id'=lugar->>'id'
   then jsonb_set(value||(para->'montagem'),'{position,2}',
    to_jsonb((para->'montagem'->'position'->>2)::numeric-(r->>'order')::integer*12)) else value end order by n)
  from jsonb_array_elements(s->'placements') with ordinality t(value,n)));
 perform desvio_private.commit_edit(c,s,'save_record');
end $$;
