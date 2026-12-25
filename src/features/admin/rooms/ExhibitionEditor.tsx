import type { CollectionSnapshot, Exhibition } from "../../../domain/entities";
import { useFormDraft } from "../useFormDraft";
import {
  Section,
  StatusPill,
  TextAreaField,
  TextField,
  useConfirm,
} from "../ui";
export default function ExhibitionEditor({
  snapshot,
  live,
  busy,
  onSave,
  onPublish,
  onArchive,
  onDirty,
}: {
  snapshot: CollectionSnapshot;
  live: boolean;
  busy: boolean;
  onSave: (exhibition: Exhibition) => Promise<boolean>;
  onPublish: () => Promise<boolean>;
  onArchive: () => Promise<boolean>;
  onDirty: (dirty: boolean) => void;
}) {
  const {
    value: exhibition,
    setValue,
    dirty,
  } = useFormDraft(snapshot.exhibition, false, onDirty);
  const confirm = useConfirm();
  const change = (patch: Partial<Exhibition>) =>
    setValue((current) => ({ ...current, ...patch }));
  return (
    <Section
      title="Exposição"
      description={
        <>
          <StatusPill tone={live ? "published" : "archived"}>
            {live ? "No ar" : "Fora do ar"}
          </StatusPill>{" "}
          {live
            ? "O site mostra as obras publicadas."
            : "O site não mostra nenhuma obra."}
        </>
      }
    >
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (!busy && dirty) void onSave(exhibition);
        }}
      >
        <fieldset className="form-fields" disabled={busy}>
          <details className="advanced">
            <summary>Título, aviso e datas da exposição</summary>
            <TextField
              label="Título da exposição"
              value={exhibition.title}
              onChange={(title) => change({ title })}
            />
            <TextField
              label="Subtítulo"
              hint="Aparece na página inicial, abaixo do título."
              value={exhibition.subtitle}
              onChange={(subtitle) => change({ subtitle })}
            />
            <TextAreaField
              label="Aviso"
              hint="Texto no fim da página inicial (por exemplo, sobre direitos e autorizações). Em branco, o site mostra o aviso padrão."
              rows={3}
              value={exhibition.notice}
              onChange={(notice) => change({ notice })}
            />
            <div className="field-row">
              <TextField
                label="Início"
                type="date"
                value={exhibition.beginsAt}
                onChange={(beginsAt) => change({ beginsAt })}
              />
              <TextField
                label="Encerramento"
                type="date"
                min={exhibition.beginsAt}
                value={exhibition.endsAt}
                onChange={(endsAt) => change({ endsAt })}
              />
            </div>
            <button type="submit" className="primary" disabled={!dirty}>
              Salvar exposição
            </button>
          </details>
          <div className="inline-actions">
            {live ? (
              <button
                type="button"
                className="danger-outline"
                onClick={async () => {
                  if (
                    await confirm({
                      title: "Tirar a exposição do ar?",
                      body: "Visitantes deixam de ver todas as obras até você colocá-la no ar de novo. Os status das obras não mudam.",
                      confirmLabel: "Tirar do ar",
                      tone: "danger",
                    })
                  )
                    void onArchive();
                }}
              >
                Tirar do ar
              </button>
            ) : (
              <button
                type="button"
                className="outline"
                onClick={() => void onPublish()}
              >
                Colocar no ar
              </button>
            )}
          </div>
        </fieldset>
      </form>
    </Section>
  );
}
