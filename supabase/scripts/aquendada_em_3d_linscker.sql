-- Troca a foto de "Aquendada", na sala de Linscker Marim, pela reconstituição em
-- 3D, sobre a mesinha com pano, e acerta a descrição da imagem de "Além das Amarras",
-- que ganhou outro modelo no mesmo arquivo. NÃO é uma migração e não roda
-- sozinho. Rode uma vez, como postgres, depois de publicar o site com o arquivo
-- public/art/linscker/aquendada.glb.
--
-- Só mudam a mídia e a montagem de "Aquendada" e o texto alternativo da outra, se
-- ainda estiver como percurso_sala_linscker.sql o escreveu. Se "Aquendada" não
-- estiver como em imagens_que_faltavam_linscker.sql, nada muda. Rodar de novo não
-- faz nada.
--
-- Para voltar atrás, mude "voltar" para true, logo abaixo, e rode outra vez: a
-- foto volta ao lugar em que estava. O que havia antes também é mostrado como
-- aviso ao rodar.
do $$
declare
 voltar constant boolean:=false;
 sala constant text:='00000000-0000-4000-8000-000000000010';
 aquendada constant text:='00000000-0000-4000-8000-000000001006';
 figura constant text:='/art/linscker/alem-das-amarras.glb';
 -- Posições em metros a partir do centro da sala, como em mountAt.
 imagem constant jsonb:=$imagem${
  "midia": {"type": "image", "src": "/art/linscker/aquendada.webp", "rights": "preview",
   "alt": "Peça alta e estreita: sobre uma base redonda magenta, contornada por flores de tecido, um pênis modelado em tons de bege e rosa aparece através de um tule rosa. O tule é preso por um laço cor de pêssego e se abre para cima como uma taça, com renda na borda.",
   "attribution": "Obra: Linscker Marim, Entre Fios & Tramas — TRANSgressões de Gênero. Foto: Vitor Costa (captura e edição) e Alice Anayumi (direção fotográfica), segundo a ficha técnica do catálogo."},
  "montagem": {"slotId": "wall-right-4", "presentation": "frame", "position": [-4.8, 1.7, -4.5], "rotation": [0, 1.5707963267948966, 0], "scale": [0.42, 0.42, 0.42]}
 }$imagem$;
 modelo constant jsonb:=$modelo${
  "midia": {"type": "model", "modelFormat": "glb", "src": "/art/linscker/aquendada.glb", "rights": "preview",
   "alt": "Peça alta e estreita: sobre uma base redonda rosa, com contas magenta e pompons de tecido em volta, dois volumes lisos em tons de bege e rosa aparecem através de um tule rosa transparente. O tule é preso por um laço cor de pêssego com uma flor e se abre para cima como uma taça, com renda na borda.",
   "attribution": "Obra: Linscker Marim, Entre Fios & Tramas — TRANSgressões de Gênero. Reconstituição 3D aproximada, feita pela equipe do museu a partir de fotos da obra, com a genitália modelada simplificada em volumes lisos; não é o arquivo da artista."},
  "montagem": {"slotId": "pedestal-back", "presentation": "floor", "position": [-4.35, 0.62, -4.5], "rotation": [0, 1.5707963267948966, 0], "scale": [0.6, 0.6, 0.6]}
 }$modelo$;
 figura_antes constant text:=$t$Figura em pé, em tamanho de gente, coberta por malha rosa da cabeça aos pés, com olhos contornados por pérolas rosa-claro e boca de contas magenta. Veste um espartilho de cetim rosa com abas largas na cintura, sobre as quais apoia as mãos, e babados rígidos nos braços. Cordões vermelhos, roxos e rosa se cruzam sobre o espartilho e pendem até os joelhos.$t$;
 figura_depois constant text:=$t$Figura em pé, em tamanho de gente e de pernas afastadas, coberta por malha rosa da cabeça aos pés, com olhos contornados por pérolas rosa-claro e boca de contas magenta. Veste um espartilho de cetim rosa com abas largas na cintura, onde apoia as mãos, babados rígidos nos braços e sapatos vermelhos. Cordões vermelhos, roxos e rosa se cruzam sobre o espartilho e pendem quase até o chão.$t$;
 de constant jsonb:=case when voltar then modelo else imagem end;
 para constant jsonb:=case when voltar then imagem else modelo end;
 texto_de constant text:=case when voltar then figura_depois else figura_antes end;
 texto_para constant text:=case when voltar then figura_antes else figura_depois end;
 c public.desvio_collections; s jsonb; r jsonb; midia jsonb; lugar jsonb; quantas integer; begin
 c=desvio_private.lock_collection((select revision from public.desvio_collections where id=desvio_private.collection_id()));
 s=desvio_private.snapshot(c.draft_version);
 select value into r from jsonb_array_elements(s->'rooms') where value->>'id'=sala;
 if r is null then raise exception 'A sala de Linscker não existe.'; end if;
 select count(*) into quantas from jsonb_array_elements(s->'placements') where value->>'recordId'=aquendada;
 select value into lugar from jsonb_array_elements(s->'placements') where value->>'recordId'=aquendada and value->>'roomId'=sala;
 if quantas<>1 or lugar is null then raise exception '"Aquendada" não está montada só na sala de Linscker.'; end if;
 select value into midia from jsonb_array_elements(s->'media') where value->>'id'=lugar->>'mediaId';
 if midia->>'type'=para->'midia'->>'type' and midia->>'src'=para->'midia'->>'src' and lugar->>'slotId'=para->'montagem'->>'slotId' then
  raise notice '"Aquendada" já está assim. Nada mudou.';
  return;
 end if;
 if midia->>'type' is distinct from de->'midia'->>'type' or midia->>'src' is distinct from de->'midia'->>'src'
  or coalesce(midia->>'path','')<>'' or lugar->>'slotId' is distinct from de->'montagem'->>'slotId' then
  raise exception '"Aquendada" não está como esperado (% em %). Confira no admin antes de rodar.',coalesce(midia->>'src',midia->>'path','sem arquivo'),lugar->>'slotId';
 end if;
 if exists(select 1 from jsonb_array_elements(s->'placements') where value->>'roomId'=sala and value->>'slotId'=para->'montagem'->>'slotId') then
  raise exception 'A posição % já está ocupada.',para->'montagem'->>'slotId';
 end if;
 raise notice 'Antes: % %',midia,lugar;
 -- A autorização registrada para um arquivo não vale para o outro.
 s=jsonb_set(s,'{media}',(select jsonb_agg(case
   when value->>'id'=midia->>'id' then (value-'modelFormat'-'authorization')||(para->'midia')
   when value->>'src'=figura and value->>'alt'=texto_de then value||jsonb_build_object('alt',texto_para)
   else value end order by n)
  from jsonb_array_elements(s->'media') with ordinality t(value,n)));
 s=jsonb_set(s,'{placements}',(select jsonb_agg(case when value->>'id'=lugar->>'id'
   then jsonb_set(value||(para->'montagem'),'{position,2}',
    to_jsonb((para->'montagem'->'position'->>2)::numeric-(r->>'order')::integer*12)) else value end order by n)
  from jsonb_array_elements(s->'placements') with ordinality t(value,n)));
 perform desvio_private.commit_edit(c,s,'save_record');
end $$;
