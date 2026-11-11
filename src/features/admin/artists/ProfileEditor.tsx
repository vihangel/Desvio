import type { Artist, StoredFile } from "../../../domain/entities";
import type { ArtistProfile } from "../../../domain/review";
import { useFormDraft } from "../useFormDraft";
import {
  FileButton,
  FormPage,
  Section,
  TextAreaField,
  TextField,
  UnsavedPill,
  UrlField,
} from "../ui";
import Avatar from "./Avatar";
const profileOf = ({
  location,
  bio,
  source,
  photo,
}: Artist): ArtistProfile => ({
  location,
  bio,
  source,
  ...(photo ? { photo } : {}),
});
// The artist's own page in the admin: what visitors read about them.
export default function ProfileEditor({
  artist,
  busy,
  remote,
  onSave,
  onBack,
  onUploadPhoto,
  onDirty,
}: {
  artist: Artist;
  busy: boolean;
  remote: boolean;
  onSave: (profile: ArtistProfile) => Promise<boolean>;
  onBack: () => void;
  onUploadPhoto: (file: File) => Promise<StoredFile | undefined>;
  onDirty: (dirty: boolean) => void;
}) {
  const {
    value: profile,
    setValue,
    dirty,
    reset,
  } = useFormDraft(profileOf(artist), false, onDirty);
  const change = (patch: Partial<ArtistProfile>) =>
    setValue((current) => ({ ...current, ...patch }));
  return (
    <FormPage
      title="Seu perfil"
      backLabel="Início"
      onBack={onBack}
      badge={dirty ? <UnsavedPill /> : undefined}
      busy={busy}
      dirty={dirty}
      onSave={() => void onSave(profile)}
      onDiscard={reset}
    >
      <Section title="Foto" description="Aparece na página Artistas do site.">
        <div className="photo-field">
          <Avatar artist={{ ...artist, photo: profile.photo }} size={96} />
          <div>
            <FileButton
              label={profile.photo ? "Trocar foto" : "Escolher foto"}
              accept="image/png,image/jpeg,image/webp"
              onFile={async (file) => {
                const photo = await onUploadPhoto(file);
                if (photo) change({ photo });
              }}
            />
            {profile.photo && (
              <button
                type="button"
                className="link-button danger-link"
                onClick={() => setValue(({ photo: _photo, ...rest }) => rest)}
              >
                Remover foto
              </button>
            )}
            <small className="field-hint">
              JPEG, PNG ou WebP. A imagem é reduzida automaticamente
              {remote ? " antes de enviar" : ""}.
            </small>
          </div>
        </div>
      </Section>
      <Section
        title="Sobre você"
        description={`O nome (${artist.name}) aparece nos créditos das obras; para mudá-lo, fale com a curadoria.`}
      >
        <TextField
          label="Localização"
          hint="Ex.: Cuiabá, MT."
          value={profile.location}
          onChange={(location) => change({ location })}
        />
        <TextAreaField
          label="Biografia"
          hint="Em primeira ou terceira pessoa, como preferir."
          rows={7}
          value={profile.bio}
          onChange={(bio) => change({ bio })}
        />
        <UrlField
          label="Link"
          hint="Site, portfólio ou rede social (opcional)."
          value={profile.source}
          onChange={(source) => change({ source })}
        />
      </Section>
    </FormPage>
  );
}
