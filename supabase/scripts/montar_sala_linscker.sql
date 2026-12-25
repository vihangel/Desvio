-- Leva as cinco obras que já estão na sala de Linscker aos lugares que tiveram
-- na exposição, o mesmo que o botão "Montar como na exposição" do admin. Abre
-- espaço para as obras 3D de adicionar_obras_3d_linscker.sql. NÃO é uma
-- migração e não roda sozinho: rode uma vez, como postgres, antes daquele.
--
-- Só mudam posição, tamanho e moldura dessas cinco. Rodar de novo não faz nada.
do $$
declare
 sala constant text:='00000000-0000-4000-8000-000000000010';
 -- Obra -> lugar, em metros a partir do centro da sala, como em arrangeAsExhibited.
 lugares constant jsonb:=$lugares${
  "00000000-0000-4000-8000-000000000100": {"slotId":"wall-left-2","position":[-3.6,1.75,5.7],"rotation":[0,3.141592653589793,0],"scale":[0.5,0.5,0.5]},
  "00000000-0000-4000-8000-000000000101": {"slotId":"wall-right-0","position":[3.35,1.85,5.7],"rotation":[0,3.141592653589793,0],"scale":[0.9,0.9,0.9]},
  "00000000-0000-4000-8000-000000001001": {"slotId":"wall-left-1","position":[0,2.35,0.2],"rotation":[0,0,0],"scale":[0.58,0.58,0.58]},
  "00000000-0000-4000-8000-000000001002": {"slotId":"wall-left-0","position":[-4.8,1.7,4.5],"rotation":[0,1.5707963267948966,0],"scale":[0.42,0.42,0.42]},
  "00000000-0000-4000-8000-000000001003": {"slotId":"wall-right-1","position":[4.8,1.8,-3.9],"rotation":[0,-1.5707963267948966,0],"scale":[0.55,0.55,0.55]}
 }$lugares$;
 c public.desvio_collections; antes jsonb; s jsonb; fundo numeric; begin
 c=desvio_private.lock_collection((select revision from public.desvio_collections where id=desvio_private.collection_id()));
 antes=desvio_private.snapshot(c.draft_version);
 select (value->>'order')::integer*12 into fundo from jsonb_array_elements(antes->'rooms') where value->>'id'=sala;
 if fundo is null then raise exception 'A sala de Linscker não existe.'; end if;
 if (select count(*) from jsonb_array_elements(antes->'placements') where value->>'roomId'=sala and lugares ? (value->>'recordId'))<>5 then
  raise exception 'As cinco obras não estão todas na sala. Use "Montar como na exposição", no admin.';
 end if;
 s=jsonb_set(antes,'{placements}',(select jsonb_agg(case when value->>'roomId'=sala and lugares ? (value->>'recordId')
   then jsonb_set(value||(lugares->(value->>'recordId'))||'{"presentation":"frame"}','{position,2}',
    to_jsonb((lugares->(value->>'recordId')->'position'->>2)::numeric-fundo)) else value end order by n)
  from jsonb_array_elements(antes->'placements') with ordinality t(value,n)));
 if s=antes then raise notice 'A sala já está montada assim. Nada mudou.'; return; end if;
 if exists(select 1 from jsonb_array_elements(s->'placements') where value->>'roomId'=sala group by value->>'slotId' having count(*)>1) then
  raise exception 'Outra obra ocupa um desses lugares. Use "Montar como na exposição", no admin.';
 end if;
 perform desvio_private.commit_edit(c,s,'save_room_layout');
end $$;
