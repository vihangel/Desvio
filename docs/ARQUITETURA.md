# Arquitetura do Desvio

## Camadas e dependências

- `domain`: entidades normalizadas, regras editoriais, slots, projeções e contratos. Sem React, navegador, Storage ou SDK Supabase.
- `infrastructure/local`: seed, migração do formato v2, validação dos dados persistidos, repositório local e leitura de arquivos.
- `app`: composição dos serviços, carregamento do acervo e navegação. É o ponto de troca dos adaptadores.
- `features`: páginas, formulários e hooks de coordenação. Recebem repositório e serviço de mídia por contrato; não acessam localStorage nem importam adaptadores.
- `gallery`: renderização Three.js, recursos GLB, movimentação e entrada transitória. Recebe uma projeção de leitura; não conhece persistência nem publicação.
- `shared`: cabeçalho, diálogo e narração de navegador. Não contém regras curatoriais.

`App` coordena as páginas e o diálogo. Não salva dados, monta formulários ou descreve geometria. Galeria e admin são chunks carregados sob demanda.

## Modelo atual

`CollectionRecord` representa um registro curatorial. `credits` referencia IDs de artistas e permite autoria coletiva. `creditNote` complementa os créditos sem simular um perfil cadastrado. Uma pessoa artista pode existir sem conta de usuário.

`MediaAsset` separa imagem/modelo, texto alternativo, créditos e autorização. `src` é resolução de leitura/local; o adaptador remoto armazena `bucket` e `path` e resolve URLs em runtime.

`Placement` relaciona registro, mídia e sala. Salas têm UUID e ordem explícita; slots têm capacidade e tipo. O museu suporta 1–24 salas. Paredes, limites de navegação e capacidade são derivados das salas; reordenação ajusta a posição das obras junto com suas salas.

### Planta do museu

`domain/floorPlan.ts` transforma a lista de salas na planta: recepção na entrada, salas que vão pela ala esquerda e voltam pela direita, a biblioteca ocupando todo o fundo, o espaço de memória atrás dela, ligando as duas alas, e, com número ímpar de salas, um espaço de convívio no lugar vago. A cena, os limites de caminhada, a visita guiada e os dois mapas (o da parede da recepção e o do botão "Mapa") leem essa planta; criar, renomear ou reordenar uma sala no admin muda todos de uma vez.

As posições das obras continuam **gravadas** em coordenadas de corredor (`z = −ordem × 12`), as mesmas do editor. `placeInPlan` as leva para a planta só na hora de exibir, por isso a planta mudou sem migração.

### Recepção

A recepção é fixa: não aparece no admin. A arquitetura, os móveis e as plantas vêm de `src/assets/recepcao.glb`, gerado no Blender por `tools/reception/build.py` com a luz já calculada nas texturas (não custa luz nem sombra no celular). Os textos, o mapa e os letreiros das portas são desenhados pelo site. As medidas do script e de `RECEPTION_SPACE` precisam ser iguais. Se o modelo não carregar, aparecem paredes simples e a visita continua. O texto do painel e o da página Sobre vêm de `shared/aboutMuseum.ts`.

Para refazer o modelo depois de mudar o script:

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P tools/reception/build.py
```

O formulário atual edita uma mídia e uma posição por registro. Os contratos não exigem que URLs ou índices de sala sejam identidade. Múltiplas mídias por registro, participações em outras exposições e versões independentes devem ser implementadas no adaptador remoto e nos respectivos formulários.

## Rascunho e publicação

Cada obra tem status próprio: `published` (no site), `draft` (só equipe) ou `archived` (desativada). O repositório guarda a edição de trabalho em `draft`; após cada operação, `published` é recalculado com as obras publicadas (`domain/publication.ts`, espelhado em `desvio_private.public_edition`). O status da exposição indica só se o site está no ar (`published`) ou fora do ar (`archived`). Uma obra publicada é validada ao salvar (descrição, arquivo 3D persistente, autorizações).

A publicação local não é uma autorização real. No Supabase, validação e transições devem existir também no banco/servidor; o navegador não pode conceder papéis ou aprovar a si mesmo. A versão local contém o acervo completo para demonstração e não deve guardar dados privados.

O contrato de mutação recebe `expectedRevision`. O adaptador remoto precisa realizar comparação e escrita na mesma transação, com conflito explícito. O controle local detecta revisões alteradas entre operações/abas, mas localStorage não fornece compare-and-swap atômico para gravações simultâneas.

## Compatibilidade e erros

- A chave `desvio:works:v2` é validada e migrada para o rascunho v3; o catálogo publicado começa com o seed editorial. A chave antiga é preservada.
- Metadados antigos de estado/data eram simulações não usadas pelo catálogo e não são convertidos em aprovação/publicação.
- Dados malformados, relações inválidas e excesso de slots não são sobrescritos silenciosamente. A interface oferece restauração explícita; exporte dados importantes pelo navegador antes de restaurar.
- Falha de quota impede a confirmação de salvamento.
- URLs `blob:` ficam somente na sessão e são removidas da representação persistida. Publicação exige mídia persistente. O modelo procedural do seed é uma demonstração explícita.
- Falhas de mídia ficam isoladas por recurso na cena. GLBs carregados fora de tempo são descartados, e geometrias, materiais e texturas próprios são liberados ao desmontar.

## Integração Supabase

Ver [SUPABASE.md](SUPABASE.md) para modelo relacional, acesso, fluxo e critérios de validação. O projeto Desvio Museu Virtual foi identificado; nenhum banco remoto foi alterado nesta refatoração. Os adaptadores remotos implementam RPC, Auth e Storage, sem chave de serviço no frontend. A aplicação oferece modos explícitos demo/supabase.

## Verificação

`npm run check` executa formatação, testes de domínio/repositório e build TypeScript/Vite. A CI usa `npm ci` com lockfile. Testes incluem isolamento de publicação, revisão obrigatória, ocupação de slots, conflito entre abas, migração, quota, integridade, URLs e direitos.

## Separação final

O admin (`features/admin`) é dividido assim:

- `AdminPage`: casca da área (sessão, navegação, aviso de saída). Decide a tela pela URL.
- `screens/`: uma tela por rota; liga listas e formulários às ações.
- `works/`, `artists/`, `rooms/`: listas e formulários de cada assunto. `RecordEditor` coordena dados editoriais; `MediaFields` cuida do arquivo e seus direitos; `AudioFields`, da narração; `PlacementFields`, da montagem. `mounting` e `roomOperations` concentram operações puras e transacionais de organização.
- O caminho é sala → obras da sala → obra. A sala abre em `RoomWorks` (`/admin/salas/<id>`: as obras, criar uma nova ali, trazer de outra sala); `RoomNav` leva a "Montar em 3D" (`/montar`) e "Dados da sala" (`/dados`). Uma obra aberta pela sala leva `?sala=<id>` no endereço, para "voltar" retornar à sala. A lista geral de obras é separada por sala.
- A ficha da obra tem três abas (`ui/Tabs`): sobre a obra, imagem ou 3D e lugar na sala. As abas escondidas continuam na página, e "Salvar" vale para todas.
- `ui/`: peças sem regra de negócio: `FormPage`, `ListPage`, campos (`TextField`, `UrlField`, `SelectField`, `NumberField`, `YearField`), `UploadBox`, confirmação e avisos. Todo campo novo usa essas peças.
- Hooks: `useAdminEditor` junta `useCollectionActions` (comandos, um por vez), `useRecordDraft` (a obra aberta), `useMediaUploads` (arquivos) e `useNotice`. `useFormDraft` guarda o rascunho dos formulários de artista, sala e exposição; `useArtistAccounts`, os acessos.

- `stage/`: o editor 3D da sala (`/admin/salas/<id>/montar`). `useStageLayout` guarda a montagem com desfazer e refazer; `StageCanvas` mostra a sala vista de cima, com o manipulador do drei; `StagePanel` repete tudo como botões e campos, para teclado, leitor de tela e celular. O modo simples só oferece as posições sugeridas e os movimentos que fazem sentido (quadro na parede, objeto no chão); o avançado libera os três eixos, giro, tamanho e todas as propriedades das luzes.
- `screens/StartScreen`: o início do admin, com as pendências da curadoria ou o passo a passo da artista. `screens/ProfileScreen`: o perfil editado pela própria artista.

As luzes e as cores ficam na sala (`ExhibitionRoom.lights` e `ambience`), em metros a partir do centro da sala; sem elas, a sala usa a luz original (`domain/lighting.ts`). As posições das obras continuam nas coordenadas do corredor. A cena (`gallery/`) foi dividida em `Reception`, `RoomShell` (piso, paredes e teto), `RoomLights`, `RoomWorks`, `SharedSpaces` (convívio), `Memory`, `Library`, `DoorSigns` e `SceneLighting`, a luz geral que acompanha a sala visitada. Só a sala em vista e as ligadas a ela por porta ficam com as luzes acesas, e só a sala em vista faz sombra.

Na visita guiada, `domain/tour.ts` ordena as paradas pelo percurso (sala, profundidade e parede; na ala da volta, a sala é percorrida do fundo para a frente). `gallery/walkPath.ts` calcula onde parar e o caminho pelas portas e em volta dos pedestais; `Walk` avança por tempo, não por quadro; `Guide` é o boneco que vai na frente e `Player` leva a câmera atrás dele. Os dois caminhos saem de `guidedPaths`, com as portas escolhidas só pela posição de quem visita: entre duas salas pode haver passagem pela recepção e pela biblioteca, e cada um por si poderia escolher um lado.

`FormPage` é um `<form>` de verdade: Enter salva, e por isso todo outro botão dentro dele precisa de `type="button"` (`tests/forms.test.tsx` confere).

`AuthService` e `MediaService` são portas do domínio; os componentes não importam Supabase nem adaptadores. O efeito da montagem demonstrativa foi retirado do App. Respostas de carregamentos antigos são descartadas após mudança de acesso.

Enums fechados usam arrays `as const` e unions derivadas em `constants.ts`, reaproveitados por Zod. Isso evita enums numéricos e divergência entre validação e tipos.

Os estilos foram divididos em folhas menores, com a ordem da cascata preservada pelo arquivo de entrada: `museum.css` reúne tudo do museu 3D e `admin-lists`, `admin-forms` e `admin-feedback` reúnem o admin. Testes de arquitetura impedem dependências de persistência nos componentes.

## Multimídia e foco

`MediaAsset` admite imagem, modelo ou vídeo; `ArtistAudio` é um anexo independente com créditos e transcrição. Formatos 3D ficam em `MODEL_FORMATS`; o upload retorna o formato para o renderer correto.

`VideoArtwork` calcula proximidade, direção da câmera e lado frontal da tela. `YouTubeVideo` usa a API oficial com player lazy, silêncio inicial, pausa por foco e fallback de reprodução manual. `PlaybackCoordinator` controla exclusividade entre vídeo, áudio e narração sintetizada. Componentes não armazenam vídeos nem HTML arbitrário de terceiros.

A terceira migração estende a validação server-side e as permissões de Storage para narração. A referência privada de autorização segue separada do conteúdo publicado.

## Sala que recria uma exposição

A sala da Linscker recria a montagem de 2024 de "Entre Fios & Tramas". O que é construído fica no código; as obras, as luzes e as cores continuam no admin.

- `src/domain/scenography.ts`: o lugar, a altura e o tamanho de cada obra, as luzes e as cores iniciais. As obras são reconhecidas pelo título.
- `src/domain/arrangement.ts`: leva as obras aos seus lugares (botão "Montar como na exposição", em Montar a sala).
- O piso é escolhido em "Montar em 3D", em "Paredes, piso e luz": liso, tijolinho ou carpete felpudo (`RoomAmbience.floor`; a cor é à parte). A sala da Linscker usa o carpete rosa, que a artista imaginou para ser pisado sem sapato e não pôde fazer em 2024; o piso real era de tijolinho. `carpetPile.ts` desenha os tufos cortados em várias alturas, com menos cortes no celular.
- `src/gallery/scenery/`: tijolo, piso, telhado, tule, fios, título, placas e o que acompanha cada obra. O apoio e a placa só aparecem quando a obra está no lugar; os lugares vazios só aparecem no editor.
- `src/shared/entreFiosTexts.ts`: os textos de parede, também lidos em "Textos da sala".

O percurso foi desenhado pela artista para o museu, e não repete a planta de 2024. Uma parede em L na entrada (`SCREEN`) traz o título e esconde as obras de quem está fora; a passagem fica à esquerda, sob uma cortina de tule. A ordem de `places` é a ordem da visita guiada e termina na videoarte, projetada atrás dessa parede. A porta do fundo fica fechada durante a exposição: tire `closedEnd` para reabrir a ligação com a biblioteca. `partitions`, `nooks` (os cantos atrás da parede e por onde se sai deles) e `stands` dizem à planta, ao mapa e às caminhadas o que contornar. "Casa das boNECAS" é o nome da instalação inteira, não de uma obra; o tecido com rosto e a mesinha rosa fazem parte do cenário.

Obras pequenas aparecem maiores que o tamanho real (campo `enlarged`), para serem vistas de onde a pessoa para.

"Retificada", "Olhar de Retorno", "TODAFEITAELAÉPERFEITA?", "Anatomicamente Estigmatizada" e "Balaio de Bubu" são relevos em 3D presos à parede, sem pedestal. Usam posições de objeto 3D da sala (`pedestal-3` a `pedestal-7`), e o campo `depth` diz quanto cada um sai da parede, para as costas encostarem nela. Os arquivos `public/art/linscker/*.glb` são feitos por `tools/reliefs/` a partir dos modelos completos, que não ficam no repositório; os três comandos estão no começo de `build.py`. O modelo do "Balaio de Bubu" veio com o aro torto e rabiscos na borda; `sieve.py` conserta isso e escreve o nome da obra em miçangas, como na foto do catálogo.

"A Neca da Boneca" flutua no meio da sala (`pedestal-front`), presa por fios nos pontos que o campo `ties` lista. `public/art/linscker/a-neca-da-boneca.glb` não é um arquivo da artista: é uma reconstituição aproximada, feita pela equipe do museu a partir de fotos da exposição, e os créditos da mídia dizem isso. A boneca é modelada por código em `tools/doll/build.py`, com os comandos no começo do arquivo, que também imprime os pontos dos fios; a genitália de tecido, que dá nome à obra, é um cilindro simples do mesmo tecido. A imagem do catálogo continua em `public/art/linscker/a-neca-da-boneca.png`, para poder voltar atrás.

"Além das Amarras" é uma figura em pé sobre uma mobília rosa baixa (`PLINTH`), preparada por `tools/reliefs/` a partir de um modelo completo feito de uma foto da obra vestida. Também é uma reconstituição aproximada do museu, dita nos créditos, e não tem a genitália de tecido que aparece nas fotos. A imagem do catálogo continua em `public/art/linscker/alem-das-amarras.png`.

"Aquendada" fica sobre uma mesinha redonda coberta de cetim, sem fios, como na exposição de 2024. É outra reconstituição do museu, modelada por código em `tools/veil/build.py` a partir das fotos: tule transparente, renda, laço, pompons e, no lugar da genitália modelada, volumes lisos e simples. Até rodar `aquendada_em_3d_linscker.sql`, aparece a foto na parede.

Cada `.glb` de `public/art` tem ao lado uma imagem `.webp` de mesmo nome, feita por `tools/posters.py` com a câmera do visualizador. Ela aparece no acervo, na lista do admin e na ficha enquanto o 3D carrega ou se ele falhar. Refaça a imagem quando trocar o modelo. A de "Aquendada" é a foto da obra. Obras enviadas pelo admin não têm essa imagem e mostram "Obra em 3D".

Na parede em frente aos bancos da recepção fica o telão "Em cartaz" (`src/gallery/NowShowing.tsx`): nome e texto da primeira sala com obras e as imagens delas, uma após a outra, com um clique para entrar. Segue o que está publicado, sem nada a cadastrar. Por cima das imagens toca um trecho da videoarte (`src/assets/em-cartaz.mp4`), que um clique pausa. Ele começa mudo; "Ligar o som", embaixo do telão, e o botão de som da visita mudam a mesma preferência. Quem pediu menos movimento vê uma imagem parada.

De um lado da porta de vidro fica a lojinha, um quartinho que faz parte da recepção (`SHOP_ROOM` em `domain/floorPlan.ts`), nas cores do museu: paredes claras e moldura no vermelho da marca. O rosa fica só na sala da Linscker; do outro, o mural de assinaturas e a mesa dos cartões-postais. O que se clica está em `src/gallery/FrontWall.tsx`, com medidas em `domain/frontWall.ts` e `domain/shop.ts`, iguais às de `tools/reception/build.py`. Clicar neles, ou usar o botão "Na recepção", abre a janela de cada um.

- **Lojinha:** peças, valores (simbólicos por enquanto) e fotos estão em `domain/shop.ts`. O site não cobra nada: "Tenho interesse" abre o WhatsApp ou o e-mail do museu com a mensagem pronta (peça, versão e valor), para o contato de `SHOP_CONTACT`, que é público. Sem contato, a janela diz que as encomendas abrem em breve. O aviso "Lojinha em teste" é o `Trial` de `features/visit/ShopDialog.tsx`: tire-o quando as vendas começarem.
- **Fotos e estampas:** `node tools/shop/designs.mjs pasta` compõe pôsteres, estampas e cartões com a marca e as obras do acervo; `tools/shop/photos.py` faz as fotos de `public/shop`; `tools/reception/build.py` usa as mesmas artes no 3D. Rode um Blender por vez: dois juntos podem estourar a memória de vídeo.
- **Pix:** `domain/pix.ts` guarda a chave e monta o código "copia e cola", sem valor; `domain/qrCode.ts` desenha o QR Code no próprio site. Trocar `DONATION_PIX` muda a janela e a plaquinha do balcão. A chave precisa estar cadastrada no banco de quem recebe.
- **Mural:** os nomes ficam direto na parede, desenhados com a letra de mão que cada aparelho já tem, maiores enquanto são poucos. Quem passa deixa o nome, e a curadoria aprova em "Mural", no admin, antes de todo mundo ver. Se o nome já existe (sem contar acentos e maiúsculas), o site pergunta "É você?"; quem responde que sim não assina de novo, e vale a primeira assinatura. Um segredo guardado no navegador permite apagar o próprio nome. O endereço de rede é guardado só como código, por um dia, contra enxurradas. Migração `desvio_mural`.
- **Cartão-postal:** a imagem é montada no aparelho da pessoa (`features/visit/postcard.ts`), com o carimbo do dia; quem passou por todos os espaços na mesma visita ganha o de visita completa. Nada é enviado ao museu. É lembrança, sem carga horária nem código de validação. A imagem pode ser uma obra com foto, sempre inteira e com título e autoria, ou um espaço do museu. As de `public/postais` são capturas do próprio site: refaça quando o espaço mudar.

### Conta e pesquisa de público

O botão "Entrar", no cabeçalho, abre a janela da conta em qualquer página (`features/visit/AccountDialog.tsx`, com o estado em `app/useMember.ts`). A sessão fica no aparelho, e sair de um não tira a pessoa dos outros.

Depois de três minutos no museu, `features/survey/VisitInvite.tsx` convida todo mundo, com ou sem conta, a responder à pesquisa. Ele espera se houver algo aberto e volta só depois de um mês. As perguntas estão em `domain/survey.ts`, e as opções do banco precisam ser iguais. Nada liga a resposta à pessoa; a curadoria vê só os totais em `/admin/publico`, de onde baixa uma planilha.

### Sala de "Pétala"

O cenário continua o das fotos: parede com as imagens, tecido amarelo e luminárias em forma de flor (`gallery/scenery/Garden.tsx`). É cenografia do museu, e não parte da obra. As medidas e as fotos de cada parede ficam em `domain/photoWall.ts`.

## Ficha da obra

`src/shared/ArtworkDialog.tsx` mostra a obra e os dados dela. `ArtworkVisual` põe ali a imagem, que amplia (`ZoomableImage`, com as contas em `zoom.ts`), ou o modelo 3D, que também gira (`src/gallery/ModelViewer.tsx`, carregado só quando preciso). Os dois têm os mesmos botões, atendem ao teclado e podem ser vistos na janela toda. O modelo aparece de frente, qualquer que seja a parede em que está, e só é redesenhado quando algo muda.

## Arquivos pesados

Modelos do museu, o vídeo do telão e o mapa ficam em `src/assets`: o Vite põe no nome de cada um um código que muda com o conteúdo, e `vercel.json` manda o navegador guardar por um ano tudo o que está em `/assets/`. Trocar o arquivo troca o nome, então ninguém fica com a versão antiga. O que está em `public/art` tem nome fixo (o acervo aponta para ele): o navegador guarda, mas pergunta a cada visita se mudou, e só baixa de novo se tiver mudado.

O vídeo só é pedido quando a pessoa está no espaço do telão, e quem ligou a economia de dados do navegador vê as imagens das obras no lugar dele. `tools/compact.mjs` compacta os modelos.

## Memória

O último espaço do museu (`src/gallery/Memory.tsx`) tem no meio a parede com a frase do Sobre e o mapa de Mato Grosso. Não há nada a cadastrar: tudo vem do que já está publicado.

- **Mapa:** cada cidade escrita no local das pessoas artistas ganha um ponto, ligado ao nome e às obras delas (até três pessoas ao lado do mapa). O desenho, `src/assets/mato-grosso.json`, vem dos dados públicos do IBGE por `tools/map/build.py`. Cidade de fora do estado não aparece.
- **Arquivo dissidente:** as três primeiras obras com imagem e livros da biblioteca, com os de teoria por último. Os quatro primeiros ficam na vitrine.
- **Narrativas e memória:** os títulos do acervo e o mesmo trecho de vídeo da recepção. Clicar abre a obra audiovisual.
- **Diálogos e experimentação:** os quatro pontos da residência, os mesmos do Sobre (`shared/aboutMuseum.ts`).

O modelo `src/assets/memoria.glb` é gerado por `tools/memory/build.py` e segue as medidas de `src/domain/memoryLayout.ts`. Depois de mudar o script, rode também `node tools/compact.mjs src/assets/memoria.glb`.

## Biblioteca

A biblioteca ocupa o fundo do museu, de um lado ao outro: estantes por tema, uma mesa, poltronas e um banco junto à janela. Cada livro de capa virada para a sala abre um link em outra aba; os de lombada são cenário e somem da prateleira quando há livros de verdade para ela.

- `tools/library/build.py` modela a sala no Blender e grava a luz nas texturas (`src/assets/biblioteca.glb`), como na recepção; as duas usam `tools/scene3d.py`. Depois, `node tools/compact.mjs src/assets/biblioteca.glb` deixa o arquivo mais leve. O modelo só é baixado quando a pessoa chega a um espaço vizinho.

## Museu leve

- Celulares andam por cópias menores dos modelos (`*.leve.glb`), feitas por `node tools/lighten.mjs arquivo.glb`. Rode de novo sempre que trocar um modelo de `src/assets` ou de `public/art`: um teste avisa se faltar. De perto, a obra abre no arquivo original. Obras enviadas pelo painel não têm cópia; no celular, só as imagens delas são reduzidas.
- `src/shared/quality.ts` define três níveis: computador, celular e leve. O leve liga sozinho em celulares que informam pouca memória ou economia de dados, ou quando `src/gallery/pace.ts` percebe que o desenho não acompanha; fica guardado e a pessoa muda em Acessibilidade.
- `src/gallery/Frames.tsx` desenha a cena: só os espaços que se veem pelas portas (`src/domain/sightlines.ts`) e, no celular parado, 24 vezes por segundo. A porta fechada de uma sala sem saída (`closedDoors`) pertence ao espaço que a vê, não à sala.
- O museu abre em partes (`useOpening.ts`): recepção, salas e obras, uma de cada vez. `Rehearsal.ts` prepara materiais, imagens e formas aos poucos, um por quadro, antes de aparecerem, para que a entrada nas salas não trave. Por isso as imagens da cena usam `usePicture`, e não o `useTexture` do drei, que manda todas de uma vez.
- A quantidade de luzes acesas é a mesma em todos os espaços: `src/domain/evenLights.ts` conta quantas faltam e `EvenLights.tsx` completa com luzes apagadas. Se a conta mudasse na porta, o three refaria todos os materiais no meio do passo.
- `src/domain/libraryLayout.ts`: medidas dos móveis e dos assentos. Precisam acompanhar o modelo.
- `shelveBooks` distribui os livros: um módulo por tema na estante do fundo e o excedente na da direita.
- **Sentar:** clicar em um assento ou usar o botão "Sentar". Vale também para os bancos da recepção e do convívio (`BENCH_SEATS` em `floorPlan.ts`). Andar levanta. Ninguém consegue ficar em pé sobre um assento, então quem está naquela posição está sentado: as outras pessoas veem isso sem nenhuma mensagem nova (`seatAt`).
- `src/domain/library.ts`: limite de livros e validação dos links (só `http` e `https`).
- Os livros ficam em `exhibition.books`, dentro dos dados da exposição, e por isso não precisaram de migração. Enquanto a curadoria não muda a estante, ela mostra as referências da página Embasamento (`src/shared/library.ts`).
- `src/gallery/Library.tsx` desenha a sala e os livros; o botão "Livros" lista o mesmo conteúdo para quem não usa a cena 3D. No admin, `/admin/biblioteca`.

## Mensagens entre visitantes

Quem está no mesmo espaço pode conversar, no painel "Pessoas no museu"; a fala também aparece sobre a figura por alguns segundos. A conversa começa **desligada** e só a curadoria liga, em `/admin/mensagens`.

- `supabase/migrations/20261225090000_desvio_chat.sql`: tabelas e funções. Visitantes não leem nem escrevem nas tabelas; tudo passa por `desvio_chat_read` e `desvio_chat_say`, que aplicam tamanho, limite por minuto e bloqueios. A curadoria usa `desvio_chat_review` e `desvio_chat_moderate`.
- O Realtime só avisa que algo mudou (canal `museu-conversa`, sem o texto); cada página então relê o banco. Assim, esconder uma mensagem a tira de todas as telas.
- Cada visita tem um segredo aleatório. Os outros veem só um código feito a partir dele, então ninguém fala no lugar de outra pessoa.
- **Só quem tem conta escreve** (`20261226090000_desvio_chat_accounts.sql`). Visitar, acenar e ler continuam livres. A conta pede nome, e-mail e senha, e fica no mesmo Supabase Auth do admin, sem dar acesso a ele: esse acesso depende das tabelas da curadoria e de artistas.
- As outras pessoas veem só o nome de animal. Nome e e-mail aparecem apenas em `/admin/mensagens`. Apagar a conta, pela própria pessoa ou pela curadoria, apaga também o que ela escreveu; contas da curadoria e de artistas perdem só o nome na conversa.
- O bloqueio vale para a conta, até a curadoria desbloquear. Por um dia, ninguém abre conta nova na mesma rede, guardada como código embaralhado, nunca como endereço. Quem já tem conta naquela rede não é afetado.
- O e-mail não é verificado: o cadastro exige "Allow new users to sign up" ligado e "Confirm email" desligado no Supabase. Também não há recuperação de senha por e-mail; a curadoria apaga a conta e a pessoa cria outra.
- Mensagens são apagadas um dia depois, na próxima vez que alguém usa a conversa.
- Não há análise automática do conteúdo. O rascunho com o Gemini ficou no ramo local `claude/rascunho-analise-odio`.
- Sem a migração `desvio_chat`, o museu funciona normalmente e a conversa não aparece. Sem a das contas, ela funciona como antes, sem pedir conta.

## Várias pessoas no museu

Quem abre o Museu 3D recebe um nome de animal sorteado e vê andar quem está no mesmo espaço. Não há cadastro nem histórico do percurso: nomes e cores viajam como números de uma lista. O que as pessoas escrevem passa só pela conversa, descrita acima.

- `src/domain/company.ts`: nomes, cores, limites e a leitura do que chega de outros navegadores (o que for estranho é descartado).
- `src/domain/companySession.ts`: a visita em companhia: entrar, trocar de espaço, enviar passos, perceber quem saiu.
- `cloudflare/museum.js`: o ponto de encontro, um Durable Object no plano grátis do Cloudflare. Só repassa quem está no museu e os passos de quem está no mesmo espaço; não grava nada e descarta qualquer campo que não conheça. Aceita conexões apenas do endereço do site e de `localhost`, no máximo 60 ao mesmo tempo, e fecha a de quem envia demais.
- `src/infrastructure/cloudflare/CloudflareCompany.ts`: a ligação do site com esse serviço, uma conexão por visita. Se cair, tenta de novo com esperas cada vez maiores. No modo demo, `LocalCompany` liga as abas do mesmo navegador.
- `src/gallery/OtherPeople.tsx` e `src/features/visit/PeoplePanel.tsx`: as figuras e o painel "Pessoas no museu", com a opção "Prefiro visitar só".

No painel dá para acenar a uma pessoa do mesmo espaço ou a todas dali. O gesto é um número de uma lista fechada (`GESTURES`), sem texto, e vai junto com um passo, sem gastar mensagem a mais. Cada pessoa acena no máximo uma vez a cada 5 segundos, conferido por quem envia e por quem recebe. Quem foi silenciado na conversa não aparece acenando nem gera aviso.

O limite é de 20 outras pessoas (`CAPACITY`), para não pesar nos celulares: acima disso, quem chega visita sem aparecer até abrir lugar. Quem anda envia dois passos por segundo (`STEP_INTERVAL`); quem está só no espaço não envia. Abas escondidas saem do museu e voltam quando reaparecem. Sem conexão, ou se a cota grátis do dia acabar, a visita segue normalmente, sem ver outras pessoas.

O serviço se chama `desvio-pessoas`, e o endereço dele está em `src/app/services.ts`. Mudar `cloudflare/museum.js` não o publica: é preciso rodar `npx wrangler deploy` na pasta `cloudflare`, com acesso à conta. Se o endereço do site mudar, inclua o novo em `SITES` e publique de novo.

Quem está com conta pode mostrar um crachá com o próprio nome: é opcional, some quando a pessoa é bloqueada. As contas da equipe (`desvio_team`) têm crachá e bonequinho próprios (`gallery/teamLooks.tsx`), que aparecem por padrão. O servidor de presença não carrega nada disso: `src/domain/badges.ts` define o contrato e o site pergunta ao banco quais visitas têm crachá.

## Obras do cenário, chamadas e políticas

- `src/domain/setWorks.ts`: obras que fazem parte do que o site constrói, e não de um lugar do painel (a foto performance "Pétala" e o vídeo "TRANS.FORMA.AÇÃO"). `publicWorks` junta essas obras às publicadas; se a curadoria cadastrar uma com o mesmo número, vale a do painel. Os vídeos ficam no YouTube (`filmOf`).
- `src/domain/photoWall.ts` arruma as fotos na parede da sala 2 e traz as luzes e cores iniciais dela (o que for salvo no admin vale mais). Também diz onde fica o painel verde com o nome da obra (a primeira frase da descrição aparece nele), para onde as pessoas olham ao chegar e o banco de três lugares, que entra na planta como os outros. As imagens vêm de `public/art/linscker/petala`: a grande, a `-parede` e a `-mini`.
- `src/gallery/NearVideo.tsx` toca um vídeo do YouTube quando a pessoa olha de frente. Se o YouTube recusar, como em vídeos com restrição de idade, a tela continua com a imagem.
- `src/shared/openCalls.ts`: as chamadas, mostradas em `/chamadas` e na recepção. Cadastro não é exposição, e os textos precisam deixar isso claro.
- `src/features/policies/texts.ts`: política de privacidade e política do museu. Ao mudar o que o site guarda, mude também o texto.
