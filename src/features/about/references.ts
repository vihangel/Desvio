// Sources cited in the "Embasamento" article. Every entry was checked against
// the publisher's page or its bibliographic record on 2026-12-22.
export interface Reference {
  // How the text names it: "Falk e Storksdieck (2005)".
  short: string;
  authors: string;
  title: string;
  details: string;
  url: string;
}
export const references = {
  baptista: {
    short: "Baptista e Boita (2014)",
    authors: "BAPTISTA, Jean; BOITA, Tony.",
    title:
      "Protagonismo LGBT e museologia social: uma abordagem afirmativa aplicada à identidade de gênero.",
    details: "Cadernos do CEOM, v. 27, n. 41, 2014.",
    url: "https://bell.unochapeco.edu.br/revistas/index.php/rcc/article/view/2602",
  },
  bederson: {
    short: "Bederson e Boltman (1999)",
    authors: "BEDERSON, Benjamin B.; BOLTMAN, Angela.",
    title:
      "Does animation help users build mental maps of spatial information?",
    details:
      "IEEE Symposium on Information Visualization (InfoVis ’99), p. 28–35, 1999.",
    url: "https://doi.org/10.1109/INFVIS.1999.801854",
  },
  bitgood: {
    short: "Bitgood (2006)",
    authors: "BITGOOD, Stephen.",
    title:
      "An analysis of visitor circulation: movement patterns and the general value principle.",
    details: "Curator: The Museum Journal, v. 49, n. 4, p. 463–475, 2006.",
    url: "https://doi.org/10.1111/j.2151-6952.2006.tb00237.x",
  },
  boita: {
    short: "Boita e outros (2022)",
    authors: "BOITA, Tony; BAPTISTA, Jean; CASTRO, Thainá; GOUVEA, Inês.",
    title: "Apresentação do dossiê Museus e Museologia LGBT+.",
    details:
      "Museologia & Interdisciplinaridade, v. 11, n. 21, p. 16–17, 2022.",
    url: "https://doi.org/10.26512/museologia.v11i21.43325",
  },
  bowman: {
    short: "Bowman, Koller e Hodges (1997)",
    authors: "BOWMAN, Doug A.; KOLLER, David; HODGES, Larry F.",
    title:
      "Travel in immersive virtual environments: an evaluation of viewpoint motion control techniques.",
    details:
      "IEEE Virtual Reality Annual International Symposium, p. 45–52, 1997.",
    url: "https://doi.org/10.1109/VRAIS.1997.583043",
  },
  lbi: {
    short: "Lei Brasileira de Inclusão (2015)",
    authors: "BRASIL.",
    title:
      "Lei nº 13.146, de 6 de julho de 2015: Lei Brasileira de Inclusão da Pessoa com Deficiência.",
    details: "Art. 42 (cultura) e art. 63 (sites).",
    url: "https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2015/lei/l13146.htm",
  },
  caswell: {
    short: "Caswell e Cifor (2016)",
    authors: "CASWELL, Michelle; CIFOR, Marika.",
    title:
      "From human rights to feminist ethics: radical empathy in the archives.",
    details: "Archivaria, v. 81, p. 23–43, 2016.",
    url: "https://archivaria.ca/index.php/archivaria/article/view/13557",
  },
  spectrum: {
    short: "Spectrum 5.1",
    authors: "COLLECTIONS TRUST.",
    title: "Spectrum 5.1: UK collection management standard.",
    details: "21 procedimentos de gestão de acervo.",
    url: "https://collectionstrust.org.uk/spectrum/procedures/",
  },
  darken: {
    short: "Darken e Sibert (1996)",
    authors: "DARKEN, Rudolph P.; SIBERT, John L.",
    title: "Wayfinding strategies and behaviors in large virtual worlds.",
    details: "ACM CHI ’96, p. 142–149, 1996.",
    url: "https://doi.org/10.1145/238386.238459",
  },
  europe: {
    short: "Comissão Europeia (2020)",
    authors: "EUROPEAN COMMISSION. DCHE Expert Group; Europeana.",
    title:
      "Basic principles and tips for 3D digitisation of cultural heritage.",
    details: "2020.",
    url: "https://digital-strategy.ec.europa.eu/en/library/basic-principles-and-tips-3d-digitisation-cultural-heritage",
  },
  falk: {
    short: "Falk e Storksdieck (2005)",
    authors: "FALK, John; STORKSDIECK, Martin.",
    title:
      "Using the contextual model of learning to understand visitor learning from a science center exhibition.",
    details: "Science Education, v. 89, n. 5, p. 744–778, 2005.",
    url: "https://doi.org/10.1002/sce.20078",
  },
  henriques: {
    short: "Henriques (2018)",
    authors: "HENRIQUES, Rosali.",
    title: "Os museus virtuais: conceito e configurações.",
    details: "Cadernos de Sociomuseologia, v. 56, n. 12, 2018.",
    url: "https://doi.org/10.36572/csm.2018.vol.56.03",
  },
  icom: {
    short: "ICOM (2022)",
    authors: "INTERNATIONAL COUNCIL OF MUSEUMS.",
    title: "Museum definition.",
    details: "Aprovada em Praga, em 24 de agosto de 2022.",
    url: "https://icom.museum/en/resources/standards-guidelines/museum-definition/",
  },
  laviola: {
    short: "LaViola (2000)",
    authors: "LAVIOLA JR., Joseph J.",
    title: "A discussion of cybersickness in virtual environments.",
    details: "ACM SIGCHI Bulletin, v. 32, n. 1, p. 47–56, 2000.",
    url: "https://doi.org/10.1145/333329.333344",
  },
  nielsen: {
    short: "Nielsen (1994)",
    authors: "NIELSEN, Jakob.",
    title: "10 usability heuristics for user interface design.",
    details: "Nielsen Norman Group, 1994.",
    url: "https://www.nngroup.com/articles/ten-usability-heuristics/",
  },
  oliveira: {
    short: "Oliveira e outros (2025)",
    authors:
      "OLIVEIRA, Leonardo S.; FERREIRA, Simone B. L.; SACRAMENTO, Carolina; REMEDIOS, Sara E. L. dos; ALVES, Aline da S.; SABINO, Fernanda.",
    title:
      "Do diagnóstico à solução: avaliando acessibilidade e usabilidade de um tour virtual para usuários surdos pré-linguísticos.",
    details:
      "Simpósio Brasileiro sobre Fatores Humanos em Sistemas Computacionais (IHC 2025), p. 951–975, 2025.",
    url: "https://doi.org/10.5753/ihc.2025.10786",
  },
  schweibenz: {
    short: "Schweibenz (2019)",
    authors: "SCHWEIBENZ, Werner.",
    title:
      "The virtual museum: an overview of its origins, concepts, and terminology.",
    details: "The Museum Review, v. 4, n. 1, 2019.",
    url: "https://static1.squarespace.com/static/578a4d33e4fcb586152bc72d/t/5d4f3e3faa513c0001557c28/1565474398047/TMR_vol4no1_Schweibenz.pdf",
  },
  shneiderman: {
    short: "Shneiderman (2003)",
    authors: "SHNEIDERMAN, Ben.",
    title: "Why not make interfaces better than 3D reality?",
    details:
      "IEEE Computer Graphics and Applications, v. 23, n. 6, p. 12–15, 2003.",
    url: "https://doi.org/10.1109/MCG.2003.1242376",
  },
  simon: {
    short: "Simon (2010)",
    authors: "SIMON, Nina.",
    title: "The participatory museum.",
    details: "Museum 2.0, 2010. Leitura livre on-line.",
    url: "https://participatorymuseum.org/read/",
  },
  tmdc: {
    short: "Trans Metadata Collective (2023)",
    authors: "TRANS METADATA COLLECTIVE.",
    title:
      "Metadata best practices for trans and gender diverse resources, versão 2.5.",
    details: "Zenodo, 2023.",
    url: "https://zenodo.org/records/10076876",
  },
  wcag: {
    short: "WCAG 2.2",
    authors: "W3C.",
    title: "Web Content Accessibility Guidelines (WCAG) 2.2.",
    details: "Recomendação do W3C.",
    url: "https://www.w3.org/TR/WCAG22/",
  },
  xaur: {
    short: "W3C (2021)",
    authors: "W3C.",
    title: "XR Accessibility User Requirements.",
    details: "Nota do grupo de trabalho, 25 de agosto de 2021.",
    url: "https://www.w3.org/TR/xaur/",
  },
} satisfies Record<string, Reference>;
export type ReferenceId = keyof typeof references;
