import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { errorMessage } from "../../../domain/errors";
import {
  FEWEST,
  share,
  spreadsheet,
  tables,
  type SurveyResults,
  type SurveyReview,
} from "../../../domain/survey";
import { ListPage, Section } from "../ui";
// Who visits the museum, by what people chose to tell in the survey.
export function AudienceScreen({ service }: { service: SurveyReview }) {
  const [results, setResults] = useState<SurveyResults>();
  const [problem, setProblem] = useState("");
  useEffect(() => {
    let current = true;
    service.results().then(
      (next) => current && setResults(next),
      (error) =>
        current &&
        setProblem(errorMessage(error, "Falha ao ler as respostas.")),
    );
    return () => {
      current = false;
    };
  }, [service]);
  const counts = results?.counts;
  const download = () => {
    if (!counts) return;
    // The mark at the start makes Excel read the accents.
    const file = new Blob(["\ufeff", spreadsheet(counts)], {
      type: "text/csv;charset=utf-8",
    });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = "publico-do-museu.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  return (
    <ListPage
      title="Público"
      description="O que as pessoas contam na pesquisa do museu. As respostas não têm nome, e aqui só aparecem os totais."
    >
      {problem && (
        <p className="callout" role="alert">
          {problem}
        </p>
      )}
      {!results && !problem && <p role="status">Carregando respostas…</p>}
      {results && !counts && (
        <p className="empty-state">
          {results.total === 0
            ? "Ninguém respondeu ainda."
            : `${results.total} ${results.total === 1 ? "pessoa respondeu" : "pessoas responderam"}.`}{" "}
          Os resultados aparecem a partir de {FEWEST} respostas, para ninguém
          ser reconhecido.
        </p>
      )}
      {results && counts && (
        <>
          <div className="audience-summary">
            <p>
              <b>{results.total}</b> pessoas responderam
            </p>
            <button type="button" className="outline" onClick={download}>
              <Download size={18} aria-hidden="true" /> Baixar planilha
            </button>
          </div>
          <div className="audience">
            {tables(counts).map(({ id, short, rows, total }) => (
              <Section key={id} title={short}>
                <ul>
                  {rows.map(({ label, count }) => (
                    <li key={label}>
                      <span>{label}</span>
                      <span>
                        {count} <small>({share(count, total)}%)</small>
                      </span>
                      <i aria-hidden="true">
                        <b style={{ width: `${share(count, total)}%` }} />
                      </i>
                    </li>
                  ))}
                </ul>
                <small>
                  {total} de {results.total} responderam a esta pergunta.
                </small>
              </Section>
            ))}
          </div>
        </>
      )}
    </ListPage>
  );
}
