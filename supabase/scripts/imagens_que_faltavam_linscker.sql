-- Põe imagens de verdade no lugar das três que faltavam na sala de Linscker
-- Marim: o cartaz em "Entre Fios & Tramas", uma cena em "Emaranhados Psíquicos"
-- e a obra "Aquendada", que ainda não estava no museu, com foto e ficha do
-- catálogo. NÃO é uma migração e não roda sozinho. Rode uma vez, como postgres,
-- depois de publicar o site com os arquivos .webp em public/art/linscker.
--
-- Entra tudo ou nada, já publicado. As outras obras não mudam e rodar de novo
-- não faz nada. Para voltar atrás, mude "voltar" para true, logo abaixo, e rode
-- outra vez: os dois desenhos voltam e "Aquendada" sai do museu.
do $$
declare
 voltar constant boolean:=false;
 sala constant text:='00000000-0000-4000-8000-000000000010';
 aquendada constant text:='00000000-0000-4000-8000-000000001006';
 lugar constant text:='wall-right-4';
 trocas constant jsonb:=$trocas$[
  {"obra": "00000000-0000-4000-8000-000000000100", "titulo": "Entre Fios & Tramas",
   "antes": {"src": "/art/desvio-fios.svg", "rights": "reference", "alt": "Painel editorial: Entre Fios & Tramas: TRANSgressões de Gênero", "attribution": "Equipe Desvio"},
   "depois": {"src": "/art/linscker/entre-fios-e-tramas.webp", "rights": "preview", "alt": "Cartaz da exposição: por uma abertura oval em um tecido rosa, vê-se de perto um rosto de malha com olhos contornados por contas. No alto, o título Entre Fios & Tramas, TRANSgressões de Gênero; embaixo, as marcas FARM, Instituto Precisa Ser e Cria.", "attribution": "Cartaz da exposição Entre Fios & Tramas — TRANSgressões de Gênero, de Linscker Marim. Identidade visual: Vih Angel, segundo a ficha técnica do catálogo."}},
  {"obra": "00000000-0000-4000-8000-000000000101", "titulo": "Emaranhados Psíquicos",
   "antes": {"src": "/art/desvio-emaranhados.svg", "rights": "reference", "alt": "Painel editorial: Emaranhados Psíquicos", "attribution": "Equipe Desvio"},
   "depois": {"src": "/art/linscker/emaranhados-psiquicos.webp", "rights": "preview", "alt": "Cena da videoarte: de perfil, uma figura de malha rosa que cobre a cabeça, com olhos contornados por pérolas e boca de contas magenta, ergue uma seringa e olha para ela.", "attribution": "Cena da videoarte Emaranhados Psíquicos, de Linscker Marim. Imagens: Vitor Costa (captura e edição) e Alice Anayumi (direção fotográfica), segundo a ficha técnica do catálogo."}}
 ]$trocas$;
 ficha constant jsonb:=$ficha${"id": "00000000-0000-4000-8000-000000001006", "title": "Aquendada", "year": 2023, "description": "Uma genitália modelada e pintada, sobre uma base redonda, fica coberta por um tule rosa transparente e amarrada com um laço. No pajubá, aquendar é esconder: entre travestis, comprimir a genitália para disfarçar o volume. Ao cobrir com um véu o que continua à vista, a obra pergunta quem esconde, e de quem. Síntese editorial a partir do texto da artista no catálogo da exposição.", "kind": "Obra têxtil", "credits": [{"artistId": "00000000-0000-4000-8000-000000000001", "role": "artista"}], "creditNote": "", "status": "published", "source": "https://www.transgressoesdegenero.com/obras/6/", "technicalDetails": {"technique": "Mista", "dimensions": "22 × 22 × 60 cm", "materials": "Base em MDF, massa para escultura, tinta acrílica, tule, renda, linha de bordado e apliques."}}$ficha$;
 midia constant jsonb:=$midia${"id": "00000000-0000-4000-8000-000000001106", "recordId": "00000000-0000-4000-8000-000000001006", "type": "image", "src": "/art/linscker/aquendada.webp", "alt": "Peça alta e estreita: sobre uma base redonda magenta, contornada por flores de tecido, um pênis modelado em tons de bege e rosa aparece através de um tule rosa. O tule é preso por um laço cor de pêssego e se abre para cima como uma taça, com renda na borda.", "rights": "preview", "attribution": "Obra: Linscker Marim, Entre Fios & Tramas — TRANSgressões de Gênero. Foto: Vitor Costa (captura e edição) e Alice Anayumi (direção fotográfica), segundo a ficha técnica do catálogo."}$midia$;
 de constant text:=case when voltar then 'depois' else 'antes' end;
 para constant text:=case when voltar then 'antes' else 'depois' end;
 c public.desvio_collections; s jsonb; r jsonb; o jsonb; atual text; prontas integer:=0; existe boolean; begin
 c=desvio_private.lock_collection((select revision from public.desvio_collections where id=desvio_private.collection_id()));
 s=desvio_private.snapshot(c.draft_version);
 select value into r from jsonb_array_elements(s->'rooms') where value->>'id'=sala;
 if r is null then raise exception 'A sala de Linscker não existe.'; end if;
 -- Confere tudo antes de mudar qualquer coisa.
 for o in select value from jsonb_array_elements(trocas) loop
  select value->>'src' into atual from jsonb_array_elements(s->'media') where value->>'recordId'=o->>'obra';
  if atual=o->para->>'src' then prontas=prontas+1;
  elsif atual is distinct from o->de->>'src' then
   raise exception 'A imagem de "%" não é a esperada. Confira no admin antes de rodar.',o->>'titulo';
  end if;
 end loop;
 existe=exists(select 1 from jsonb_array_elements(s->'records') where value->>'id'=aquendada);
 if prontas=jsonb_array_length(trocas) and existe is distinct from voltar then raise notice 'As obras já estão assim. Nada mudou.'; return; end if;
 if not voltar and not existe then
  if exists(select 1 from jsonb_array_elements(s->'records') where lower(trim(value->>'title'))='aquendada') then
   raise exception 'Já existe uma obra com o título "Aquendada". Confira no admin antes de rodar.';
  end if;
  if exists(select 1 from jsonb_array_elements(s->'placements') where value->>'roomId'=sala and value->>'slotId'=lugar) then
   raise exception 'A posição de "Aquendada" já está ocupada por outra obra.';
  end if;
 end if;
 -- A autorização registrada para um arquivo não vale para o outro.
 s=jsonb_set(s,'{media}',(select jsonb_agg(case when troca is null then t.value else (t.value-'authorization')||(troca->para) end order by n)
  from jsonb_array_elements(s->'media') with ordinality t(value,n)
  left join lateral (select x.value troca from jsonb_array_elements(trocas) x where x.value->>'obra'=t.value->>'recordId') y on true));
 if voltar then
  s=jsonb_set(s,'{records}',(select jsonb_agg(value order by n) from jsonb_array_elements(s->'records') with ordinality t(value,n) where value->>'id'<>aquendada));
  s=jsonb_set(s,'{media}',(select jsonb_agg(value order by n) from jsonb_array_elements(s->'media') with ordinality t(value,n) where value->>'recordId'<>aquendada));
  s=jsonb_set(s,'{placements}',(select jsonb_agg(value order by n) from jsonb_array_elements(s->'placements') with ordinality t(value,n) where value->>'recordId'<>aquendada));
 elsif not existe then
  -- wall-right-4 é a quinta posição da parede.
  s=jsonb_set(s,'{rooms}',(select jsonb_agg(case when value->>'id'=sala
    then value||jsonb_build_object('wallSlots',greatest(coalesce((value->>'wallSlots')::integer,3),5)) else value end order by n)
   from jsonb_array_elements(s->'rooms') with ordinality t(value,n)));
  s=jsonb_set(s,'{records}',(s->'records')||jsonb_build_array(ficha));
  s=jsonb_set(s,'{media}',(s->'media')||jsonb_build_array(midia));
  -- Em metros a partir do centro da sala, como em mountAt.
  s=jsonb_set(s,'{placements}',(s->'placements')||jsonb_build_array(jsonb_build_object(
   'id','00000000-0000-4000-8000-000000001206','recordId',aquendada,'mediaId',midia->>'id','roomId',sala,'slotId',lugar,'presentation','frame',
   'position',jsonb_build_array(-4.8,1.7,-4.5-(r->>'order')::integer*12),
   'rotation',jsonb_build_array(0,1.5707963267948966,0),
   'scale',jsonb_build_array(0.42,0.42,0.42))));
 end if;
 perform desvio_private.commit_edit(c,s,'save_record');
end $$;
