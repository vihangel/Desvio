import { LINK_KINDS } from "../../../domain/artistMap";
import type { Artist, ArtistLink } from "../../../domain/entities";
import { ARTIST_LINKS } from "../../../domain/validation";
import { Section, SelectField, TextField, UrlField } from "../ui";
// What the card of the map of artists says about the person.
export default function MapSection({
  artist,
  works,
  onChange,
}: {
  artist: Artist;
  works: number;
  onChange: (patch: Partial<Artist>) => void;
}) {
  const links = artist.links ?? [];
  const changeLink = (index: number, patch: Partial<ArtistLink>) =>
    onChange({
      links: links.map((link, i) =>
        i === index ? { ...link, ...patch } : link,
      ),
    });
  return (
    <Section
      title="Mapa de artistas"
      description="Coloque só o que a pessoa autorizou mostrar. Nunca CPF, endereço, telefone ou e-mail pessoal."
    >
      <div className="field">
        <label className="checkbox-field">
          <input
            type="checkbox"
            checked={!!artist.mapOnly}
            onChange={(e) => onChange({ mapOnly: e.target.checked })}
          />
          Só no mapa
        </label>
        <small className="field-hint">
          Aparece só no mapa. Não quer dizer que a obra está exposta.
        </small>
      </div>
      {artist.mapOnly && works > 0 && (
        <p className="callout">
          Esta pessoa tem {works} obra(s) no acervo. Se a obra está exposta,
          desmarque “Só no mapa” para ela aparecer entre artistas em exposição.
        </p>
      )}
      <TextField
        label="O que produz"
        hint="Em poucas palavras. Ex.: pintura, fotografia e bordado."
        value={artist.practice ?? ""}
        onChange={(practice) => onChange({ practice })}
      />
      <TextField
        label="Ano de nascimento"
        hint="Opcional. O mapa mostra só a idade aproximada."
        inputMode="numeric"
        maxLength={4}
        value={artist.birthYear ? String(artist.birthYear) : ""}
        onChange={(text) =>
          onChange({ birthYear: Number(text.replace(/\D/g, "")) || undefined })
        }
      />
      {links.map((link, i) => (
        <fieldset className="artist-link-fields" key={i}>
          <legend className="field-label">Link {i + 1}</legend>
          <div className="field-row">
            <SelectField
              label="Tipo"
              value={link.kind}
              options={LINK_KINDS}
              onChange={(kind) => changeLink(i, { kind })}
            />
            <TextField
              label="Nome do link"
              hint="Opcional. Ex.: Instagram."
              value={link.label ?? ""}
              onChange={(label) => changeLink(i, { label })}
            />
          </div>
          <UrlField
            label="Endereço do link"
            hint="Começa com https://. Os arquivos ficam no site da pessoa, não no museu."
            value={link.url}
            onChange={(url) => changeLink(i, { url })}
          />
          <button
            type="button"
            className="link-button danger-link"
            onClick={() => onChange({ links: links.filter((_, n) => n !== i) })}
          >
            Remover link {i + 1}
          </button>
        </fieldset>
      ))}
      {links.length < ARTIST_LINKS && (
        <button
          type="button"
          className="outline"
          onClick={() =>
            onChange({ links: [...links, { kind: "social", url: "" }] })
          }
        >
          + Adicionar link
        </button>
      )}
    </Section>
  );
}
