import {
  FEWEST,
  given,
  type SurveyAnswers,
  type SurveyResults,
  type SurveyReview,
  type SurveyService,
} from "../../domain/survey";
const KEY = "desvio:survey:v1";
// The demo keeps the answers in this browser.
export class LocalSurvey implements SurveyService, SurveyReview {
  #storage: () => Pick<Storage, "getItem" | "setItem">;
  constructor(storage: () => Pick<Storage, "getItem" | "setItem">) {
    this.#storage = storage;
  }
  #load(): SurveyAnswers[] {
    return JSON.parse(this.#storage().getItem(KEY) ?? "[]");
  }
  async send(answers: SurveyAnswers) {
    this.#storage().setItem(
      KEY,
      JSON.stringify([...this.#load(), given(answers)]),
    );
  }
  async results(): Promise<SurveyResults> {
    const all = this.#load();
    if (all.length < FEWEST) return { total: all.length, counts: null };
    const counts: NonNullable<SurveyResults["counts"]> = {};
    for (const answers of all)
      for (const [id, option] of Object.entries(answers)) {
        counts[id] ??= {};
        counts[id][option] = (counts[id][option] ?? 0) + 1;
      }
    return { total: all.length, counts };
  }
}
