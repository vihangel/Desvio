-- Coloca no museu a obra 3D "Balaio de Bubu", de Linscker Marim. NÃO é uma
-- migração e não roda sozinho. Rode uma vez, como postgres, depois de publicar o
-- site com o arquivo public/art/linscker/balaio-de-bubu.glb.
--
-- Entra já publicada, no lugar que teve na exposição (src/domain/scenography.ts).
-- As outras obras não mudam. Rodar de novo não faz nada. Para voltar atrás,
-- desative a obra no admin.
do $$
declare
 sala constant text:='00000000-0000-4000-8000-000000000010';
 artista constant text:='00000000-0000-4000-8000-000000000001';
 -- Posições em metros a partir do centro da sala, como em mountAt.
 obras constant jsonb:=$obras$[
  {
   "numero": 7, "titulo": "Balaio de Bubu", "ano": 2023, "arquivo": "balaio-de-bubu.glb",
   "descricao": "Sobre a tela de uma peneira, oito vulvas de tecido, cada uma com formas e tons próprios, foram costuradas à mão e arrematadas com uma conta. A obra questiona a ideia de que a cirurgia de redesignação seria o capítulo final e obrigatório da vida de uma mulher trans e a defende como escolha pessoal. Síntese editorial a partir do texto da artista no catálogo da exposição.",
   "alt": "Peneira redonda com o aro forrado de tecidos vermelhos, corais e bege. Na tela rosa estão costuradas oito vulvas de tecido, de formatos e tons diferentes, cada uma com uma conta rosa-clara. Na borda de cima, “Balaio de Bubu” está escrito com miçangas vermelhas.",
   "dimensoes": "30 × 30 cm", "materiais": "Peneira de aço, tinta spray, tecido, linha de bordar e miçangas.",
   "lugar": "pedestal-7", "x": 4.799, "y": 1.4, "z": 0.8, "giro": -1.5707963267948966, "tamanho": 0.4
  }
 ]$obras$;
 -- pedestal-7 é a oitava posição para objetos 3D.
 posicoes constant integer:=8;
 c public.desvio_collections; s jsonb; r jsonb; o jsonb; perto text; ids text[]; begin
 c=desvio_private.lock_collection((select revision from public.desvio_collections where id=desvio_private.collection_id()));
 s=desvio_private.snapshot(c.draft_version);
 select array_agg('00000000-0000-4000-8000-'||lpad((1000+(value->>'numero')::integer)::text,12,'0')) into ids from jsonb_array_elements(obras);
 if exists(select 1 from jsonb_array_elements(s->'records') where value->>'id'=any(ids)) then
  raise notice 'A obra já está no acervo. Nada mudou.';
  return;
 end if;
 select value into r from jsonb_array_elements(s->'rooms') where value->>'id'=sala;
 if r is null then raise exception 'A sala de Linscker não existe.'; end if;
 for o in select value from jsonb_array_elements(obras) loop
  if exists(select 1 from jsonb_array_elements(s->'records') where lower(rtrim(trim(value->>'title'),'?'))=lower(rtrim(o->>'titulo','?'))) then
   raise exception 'Já existe uma obra com o título "%". Confira no admin antes de rodar.',o->>'titulo';
  end if;
  if exists(select 1 from jsonb_array_elements(s->'placements') where value->>'roomId'=sala and value->>'slotId'=o->>'lugar') then
   raise exception 'A posição de "%" (%) já está ocupada.',o->>'titulo',o->>'lugar';
  end if;
 end loop;
 s=jsonb_set(s,'{rooms}',(select jsonb_agg(case when value->>'id'=sala
   then value||jsonb_build_object('pedestalSlots',greatest(coalesce((value->>'pedestalSlots')::integer,2),posicoes)) else value end order by n)
  from jsonb_array_elements(s->'rooms') with ordinality t(value,n)));
 for o in select value||jsonb_build_object(
   'id','00000000-0000-4000-8000-'||lpad((1000+(value->>'numero')::integer)::text,12,'0'),
   'midia','00000000-0000-4000-8000-'||lpad((1100+(value->>'numero')::integer)::text,12,'0'),
   'montagem','00000000-0000-4000-8000-'||lpad((1200+(value->>'numero')::integer)::text,12,'0')) from jsonb_array_elements(obras) loop
  -- Só um aviso: "Montar como na exposição", no admin, resolve.
  for perto in select t.value->>'title' from jsonb_array_elements(s->'placements') p join jsonb_array_elements(s->'records') t on t.value->>'id'=p.value->>'recordId'
   where p.value->>'roomId'=sala and t.value->>'status'<>'archived'
    and abs((p.value->'position'->>0)::numeric-(o->>'x')::numeric)<0.5
    and abs((p.value->'position'->>2)::numeric+(r->>'order')::integer*12-(o->>'z')::numeric)<1.2 loop
   raise notice '"%" está a menos de 1,2 m de "%": confira na tela se não se encostam.',perto,o->>'titulo';
  end loop;
  s=jsonb_set(s,'{records}',(s->'records')||jsonb_build_array(jsonb_build_object(
   'id',o->>'id','title',o->>'titulo','year',o->'ano','description',o->>'descricao','kind','Obra têxtil',
   'credits',jsonb_build_array(jsonb_build_object('artistId',artista,'role','artista')),'creditNote','','status','published',
   'source','https://www.transgressoesdegenero.com/obras/'||(o->>'numero')||'/',
   'technicalDetails',jsonb_build_object('technique','Mista','dimensions',o->>'dimensoes','materials',o->>'materiais'))));
  s=jsonb_set(s,'{media}',(s->'media')||jsonb_build_array(jsonb_build_object(
   'id',o->>'midia','recordId',o->>'id','type','model','modelFormat','glb','src','/art/linscker/'||(o->>'arquivo'),'alt',o->>'alt','rights','preview',
   'attribution','Linscker Marim — Entre Fios & Tramas. Modelo 3D fornecido e ajustado pela equipe do museu, que refez a inscrição em miçangas a partir de uma foto da obra; autoria do modelo não informada. Autorização editorial pendente.')));
  s=jsonb_set(s,'{placements}',(s->'placements')||jsonb_build_array(jsonb_build_object(
   'id',o->>'montagem','recordId',o->>'id','mediaId',o->>'midia','roomId',sala,'slotId',o->>'lugar','presentation','floor',
   'position',jsonb_build_array(o->'x',o->'y',(o->>'z')::numeric-(r->>'order')::integer*12),
   'rotation',jsonb_build_array(0,o->'giro',0),
   'scale',jsonb_build_array(o->'tamanho',o->'tamanho',o->'tamanho'))));
 end loop;
 perform desvio_private.commit_edit(c,s,'save_record');
end $$;
