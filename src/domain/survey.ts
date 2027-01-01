// Who visits the museum: a short survey nobody has to answer. The answers go
// without a name, an account or the exact day, so nobody, the team included,
// can tell whose they are. The options are also in the database: see the
// migration desvio_survey.
export type SurveyAnswers = Record<string, string>;
interface SurveyQuestion {
  id: string;
  label: string;
  // For the tables of the admin.
  short: string;
  // Not asked of whoever says they are under 18.
  adultsOnly?: boolean;
  options: [id: string, label: string][];
}
export const UNDER_AGE = "menos-18";
export const QUESTIONS: SurveyQuestion[] = [
  {
    id: "age",
    label: "Qual é a sua idade?",
    short: "Idade",
    options: [
      [UNDER_AGE, "Menos de 18 anos"],
      ["18-24", "18 a 24 anos"],
      ["25-34", "25 a 34 anos"],
      ["35-44", "35 a 44 anos"],
      ["45-59", "45 a 59 anos"],
      ["60-mais", "60 anos ou mais"],
    ],
  },
  {
    id: "region",
    label: "Onde você mora?",
    short: "Onde mora",
    options: [
      ["cuiaba-vg", "Cuiabá ou Várzea Grande"],
      ["mato-grosso", "Outra cidade de Mato Grosso"],
      ["centro-oeste", "Outro lugar do Centro-Oeste"],
      ["norte", "Norte"],
      ["nordeste", "Nordeste"],
      ["sudeste", "Sudeste"],
      ["sul", "Sul"],
      ["exterior", "Fora do Brasil"],
    ],
  },
  {
    id: "gender",
    label: "Qual é a sua identidade de gênero?",
    short: "Identidade de gênero",
    adultsOnly: true,
    options: [
      ["mulher-cis", "Mulher cis"],
      ["mulher-trans", "Mulher trans"],
      ["travesti", "Travesti"],
      ["homem-cis", "Homem cis"],
      ["homem-trans", "Homem trans"],
      ["nao-binaria", "Pessoa não binária"],
      ["outra", "Outra"],
    ],
  },
  {
    id: "sexuality",
    label: "Qual é a sua sexualidade?",
    short: "Sexualidade",
    adultsOnly: true,
    options: [
      ["assexual", "Assexual"],
      ["bissexual", "Bissexual"],
      ["gay", "Gay"],
      ["heterossexual", "Heterossexual"],
      ["lesbica", "Lésbica"],
      ["pansexual", "Pansexual"],
      ["outra", "Outra"],
    ],
  },
  {
    id: "race",
    label: "Qual é a sua cor ou raça?",
    short: "Cor ou raça",
    adultsOnly: true,
    options: [
      ["amarela", "Amarela"],
      ["branca", "Branca"],
      ["indigena", "Indígena"],
      ["parda", "Parda"],
      ["preta", "Preta"],
    ],
  },
  {
    id: "disability",
    label: "Você é uma pessoa com deficiência?",
    short: "Pessoa com deficiência",
    adultsOnly: true,
    options: [
      ["sim", "Sim"],
      ["nao", "Não"],
    ],
  },
];
export const asked = (answers: SurveyAnswers) =>
  QUESTIONS.filter((q) => !q.adultsOnly || answers.age !== UNDER_AGE);
// Only what was asked and answered.
export const given = (answers: SurveyAnswers): SurveyAnswers =>
  Object.fromEntries(
    asked(answers).flatMap(({ id }) =>
      answers[id] ? [[id, answers[id]]] : [],
    ),
  );
// Fewer than this could point at someone: the admin only sees how many.
export const FEWEST = 5;
export interface SurveyResults {
  total: number;
  // How many chose each option; null while there are too few answers.
  counts: Record<string, Record<string, number>> | null;
}
export interface SurveyService {
  send(answers: SurveyAnswers): Promise<void>;
}
export interface SurveyReview {
  results(): Promise<SurveyResults>;
}
export const share = (count: number, total: number) =>
  total ? Math.round((count / total) * 100) : 0;
// Each question with its options, how many chose each and how many answered.
export const tables = (counts: NonNullable<SurveyResults["counts"]>) =>
  QUESTIONS.map(({ id, short, options }) => {
    const rows = options.map(([option, label]) => ({
      label,
      count: counts[id]?.[option] ?? 0,
    }));
    return { id, short, rows, total: rows.reduce((n, r) => n + r.count, 0) };
  });
// For spreadsheets in Portuguese, which split columns at semicolons.
export const spreadsheet = (counts: NonNullable<SurveyResults["counts"]>) =>
  [
    "Pergunta;Resposta;Pessoas;Porcentagem",
    ...tables(counts).flatMap(({ short, rows, total }) =>
      rows.map(
        ({ label, count }) =>
          `${short};${label};${count};${share(count, total)}%`,
      ),
    ),
  ].join("\r\n");
