-- Leva as obras da sala de Linscker Marim aos lugares do percurso que a artista
-- desenhou (parede com o título na entrada, porta do fundo fechada) e troca a
-- imagem de "Além das Amarras" pela figura em 3D, em pé na mobília rosa. NÃO é
-- uma migração e não roda sozinho. Rode uma vez, como postgres, logo depois de
-- publicar o site com public/art/linscker/alem-das-amarras.glb.
--
-- Só mudam a montagem das dez obras e a mídia dessa; a mudança aparece no museu
-- na hora. Se alguma obra não estiver onde estava em 25/12/2026, nada muda.
-- Rodar de novo não faz nada. Para voltar atrás, mude "voltar" para true, logo
-- abaixo, e rode outra vez.
do $$
declare
 voltar constant boolean:=false;
 sala constant text:='00000000-0000-4000-8000-000000000010';
 figura constant text:='00000000-0000-4000-8000-000000001003';
 -- Posições em metros a partir do centro da sala, como em mountAt.
 obras constant jsonb:=$obras$[
  {"obra": "00000000-0000-4000-8000-000000001002", "titulo": "Retificada",
   "antes": {"slotId": "pedestal-3", "presentation": "floor", "position": [-4.8, 1.37, 4.5], "rotation": [0, 1.570796327, 0], "scale": [0.44, 0.44, 0.44]},
   "depois": {"slotId": "pedestal-3", "presentation": "floor", "position": [-3, 1.37, -5.7], "rotation": [0, 0, 0], "scale": [0.44, 0.44, 0.44]}},
  {"obra": "00000000-0000-4000-8000-000000001005", "titulo": "TODAFEITAELAÉPERFEITA?",
   "antes": {"slotId": "pedestal-4", "presentation": "floor", "position": [-4.783, 1.3, 2.9], "rotation": [0, 1.570796327, 0], "scale": [0.533333333, 0.533333333, 0.533333333]},
   "depois": {"slotId": "pedestal-4", "presentation": "floor", "position": [-0.5, 1.3, -5.683], "rotation": [0, 0, 0], "scale": [0.533333333, 0.533333333, 0.533333333]}},
  {"obra": "00000000-0000-4000-8000-000000001004", "titulo": "Olhar de Retorno",
   "antes": {"slotId": "pedestal-5", "presentation": "floor", "position": [-4.75, 1.33, 0.8], "rotation": [0, 1.570796327, 0], "scale": [0.493333333, 0.493333333, 0.493333333]},
   "depois": {"slotId": "pedestal-5", "presentation": "floor", "position": [-4.75, 1.33, -2.1], "rotation": [0, 1.570796327, 0], "scale": [0.493333333, 0.493333333, 0.493333333]}},
  {"obra": "00000000-0000-4000-8000-000000001008", "titulo": "Anatomicamente Estigmatizada",
   "antes": {"slotId": "pedestal-6", "presentation": "floor", "position": [4.734, 1.31, -1.5], "rotation": [0, -1.570796327, 0], "scale": [0.56, 0.56, 0.56]},
   "depois": {"slotId": "pedestal-6", "presentation": "floor", "position": [4.734, 1.31, -2.6], "rotation": [0, -1.570796327, 0], "scale": [0.56, 0.56, 0.56]}},
  {"obra": "00000000-0000-4000-8000-000000001007", "titulo": "Balaio de Bubu",
   "antes": {"slotId": "pedestal-7", "presentation": "floor", "position": [4.799, 1.4, 0.8], "rotation": [0, -1.570796327, 0], "scale": [0.4, 0.4, 0.4]},
   "depois": {"slotId": "pedestal-7", "presentation": "floor", "position": [4.799, 1.4, -0.3], "rotation": [0, -1.570796327, 0], "scale": [0.4, 0.4, 0.4]}},
  {"obra": "00000000-0000-4000-8000-000000001001", "titulo": "A Neca da Boneca",
   "antes": {"slotId": "pedestal-front", "presentation": "floor", "position": [0, 1.7, 0.2], "rotation": [0, 0, 0], "scale": [1.213333333, 1.213333333, 1.213333333]},
   "depois": {"slotId": "pedestal-front", "presentation": "floor", "position": [0, 1.7, -0.35], "rotation": [0, 0, 0], "scale": [1.213333333, 1.213333333, 1.213333333]}},
  {"obra": "00000000-0000-4000-8000-000000000100", "titulo": "Entre Fios & Tramas: TRANSgressões de Gênero",
   "antes": {"slotId": "wall-left-2", "presentation": "frame", "position": [-3.6, 1.75, 5.7], "rotation": [0, 3.141592654, 0], "scale": [0.5, 0.5, 0.5]},
   "depois": {"slotId": "wall-left-2", "presentation": "frame", "position": [-4.8, 1.75, 4.6], "rotation": [0, 1.570796327, 0], "scale": [0.5, 0.5, 0.5]}},
  {"obra": "00000000-0000-4000-8000-000000001009", "titulo": "Brincando de boNECA",
   "antes": {"slotId": "wall-left-5", "presentation": "frame", "position": [-4.8, 1.7, -1.1], "rotation": [0, 1.570796327, 0], "scale": [0.532, 0.532, 0.532]},
   "depois": {"slotId": "wall-left-5", "presentation": "frame", "position": [-4.8, 1.7, 0.9], "rotation": [0, 1.570796327, 0], "scale": [0.532, 0.532, 0.532]}},
  {"obra": "00000000-0000-4000-8000-000000000101", "titulo": "Emaranhados Psíquicos",
   "antes": {"slotId": "wall-right-0", "presentation": "frame", "position": [3.35, 1.85, 5.7], "rotation": [0, 3.141592654, 0], "scale": [0.9, 0.9, 0.9]},
   "depois": {"slotId": "wall-right-0", "presentation": "frame", "position": [3.4, 1.85, 5.7], "rotation": [0, 3.141592654, 0], "scale": [0.9, 0.9, 0.9]}},
  {"obra": "00000000-0000-4000-8000-000000001003", "titulo": "Além das Amarras",
   "antes": {"slotId": "wall-right-1", "presentation": "frame", "position": [4.8, 1.8, -3.9], "rotation": [0, -1.570796327, 0], "scale": [0.55, 0.55, 0.55]},
   "depois": {"slotId": "pedestal-2", "presentation": "floor", "position": [1.4, 0.26, -2.3], "rotation": [0, 0, 0], "scale": [1.16, 1.16, 1.16]}}
 ]$obras$;
 imagem constant jsonb:=$imagem${"type": "image", "src": "/art/linscker/alem-das-amarras.png", "rights": "preview",
  "alt": "Imagem rosa de um corpo vestido com peça têxtil e máscara, atravessado por fios vermelhos; título Além das Amarras na lateral.",
  "attribution": "Linscker Marim — catálogo Entre Fios & Tramas. Reprodução de demonstração já exibida no site; autorização editorial pendente."}$imagem$;
 modelo constant jsonb:=$modelo${"type": "model", "modelFormat": "glb", "src": "/art/linscker/alem-das-amarras.glb", "rights": "preview",
  "alt": "Figura em pé, em tamanho de gente, coberta por malha rosa da cabeça aos pés, com olhos contornados por pérolas rosa-claro e boca de contas magenta. Veste um espartilho de cetim rosa com abas largas na cintura, sobre as quais apoia as mãos, e babados rígidos nos braços. Cordões vermelhos, roxos e rosa se cruzam sobre o espartilho e pendem até os joelhos.",
  "attribution": "Linscker Marim — Entre Fios & Tramas. Reconstituição 3D aproximada, feita pela equipe do museu a partir de fotos da obra vestida, sem a genitália de tecido que aparece nelas; não é o arquivo da artista. Autorização editorial pendente."}$modelo$;
 de constant text:=case when voltar then 'depois' else 'antes' end;
 para constant text:=case when voltar then 'antes' else 'depois' end;
 midia_de constant jsonb:=case when voltar then modelo else imagem end;
 midia_para constant jsonb:=case when voltar then imagem else modelo end;
 c public.desvio_collections; s jsonb; r jsonb; o jsonb; lugar jsonb; fundo numeric; prontas integer:=0; begin
 c=desvio_private.lock_collection((select revision from public.desvio_collections where id=desvio_private.collection_id()));
 s=desvio_private.snapshot(c.draft_version);
 select value into r from jsonb_array_elements(s->'rooms') where value->>'id'=sala;
 if r is null then raise exception 'A sala de Linscker não existe.'; end if;
 fundo=(r->>'order')::integer*12;
 -- Confere tudo antes de mudar qualquer coisa, com um centímetro de folga.
 for o in select value from jsonb_array_elements(obras) loop
  select value into lugar from jsonb_array_elements(s->'placements') where value->>'recordId'=o->>'obra' and value->>'roomId'=sala;
  if lugar is null then raise exception '"%" não está na sala de Linscker.',o->>'titulo'; end if;
  for i in 0..2 loop
   lugar=jsonb_set(lugar,array['position',i::text],to_jsonb((lugar->'position'->>i)::numeric+case when i=2 then fundo else 0 end));
  end loop;
  if lugar->>'slotId'=o->para->>'slotId' and (select bool_and(abs((lugar->'position'->>n)::numeric-(o->para->'position'->>n)::numeric)<0.01) from generate_series(0,2) n) then
   prontas=prontas+1;
  elsif lugar->>'slotId' is distinct from o->de->>'slotId' or (select bool_or(abs((lugar->'position'->>n)::numeric-(o->de->'position'->>n)::numeric)>=0.01) from generate_series(0,2) n) then
   raise exception '"%" não está como esperado. Confira no admin antes de rodar.',o->>'titulo';
  end if;
 end loop;
 if prontas=jsonb_array_length(obras) then raise notice 'As obras já estão assim. Nada mudou.'; return; end if;
 if not exists(select 1 from jsonb_array_elements(s->'media') where value->>'recordId'=figura and value->>'src'=midia_de->>'src') then
  raise exception 'A mídia de "Além das Amarras" não é a esperada. Confira no admin antes de rodar.';
 end if;
 if exists(select 1 from jsonb_array_elements(s->'placements') p, jsonb_array_elements(obras) n where p.value->>'roomId'=sala
  and p.value->>'slotId'=n.value->para->>'slotId' and not exists(select 1 from jsonb_array_elements(obras) m where m.value->>'obra'=p.value->>'recordId')) then
  raise exception 'Uma das posições já está ocupada por outra obra.';
 end if;
 -- A autorização registrada para um arquivo não vale para o outro.
 s=jsonb_set(s,'{media}',(select jsonb_agg(case when value->>'recordId'=figura
   then (value-'modelFormat'-'authorization')||midia_para else value end order by n)
  from jsonb_array_elements(s->'media') with ordinality t(value,n)));
 s=jsonb_set(s,'{placements}',(select jsonb_agg(case when obra is null or t.value->>'roomId'<>sala then t.value
   else jsonb_set(t.value||(obra->para),'{position,2}',to_jsonb((obra->para->'position'->>2)::numeric-fundo)) end order by n)
  from jsonb_array_elements(s->'placements') with ordinality t(value,n)
  left join lateral (select x.value obra from jsonb_array_elements(obras) x where x.value->>'obra'=t.value->>'recordId') y on true));
 perform desvio_private.commit_edit(c,s,'save_record');
end $$;
