-- Troca frases técnicas ou vencidas por outras simples: o aviso do início e o
-- fim da descrição das obras. NÃO é uma migração e não roda sozinho. Rode uma
-- vez, como postgres.
--
-- Só mudam os trechos abaixo, onde ainda estiverem iguais; o que foi editado no
-- admin fica como está. Rodar de novo não faz nada.
do $$
declare
 c public.desvio_collections; s jsonb; n jsonb; begin
 c=desvio_private.lock_collection((select revision from public.desvio_collections where id=desvio_private.collection_id()));
 s=desvio_private.snapshot(c.draft_version);
 n=s;
 if s->'exhibition'->>'notice'='Prévia curatorial independente. Painéis editoriais sem reproduzir obras originais.' then
  n=jsonb_set(n,'{exhibition,notice}','""');
 end if;
 n=jsonb_set(n,'{records}',(select jsonb_agg(jsonb_set(value,'{description}',to_jsonb(
   replace(replace(replace(value->>'description',
    'Síntese editorial a partir do texto da artista no catálogo da exposição.',
    'Texto do museu, a partir do que a artista escreveu no catálogo da exposição.'),
    'Descrição editorial a partir da imagem.',
    'Descrição feita pelo museu a partir da imagem.'),
    'Videoarte de 2024 listada no catálogo Panorama 7, cujo texto aborda as relações entre ego, id e superego.',
    'Videoarte sobre as relações entre ego, id e superego, apresentada no catálogo Panorama 7.'))) order by i)
  from jsonb_array_elements(s->'records') with ordinality t(value,i)));
 if n=s then
  raise notice 'Os textos já estão assim, ou foram editados. Nada mudou.';
  return;
 end if;
 perform desvio_private.commit_edit(c,n,'save_record');
end $$;
