-- Coloca no museu três obras 3D de Linscker Marim: "Olhar de Retorno",
-- "TODAFEITAELAÉPERFEITA?" e "Anatomicamente Estigmatizada". NÃO é uma migração
-- e não roda sozinho. Rode uma vez, como postgres, depois de publicar o site com
-- os arquivos de public/art/linscker/*.glb.
--
-- Entram as três ou nenhuma, já publicadas, nos lugares que tiveram na exposição
-- (src/domain/scenography.ts). As outras obras não mudam. Rodar de novo não faz
-- nada. Para voltar atrás, desative as obras no admin.
do $$
declare
 sala constant text:='00000000-0000-4000-8000-000000000010';
 artista constant text:='00000000-0000-4000-8000-000000000001';
 -- Posições em metros a partir do centro da sala, como em mountAt.
 obras constant jsonb:=$obras$[
  {
   "numero": 4, "titulo": "Olhar de Retorno", "ano": 2023, "arquivo": "olhar-de-retorno.glb",
   "descricao": "Um rosto em relevo, percorrido por linhas de bordado, devolve o olhar de quem o observa. A obra parte da procura da artista por alguém em quem se reconhecer e trata o ver e o ser visto como uma troca. Síntese editorial a partir do texto da artista no catálogo da exposição.",
   "alt": "Relevo de um rosto rosa percorrido por linhas vermelhas, com uma abertura em forma de amêndoa na testa, sobre base oval magenta contornada por contas e renda rosa.",
   "dimensoes": "37 × 33 cm", "materiais": "Base em MDF, tecido, gesso, tinta spray, linha de bordar, renda e aplicações em pérola.",
   "lugar": "pedestal-5", "x": -4.75, "y": 1.33, "z": 0.8, "giro": 1.5707963267948966, "tamanho": 0.4933333333333333
  },
  {
   "numero": 5, "titulo": "TODAFEITAELAÉPERFEITA?", "ano": 2023, "arquivo": "todafeitaelaeperfeita.glb",
   "descricao": "Retrato em uma tela de retalhos costurados, com cabelos de linha, maquiagem marcada e colar. A obra aborda a pressão estética sobre corpos trans e questiona a busca por validação externa. Síntese editorial a partir do texto da artista no catálogo da exposição.",
   "alt": "Tela vertical de retalhos vermelhos, roxos e laranja, com o rosto de uma figura feminina de longos cabelos de linha rosa, olhos maquiados, lábios escuros, colar de contas e decote bordô.",
   "dimensoes": "40 × 20 cm", "materiais": "Tinta acrílica sobre tela, tecido, algodão, linha de bordar e apliques.",
   "lugar": "pedestal-4", "x": -4.783, "y": 1.3, "z": 2.9, "giro": 1.5707963267948966, "tamanho": 0.5333333333333333
  },
  {
   "numero": 8, "titulo": "Anatomicamente Estigmatizada", "ano": 2024, "arquivo": "anatomicamente-estigmatizada.glb",
   "descricao": "Máscara de retalhos com ornamento de cabeça em tecido vermelho, bordado e cercado de tule. Os elementos genitais esculpidos no rosto tornam visível a redução das pessoas trans à sua anatomia e questionam os estigmas que a acompanham. Síntese editorial a partir do texto da artista no catálogo da exposição.",
   "alt": "Máscara de retalhos em tons de rosa, com dois pênis esculpidos na testa e uma vulva no lugar da boca, sob um ornamento vermelho com linhas brancas e contas rosas, contornado por um babado claro.",
   "dimensoes": "52 × 56 cm", "materiais": "Tecido, atadura gessada, goma para tecido, algodão, tinta acrílica, linha de bordado e apliques.",
   "lugar": "pedestal-6", "x": 4.734, "y": 1.31, "z": -1.5, "giro": -1.5707963267948966, "tamanho": 0.56
  }
 ]$obras$;
 -- pedestal-6 é a sétima posição para objetos 3D.
 posicoes constant integer:=7;
 c public.desvio_collections; s jsonb; r jsonb; o jsonb; perto text; ids text[]; begin
 c=desvio_private.lock_collection((select revision from public.desvio_collections where id=desvio_private.collection_id()));
 s=desvio_private.snapshot(c.draft_version);
 select array_agg('00000000-0000-4000-8000-'||lpad((1000+(value->>'numero')::integer)::text,12,'0')) into ids from jsonb_array_elements(obras);
 if exists(select 1 from jsonb_array_elements(s->'records') where value->>'id'=any(ids)) then
  raise notice 'As obras já estão no acervo. Nada mudou.';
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
   'attribution','Linscker Marim — Entre Fios & Tramas. Modelo 3D fornecido pela equipe do museu; autoria do modelo não informada. Autorização editorial pendente.')));
  s=jsonb_set(s,'{placements}',(s->'placements')||jsonb_build_array(jsonb_build_object(
   'id',o->>'montagem','recordId',o->>'id','mediaId',o->>'midia','roomId',sala,'slotId',o->>'lugar','presentation','floor',
   'position',jsonb_build_array(o->'x',o->'y',(o->>'z')::numeric-(r->>'order')::integer*12),
   'rotation',jsonb_build_array(0,o->'giro',0),
   'scale',jsonb_build_array(o->'tamanho',o->'tamanho',o->'tamanho'))));
 end loop;
 perform desvio_private.commit_edit(c,s,'save_record');
end $$;
