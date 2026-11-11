import ProfileEditor from "../artists/ProfileEditor";
import { NotFound } from "../ui";
import type { AdminContext } from "./types";
export function ProfileScreen({ admin }: { admin: AdminContext }) {
  const { state, access, remote, editor, setDirty, open, toList } = admin;
  const artist =
    access.kind === "artist"
      ? state.draft.artists.find((a) => a.id === access.artistId)
      : undefined;
  if (!artist)
    return (
      <NotFound
        text="Esta área é do perfil da pessoa artista."
        onBack={() => toList("start")}
      />
    );
  return (
    <ProfileEditor
      key={`${artist.id}:${state.revision}`}
      artist={artist}
      busy={editor.busy}
      remote={remote}
      onDirty={setDirty}
      onBack={() => open("start")}
      onUploadPhoto={editor.uploadPhoto}
      onSave={(profile) => editor.saveArtistProfile(artist.id, profile)}
    />
  );
}
