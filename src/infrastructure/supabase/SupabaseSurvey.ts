import {
  given,
  type SurveyAnswers,
  type SurveyResults,
  type SurveyReview,
  type SurveyService,
} from "../../domain/survey";
import type { RemoteClient } from "./client";
export class SupabaseSurvey implements SurveyService, SurveyReview {
  #client: RemoteClient;
  constructor(client: RemoteClient) {
    this.#client = client;
  }
  async send(answers: SurveyAnswers) {
    const { error } = await this.#client.rpc("desvio_survey_answer", {
      answers: given(answers),
      agreed: true,
    });
    if (error)
      throw new Error("As respostas não foram enviadas. Tente de novo.");
  }
  async results() {
    const { data, error } = await this.#client.rpc("desvio_survey_results");
    if (error)
      throw new Error(
        error.code === "PGRST202"
          ? "A pesquisa ainda não foi instalada no banco de dados (migração desvio_survey)."
          : error.message,
      );
    return data as SurveyResults;
  }
}
