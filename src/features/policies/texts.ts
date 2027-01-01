// The museum's two policies. What the first says about data must follow what
// the site really keeps: change it together with the code.
export interface PolicySection {
  id: string;
  title: string;
  // A list, when it is one; otherwise a paragraph.
  body: (string | string[])[];
}
export interface Policy {
  eyebrow: string;
  title: [plain: string, marked: string];
  intro: string;
  updated: string;
  sections: PolicySection[];
}
export const PRIVACY: Policy = {
  eyebrow: "SEUS DADOS",
  title: ["Política de", "privacidade"],
  intro:
    "Dá para visitar o museu inteiro sem conta e sem dizer quem você é. Aqui está o que guardamos quando você escolhe participar, por quanto tempo, e como apagar.",
  updated: "2 de janeiro de 2027",
  sections: [
    {
      id: "visita",
      title: "Quem só visita",
      body: [
        "Não pedimos nome, e-mail nem localização, e não mostramos anúncios.",
        [
          "Contamos as visitas às páginas de forma geral, sem cookies de propaganda e sem saber quem é você.",
          "Quem está no museu ao mesmo tempo vê um nome de animal sorteado e onde você está andando. Isso não fica guardado. Dá para visitar sem aparecer, em “Pessoas no museu”.",
          "Suas escolhas de som, contraste e outras ficam só no seu aparelho. O e-mail da conta também, até você sair dela.",
        ],
      ],
    },
    {
      id: "conta",
      title: "Quem cria uma conta",
      body: [
        [
          "Guardamos seu nome, seu e-mail e sua senha, em uma forma que ninguém consegue ler. O e-mail, só a curadoria vê.",
          "No museu, as outras pessoas veem o nome de animal e o que você escreve. O nome da conta só aparece se você escolher mostrar o crachá, e dá para guardar o crachá quando quiser.",
          "As mensagens somem da sala em 30 minutos e são apagadas do banco de dados depois de um dia, quando alguém volta a escrever.",
          "Um código feito a partir da sua conexão, que não mostra o endereço dela, fica junto da mensagem para impedir abusos.",
        ],
      ],
    },
    {
      id: "pesquisa",
      title: "Quem responde à pesquisa",
      body: [
        "A pesquisa sobre o público é opcional, e dá para responder só uma parte. Ela pergunta idade, lugar onde mora, identidade de gênero, sexualidade, cor ou raça e deficiência.",
        [
          "As respostas são guardadas só com o mês, sem nome, e-mail, conta ou conexão. Por isso não dá para saber qual é a sua, nem apagar depois.",
          "Contamos por um dia quantas respostas vieram de cada conexão, longe das respostas, para impedir abusos.",
          "A equipe só vê os totais, e a partir de cinco respostas. Usamos esses totais para conhecer o público, em relatórios e em editais.",
          "Quem diz ter menos de 18 anos só responde idade e lugar onde mora.",
        ],
      ],
    },
    {
      id: "mural",
      title: "Quem assina o mural",
      body: [
        "O nome ou apelido e o dia da visita ficam à vista de todo mundo depois que a curadoria aprova. Você pode apagar a assinatura no próprio mural, no mesmo navegador em que assinou, ou pedir à equipe.",
      ],
    },
    {
      id: "cadastros",
      title: "Quem preenche um cadastro ou expõe",
      body: [
        "Os cadastros do mapa de artistas e da biblioteca são formulários do Google. Cada um diz o que pede e por quê.",
        [
          "No museu só aparece o que você autorizou: nome, cidade, idade aproximada, apresentação, foto e links.",
          "CPF, endereço, telefone, comprovantes e dados de pagamento nunca são publicados e só a equipe responsável vê.",
          "Usamos os dados para o que o cadastro ou o contrato diz, e não para outra coisa sem perguntar.",
        ],
      ],
    },
    {
      id: "servicos",
      title: "Serviços que o museu usa",
      body: [
        "Para funcionar, o museu depende de outras empresas, que recebem dados técnicos como o endereço da conexão. Algumas têm computadores fora do Brasil.",
        [
          "Vercel: guarda o site e conta as visitas.",
          "Supabase: guarda o acervo, as contas, as mensagens, o mural e a pesquisa.",
          "Cloudflare: liga quem está no museu ao mesmo tempo.",
          "YouTube: toca os vídeos. Só recebe dados seus quando um vídeo carrega.",
          "Google Formulários: recebe os cadastros.",
          "VLibras, do Governo Federal: só carrega se você ligar.",
          "WhatsApp: só se você tocar em um botão para falar com a equipe.",
        ],
        "Não vendemos dados.",
      ],
    },
    {
      id: "apagar",
      title: "Apagar a conta e os dados",
      body: [
        "Você pode apagar sua conta por conta própria, na hora. Somem o nome, o e-mail e as mensagens, e não dá para desfazer.",
        "Também pode pedir à equipe para ver, corrigir ou apagar qualquer dado seu, saber com quem ele foi compartilhado, ou mudar o nome com que aparece no museu.",
        "Alguns dados podem ficar mais tempo, mesmo com o pedido: os de um contrato em andamento e os que a lei manda guardar, como registros de pagamento. Quando isso acontecer, dizemos quais são e até quando ficam. O resto é apagado.",
      ],
    },
    {
      id: "menores",
      title: "Crianças e adolescentes",
      body: [
        "As contas, os cadastros e as chamadas são pensados para maiores de 18 anos. Se soubermos que uma criança ou adolescente deixou dados aqui sem a autorização de quem é responsável, apagamos.",
      ],
    },
    {
      id: "aplicativo",
      title: "Se o museu virar aplicativo",
      body: [
        "Esta política vale também para ele, e apagar a conta vai ser possível dentro do aplicativo e por esta página.",
      ],
    },
    {
      id: "mudancas",
      title: "Mudanças nesta política",
      body: [
        "Se algo importante mudar, avisamos aqui, com a data. Quando a mudança depender da sua autorização, pedimos de novo.",
        "Se achar que não cuidamos bem dos seus dados, você pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD).",
      ],
    },
  ],
};
export const RULES: Policy = {
  eyebrow: "COMO FUNCIONA",
  title: ["Política do", "museu"],
  intro:
    "As regras para as obras, as chamadas e os contratos: quem entra, por quanto tempo, e o que acontece se alguém quiser sair antes.",
  updated: "31 de dezembro de 2026",
  sections: [
    {
      id: "rotacao",
      title: "Um museu que muda",
      body: [
        "Nenhuma obra fica para sempre. As exposições têm começo e fim, para que mais artistas passem pelo museu.",
        "Queremos abrir chamadas pagas e não pagas, fazer oficinas e trabalhar em colaboração. Cada uma tem suas próprias regras, publicadas antes de as inscrições abrirem.",
      ],
    },
    {
      id: "cadastro",
      title: "Cadastro não é exposição",
      body: [
        "Estar no mapa de artistas ou na biblioteca não quer dizer que sua obra vai ser exposta. E não estar neles não impede ninguém de participar de uma chamada.",
      ],
    },
    {
      id: "acordo",
      title: "O que é combinado antes",
      body: [
        "Uma obra só entra no museu com um acordo por escrito, aceito pelas duas partes, pago ou não. Ele diz:",
        [
          "quais obras, e como podem ser mostradas: no museu 3D, no acervo, na divulgação;",
          "o dia em que a exposição começa e o dia em que termina;",
          "se há pagamento, ajuda de custo, taxa ou comissão sobre venda, com os valores;",
          "o que acontece se uma das partes quiser sair antes;",
          "o que fica no arquivo do museu depois do fim, se ficar alguma coisa.",
        ],
        "Taxa que não estiver escrita no acordo não é cobrada.",
      ],
    },
    {
      id: "autoria",
      title: "A obra continua sendo sua",
      body: [
        "O acordo só autoriza o museu a mostrar a obra pelo tempo e do jeito combinados. A autoria aparece sempre, e a obra não é modificada sem o seu sim. Fazemos cópias menores dos arquivos para que abram bem no celular.",
      ],
    },
    {
      id: "prazo",
      title: "Durante o prazo combinado",
      body: [
        "Quando aceita o acordo, a pessoa se compromete a deixar a obra no museu até o último dia. Isso vale para a participação paga e para a voluntária, porque a exposição é montada contando com ela.",
        "Pelo mesmo motivo, o museu também não tira a obra antes do prazo sem conversar.",
      ],
    },
    {
      id: "desistir",
      title: "Se precisar sair antes",
      body: [
        "Fale com a equipe e explique o que mudou. Procuramos uma saída com você: trocar a obra, encurtar o prazo ou encerrar o acordo.",
        [
          "Participação voluntária: não há multa.",
          "Participação paga: vale o que o contrato diz sobre aviso, devolução do que ainda não foi cumprido e gastos já feitos.",
        ],
        "Em alguns casos a obra sai logo, sem esperar o fim do prazo: quando mostrar a obra prejudica a reputação ou a imagem de quem a criou, quando põe alguém em risco, ou quando nela há imagem ou trabalho de outra pessoa sem autorização.",
        "Nada nesta página tira direitos que a lei garante a quem cria.",
      ],
    },
    {
      id: "fim",
      title: "Quando o prazo termina",
      body: [
        "A obra sai das salas e do acervo. Se o acordo permitir, o museu guarda um registro da exposição, como o título, a autoria, as datas e fotos da sala. Para continuar ou voltar, fazemos outro acordo.",
      ],
    },
    {
      id: "dados",
      title: "Os dados de quem participa",
      body: [
        "Obra e dados pessoais são coisas diferentes. Durante o acordo, guardamos os dados necessários para cumpri-lo, e por isso eles não podem ser apagados no meio. Dados que não são necessários podem ser apagados quando você pedir, e o nome pode ser corrigido a qualquer momento.",
      ],
    },
    {
      id: "convivencia",
      title: "Respeito",
      body: [
        "Não aceitamos racismo, transfobia nem qualquer outra discriminação, nas obras, nas oficinas ou na conversa do museu. A equipe pode recusar uma proposta, apagar mensagens e bloquear contas por isso.",
      ],
    },
  ],
};
