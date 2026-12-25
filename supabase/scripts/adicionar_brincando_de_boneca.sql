-- Coloca no museu a obra "Brincando de boNECA", de Linscker Marim: a montagem de
-- fotografias da parede esquerda. NÃO é uma migração e não roda sozinho. Rode uma
-- vez, como postgres, depois de publicar o site com o arquivo
-- public/art/linscker/brincando-de-boneca.jpg.
--
-- Entra já publicada, no lugar que teve na exposição (src/domain/scenography.ts).
-- As outras obras não mudam. Rodar de novo não faz nada. Para voltar atrás,
-- desative a obra no admin.
--
-- Sem ano, técnica, materiais e fonte: não estão no site nem nos textos da
-- exposição. Complete no admin depois de confirmar com a artista.
do $$
declare
 sala constant text:='00000000-0000-4000-8000-000000000010';
 artista constant text:='00000000-0000-4000-8000-000000000001';
 obra constant text:='00000000-0000-4000-8000-000000001009';
 midia constant text:='00000000-0000-4000-8000-000000001109';
 montagem constant text:='00000000-0000-4000-8000-000000001209';
 titulo constant text:='Brincando de boNECA';
 lugar constant text:='wall-left-5';
 -- wall-left-5 é a sexta posição da parede esquerda.
 posicoes constant integer:=6;
 -- Posição em metros a partir do centro da sala, como em mountAt.
 x constant numeric:=-4.8; y constant numeric:=1.7; z constant numeric:=-1.1;
 -- 1,00 x 0,60 m na parede.
 tamanho constant numeric:=0.532;
 c public.desvio_collections; s jsonb; r jsonb; perto text; begin
 c=desvio_private.lock_collection((select revision from public.desvio_collections where id=desvio_private.collection_id()));
 s=desvio_private.snapshot(c.draft_version);
 if exists(select 1 from jsonb_array_elements(s->'records') where value->>'id'=obra) then
  raise notice 'A obra já está no acervo. Nada mudou.';
  return;
 end if;
 select value into r from jsonb_array_elements(s->'rooms') where value->>'id'=sala;
 if r is null then raise exception 'A sala de Linscker não existe.'; end if;
 if exists(select 1 from jsonb_array_elements(s->'records') where lower(trim(value->>'title'))=lower(titulo)) then
  raise exception 'Já existe uma obra com o título "%". Confira no admin antes de rodar.',titulo;
 end if;
 if exists(select 1 from jsonb_array_elements(s->'placements') where value->>'roomId'=sala and value->>'slotId'=lugar) then
  raise exception 'A posição de "%" (%) já está ocupada.',titulo,lugar;
 end if;
 -- Só um aviso: "Montar como na exposição", no admin, resolve.
 for perto in select t.value->>'title' from jsonb_array_elements(s->'placements') p join jsonb_array_elements(s->'records') t on t.value->>'id'=p.value->>'recordId'
  where p.value->>'roomId'=sala and t.value->>'status'<>'archived'
   and abs((p.value->'position'->>0)::numeric-x)<0.5
   and abs((p.value->'position'->>2)::numeric+(r->>'order')::integer*12-z)<1.2 loop
  raise notice '"%" está a menos de 1,2 m de "%": confira na tela se não se encostam.',perto,titulo;
 end loop;
 s=jsonb_set(s,'{rooms}',(select jsonb_agg(case when value->>'id'=sala
   then value||jsonb_build_object('wallSlots',greatest(coalesce((value->>'wallSlots')::integer,3),posicoes)) else value end order by n)
  from jsonb_array_elements(s->'rooms') with ordinality t(value,n)));
 s=jsonb_set(s,'{records}',(s->'records')||jsonb_build_array(jsonb_build_object(
  'id',obra,'title',titulo,'year',null,
  'description','Montagem de fotografias em que a mesma figura, vestida de malha rosa da cabeça aos pés, com máscara e genitália de tecido, se repete dez vezes. Em ponte, de pernas para o ar, deitada ou apoiada nos braços, ela muda de pose como uma boneca nas mãos de quem brinca. Descrição editorial a partir da imagem.',
  'kind','Fotoperformance',
  'credits',jsonb_build_array(jsonb_build_object('artistId',artista,'role','artista')),'creditNote','','status','published',
  'technicalDetails',jsonb_build_object('technique','','dimensions','60 × 100 cm','materials',''))));
 s=jsonb_set(s,'{media}',(s->'media')||jsonb_build_array(jsonb_build_object(
  'id',midia,'recordId',obra,'type','image','src','/art/linscker/brincando-de-boneca.jpg',
  'alt','Dez recortes fotográficos de uma figura coberta por malha rosa, com contas em volta dos olhos e sobre a boca e genitália de tecido, em poses acrobáticas, deitada ou apoiada nos braços, sobre fundo rosa-claro.',
  'rights','preview',
  'attribution','Linscker Marim — Entre Fios & Tramas. Imagem: arquivo de impressão fornecido pela equipe do museu. Crédito fotográfico não informado. Autorização editorial pendente.')));
 s=jsonb_set(s,'{placements}',(s->'placements')||jsonb_build_array(jsonb_build_object(
  'id',montagem,'recordId',obra,'mediaId',midia,'roomId',sala,'slotId',lugar,'presentation','frame',
  'position',jsonb_build_array(x,y,z-(r->>'order')::integer*12),
  'rotation',jsonb_build_array(0,1.5707963267948966,0),
  'scale',jsonb_build_array(tamanho,tamanho,tamanho))));
 perform desvio_private.commit_edit(c,s,'save_record');
end $$;
