# Supabase do Desvio

As cinco migrações iniciais foram aplicadas em **Desvio Museu Virtual** (`rptvhzdbenwrnhxhrfjb`), na conta conectada “Linscker Museu”, em 14/10/2026. As migrações posteriores também estão aplicadas, incluindo a atualização de 04/11/2026. Não execute novamente nenhuma delas neste banco.

1. `20261014013434_desvio_collection.sql`: acervo, edições, permissões e operações editoriais.
2. `20261014013655_desvio_storage.sql`: Storage privado.
3. `20261014171252_desvio_multimedia.sql`: vídeo, modelos e narração.
4. `20261014183336_desvio_existing_catalog.sql`: os 10 registros existentes, incluindo as três obras de Linscker, e importação inicial do rascunho local.
5. `20261014183748_desvio_admin_bootstrap.sql`: concessão inicial de administrador por e-mail confirmado.

A leitura anônima pela Data API foi verificada: 10 registros publicados, três salas e nenhum rascunho exposto. As imagens históricas continuam em `public/art/`; seus endereços e metadados estão no banco. Novos arquivos enviados pelo admin ficam no Storage.

## Entrar e migrar suas edições

1. Reinicie o servidor local, abra `/admin` e escolha **Criar minha conta**. Use o e-mail reservado nesta sessão e defina sua própria senha.
2. Confirme o e-mail recebido pelo Supabase e entre. O vínculo de administrador é concedido após a confirmação; outras contas não recebem acesso editorial automaticamente.
3. No mesmo navegador e endereço onde fez as edições antigas, clique em **Importar rascunho deste navegador**, antes de fazer outras alterações remotas. A cópia local é preservada e a edição publicada não é substituída.
4. Reenvie modelos e áudios temporários. Endereços `blob:` não contêm um arquivo recuperável após encerrar a sessão. Imagens persistidas em base64 são enviadas ao Storage na importação.
5. Revise os dados, envie para revisão e publique para atualizar o museu público. Salvar rascunho atualiza somente a prévia administrativa.

A importação inicial é bloqueada depois da primeira alteração remota para evitar sobrescrever trabalho. As reproduções de Linscker continuam marcadas como prévia; a próxima publicação exige resolver as autorizações de reprodução e de narração.

Em Authentication → URL Configuration, permita os endereços de retorno `/admin` do desenvolvimento e do domínio publicado. Se a confirmação retornar para um endereço diferente, volte ao `/admin` deste projeto e entre.

## Variáveis do site

O `.env.local` desta máquina e as variáveis da Vercel (produção, preview e desenvolvimento) já apontam para o projeto correto. A configuração da Vercel passa a valer no próximo build; o deploy atual não é reconstruído automaticamente. Para outra máquina ou hospedagem:

```dotenv
VITE_DATA_MODE=supabase
VITE_SUPABASE_URL=https://rptvhzdbenwrnhxhrfjb.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=CHAVE_PUBLICA_DO_PROJETO
```

Use a publishable key ou `anon`; nunca `service_role` ou secret key no frontend. Reinicie o servidor/refaça o build após alterar variáveis. Em Data API, exponha `public` e mantenha `desvio_private` fora dos schemas expostos. O modo `demo` é opcional e explícito; erros remotos não acionam fallback local.

## Outras contas de curadoria

Um operador pode conceder acesso usando o UUID da conta Auth:

```sql
insert into public.desvio_memberships(user_id, role)
values ('UUID_REAL_DA_CONTA', 'curator');
```

O e-mail reservado é configurado privadamente pelo operador, fora das migrações versionadas. A concessão inicial só pode ser reivindicada uma vez.

Para instalar em outro banco vazio, execute todos os arquivos de `supabase/migrations/` na ordem do nome. O arquivo `20261014183748_desvio_admin_bootstrap.sql` instala o mecanismo de concessão, mas não configura um e-mail. Não reaplique instalações existentes. Consulte [SUPABASE.md](SUPABASE.md) para limites e políticas.

## Migrações posteriores

- `20261014200000_desvio_replace_draft_from_local.sql`: importar o acervo local depois de haver edições remotas.
- `20261014210000_desvio_record_status.sql`: status por obra.
- `20261015090000_desvio_artist_accounts.sql`: contas de artista.
- `20261103090000_desvio_schema_improvements.sql`: **aplicada em 04/11/2026** no projeto `rptvhzdbenwrnhxhrfjb`, registrada no histórico do Supabase como `20261104140709_desvio_schema_improvements`. O que mudou:
  - **Remover acesso** deixa de falhar para quem já editou: o histórico fica, sem o vínculo com a conta.
  - Edições públicas sem uso são **apagadas de vez**: as antigas, ao aplicar, e a atual, a cada vez que a exposição sai do ar. O rascunho não é afetado, e a edição pública é recriada ao colocar no ar de novo.
  - Novos índices e checagens de integridade. Se algum dado existente não passar, a migração para com erro e nada é alterado.
  - Um único validador e funções comuns para os comandos da curadoria e de artista. A legenda `.vtt` passa a ser validada também no servidor, e a importação local passa a exigir o mesmo das obras publicadas.
  - Saem funções sem uso (`desvio_import_local`, `desvio_remove_artist_account`) e o tipo `application/octet-stream` do bucket, já que os modelos sempre chegam como GLB.

  A aplicação foi validada em 04/11/2026. Não havia versões órfãs a excluir; o rascunho (12 obras) e a edição pública (11 obras) foram preservados, com revisão `8`. As novas funções `desvio_private.commit_edit` e `desvio_private.validate_snapshot(jsonb)` foram verificadas, assim como a remoção das antigas. A consulta pública continuou retornando 11 obras e 3 salas. Não reaplique a migração.

- `20261110090000_desvio_room_editor.sql`: **aplicada em 25/12/2026**. Habilita o editor 3D da sala (luzes, cores e posição das obras), a revisão com comentário da curadoria e o perfil editado pela própria artista. Não altera dados: salas sem luzes configuradas continuam com a luz original.

  Em um banco sem ela, o site continua funcionando, mas salvar a montagem da sala, aprovar ou devolver uma obra e salvar o perfil da artista mostram erro de "Operação desconhecida" ou "não permitida".

- `20261224090000_desvio_room_capacity.sql`: **aplicada em 25/12/2026**. Aumenta de 4 para 10 o número de objetos 3D por sala, para caberem todas as peças de "Entre Fios & Tramas". Não altera dados. Sem ela, o site e o botão "Montar como na exposição" funcionam; só não dá para salvar uma sala com mais de 4 objetos 3D.

- `20261225090000_desvio_chat.sql`: conversa entre visitantes. **Aplicada.**
- `20261226090000_desvio_chat_accounts.sql`: **aplicada em 25/12/2026**. Escrever na conversa passa a exigir conta. Depende da anterior. No painel do Supabase, em Authentication, deixe ligado "Allow new users to sign up" e desligue "Confirm email". A concessão inicial de administração deixa de valer quando já existe uma pessoa administradora; em um banco vazio, crie essa conta antes de abrir os cadastros.
- `20261227090000_desvio_mural.sql`: **aplicada em 25/12/2026**. Mural de assinaturas da recepção: uma tabela nova e as funções que o site e o admin usam. Depende de `desvio_chat`. Não altera dados. Sem ela, o museu funciona e a parede diz que o mural abre em breve.
- `20270101090000_desvio_badges.sql`: **aplicada em 01/01/2027**. Crachás no museu: tabelas da equipe e das escolhas de quem visita, e as funções que o site usa. O crachá vem do banco pelo número da visita, então ninguém consegue se passar pela equipe. Depende de `desvio_chat_accounts`. Não altera dados. Sem ela, o museu funciona sem crachás.
- `20270102090000_desvio_survey.sql`: **ainda não aplicada**. Pesquisa de público: guarda as respostas sem nome, sem conta e só com o mês, e dá à curadoria apenas os totais, a partir de 5 respostas. Também faz o crachá de quem tem conta aparecer com a conversa desligada. Depende de `desvio_badges`. Não altera dados. Sem ela, o museu funciona, mas enviar a pesquisa dá erro.

## Tarefas avulsas

- `supabase/scripts/desativar_obras_do_sol.sql`: tira do ar as três obras de O Sol, sem apagar nada (ficam "Desativadas" no admin). Não é uma migração. **Ainda não executado.** O mesmo resultado se consegue pelo admin, em Obras.
- `supabase/scripts/desativar_transformacao.sql`: tira do ar "Trans•forma•ação", a obra que estava na sala "Arquivos em movimento", onde agora fica a gaiola. Nada é apagado: ela fica "Desativada" no admin e, para voltar, basta mudar o status em Obras. Também sai do acervo. Rodar de novo não muda nada. Não é uma migração. Rode só depois de publicar o site com a gaiola, para a sala não ficar vazia. **Executado em 25/12/2026.**
- `supabase/scripts/montar_sala_linscker.sql`: leva as cinco obras que já estão na sala de Linscker Marim aos lugares da exposição, como o botão "Montar como na exposição". Rode antes do próximo, senão as obras 3D ficam por cima de quadros. Não é uma migração. **Executado em 25/12/2026.**
- `supabase/scripts/adicionar_obras_3d_linscker.sql`: põe no museu, já publicadas, as três obras 3D de Linscker Marim, nos lugares da exposição, e deixa a sala com 7 posições para objetos 3D. Entram as três ou nenhuma; rodar de novo não muda nada. Não é uma migração. Rode só depois de publicar o site com os arquivos `.glb`. **Executado em 25/12/2026.**
- `supabase/scripts/adicionar_brincando_de_boneca.sql`: põe no museu, já publicada, a montagem de fotografias "Brincando de boNECA", de Linscker Marim, no lugar da exposição, e deixa a sala com 6 posições em cada parede. Entra sem ano, técnica, materiais e fonte, a confirmar com a artista. Rodar de novo não muda nada. Não é uma migração. Rode só depois de publicar o site com `public/art/linscker/brincando-de-boneca.jpg`. **Executado em 25/12/2026.**
- `supabase/scripts/boneca_em_3d_linscker.sql`: troca a imagem de "A Neca da Boneca" pela reconstituição 3D, que flutua no meio da sala. Só mudam a mídia e a montagem dessa obra; para com erro se ela não estiver como `montar_sala_linscker.sql` a deixou, e rodar de novo não muda nada. Para voltar à imagem, mude `voltar` para `true` no começo do arquivo e rode outra vez. Não é uma migração. Rode só depois de publicar o site com `a-neca-da-boneca.glb`. **Executado em 25/12/2026.**
- `supabase/scripts/retificada_em_3d_linscker.sql`: troca a imagem de "Retificada" pela certidão em 3D, no mesmo lugar da parede. Funciona como o anterior, inclusive para voltar à imagem. Não é uma migração. Rode só depois de publicar o site com `retificada.glb`. **Executado em 25/12/2026.**
- `supabase/scripts/adicionar_balaio_de_bubu.sql`: põe no museu, já publicada, a obra 3D "Balaio de Bubu", de Linscker Marim, no lugar da exposição, e deixa a sala com 8 posições para objetos 3D. Rodar de novo não muda nada. Não é uma migração. Rode só depois de publicar o site com `balaio-de-bubu.glb`. **Executado em 25/12/2026.**
- `supabase/scripts/creditos_da_boneca_linscker.sql`: acerta os créditos e o texto alternativo de "A Neca da Boneca", que diziam que a reconstituição 3D não tinha a genitália de tecido. Textos editados no admin ficam como estão, e rodar de novo não muda nada. Não é uma migração. Rode só depois de publicar o site com a boneca refeita. **Executado em 25/12/2026.**
- `supabase/scripts/textos_em_linguagem_simples.sql`: tira o aviso vencido do início e troca frases técnicas no fim da descrição das obras. Só muda o que ainda estiver igual; rodar de novo não muda nada. Não é uma migração. **Executado em 25/12/2026.**
- `supabase/scripts/percurso_sala_linscker.sql`: leva as dez obras da sala de Linscker Marim aos lugares do percurso desenhado pela artista e troca a imagem de "Além das Amarras" pela figura em 3D. Para com erro se alguma obra não estiver onde estava em 25/12/2026, e rodar de novo não muda nada. Para voltar atrás, mude `voltar` para `true` no começo do arquivo. Não é uma migração. Rode logo depois de publicar o site com a parede da entrada, senão as obras ficam fora do lugar. **Executado em 25/12/2026.**
- `supabase/scripts/imagens_que_faltavam_linscker.sql`: troca os dois desenhos provisórios da sala de Linscker Marim por imagens de verdade (o cartaz em "Entre Fios & Tramas" e uma cena em "Emaranhados Psíquicos") e põe no museu, já publicada, a obra "Aquendada", com foto e ficha do catálogo. Entra tudo ou nada; para com erro se a imagem de alguma não for a esperada ou se o lugar estiver ocupado, e rodar de novo não muda nada. Para voltar atrás, mude `voltar` para `true` no começo do arquivo. Não é uma migração. Rode só depois de publicar o site com os arquivos `.webp`. **Já executado em 25/12/2026.**
- `supabase/scripts/aquendada_em_3d_linscker.sql`: troca a foto de "Aquendada" pela reconstituição 3D, sobre a mesinha com pano, e acerta o texto alternativo de "Além das Amarras", que ganhou outro modelo. Para com erro se a obra não estiver como o script anterior a deixou, e rodar de novo não muda nada. Para voltar à foto, mude `voltar` para `true` no começo do arquivo. Não é uma migração. Rode só depois de publicar o site com `aquendada.glb`. **Executado em 01/01/2027.**
- `supabase/scripts/equipe_do_museu.sql`: dá papel de admin, crachá e bonequinho próprios às três contas da equipe. Crie antes as contas no painel (Authentication > Users > Add user) e troque os três endereços só na hora de rodar: eles não podem ficar no repositório. No fim, mostra quais contas estão prontas. Não é uma migração. **Executado em 01/01/2027.**
