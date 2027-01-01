import { useAuth } from "./features/auth/useAuth";
import ResetPassword from "./features/auth/ResetPassword";
import { useDemoMontage } from "./app/useDemoMontage";
import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { usePageA11y } from "./app/usePageA11y";
import {
  applyPreferences,
  preferences,
  usePreferences,
} from "./shared/preferences";
import { booksOf } from "./shared/library";
import VLibras from "./shared/VLibras";
import type { Artwork } from "./domain/entities";
import { publicWorks } from "./domain/setWorks";
import { useNavigation } from "./app/useNavigation";
import { useCollection } from "./app/useCollection";
import {
  badges,
  collectionRepository,
  artistRepository,
  loadLinsckerPreview,
  dataMode,
  authService,
  chat,
  company,
  mural,
  survey,
} from "./app/services";
import { useMember } from "./app/useMember";
import { visitMemory } from "./shared/visitMemory";
import AccountDialog from "./features/visit/AccountDialog";
import SurveyDialog from "./features/survey/SurveyDialog";
import VisitInvite from "./features/survey/VisitInvite";
import AdminArea from "./app/AdminArea";
import DismissibleAlert from "./shared/DismissibleAlert";
import Header from "./shared/Header";
import ArtworkDialog from "./shared/ArtworkDialog";
import HomePage from "./features/home/HomePage";
import CatalogPage from "./features/catalog/CatalogPage";
import ArtistsPage from "./features/artists/ArtistsPage";
import VisitPage from "./features/visit/VisitPage";
import AboutPage from "./features/about/AboutPage";
import FoundationsPage from "./features/about/FoundationsPage";
import CallsPage from "./features/calls/CallsPage";
import PolicyPage from "./features/policies/PolicyPage";
import { PRIVACY, RULES } from "./features/policies/texts";
import Footer from "./shared/Footer";
const CatalogueDialog = lazy(() => import("./shared/CatalogueDialog"));
// Institutional texts do not wait for the collection.
const TEXT_PAGES = ["about", "foundations", "calls", "rules", "privacy"];
const LocalPreviewPage = import.meta.env.DEV
  ? lazy(() => import("./features/visit/LocalPreviewPage"))
  : null;
export default function App() {
  const { page, go } = useNavigation();
  usePageA11y(page);
  const prefs = usePreferences();
  useEffect(() => applyPreferences(prefs), [prefs]);
  const [librasError, setLibrasError] = useState("");
  const librasFailed = useCallback((message: string) => {
    setLibrasError(message);
    preferences.set({ libras: false });
  }, []);
  const auth = useAuth(authService);
  const artistId =
    auth.role === "artist" && !auth.editor ? auth.artistId : null;
  const repository = artistId ? artistRepository : collectionRepository;
  const { state, setState, loading, error, recover, reload } = useCollection(
    repository,
    // An account that only writes in the chat sees the same as everyone else.
    auth.role ? `${auth.userId}:${auth.role}:${artistId}` : "visitor",
  );
  const accounts = chat?.accounts;
  const member = useMember(accounts);
  const [dialog, setDialog] = useState<"account" | "survey" | null>(null);
  const closeDialog = useCallback(() => setDialog(null), []);
  const openAccount = accounts && (() => setDialog("account"));
  const openSurvey = survey && (() => setDialog("survey"));
  // Undefined while the account's permissions are on their way.
  const staff =
    !authService || auth.userId || auth.error ? !!auth.role : undefined;
  const [selected, setSelected] = useState<Artwork | null>(null);
  const [guided, setGuided] = useState(false);
  const close = useCallback(() => setSelected(null), []);
  // The page the exhibition's catalogue is open at.
  const [catalogue, setCatalogue] = useState<number | null>(null);
  const openCatalogue = useCallback((page = 1) => setCatalogue(page), []);
  const closeCatalogue = useCallback(() => setCatalogue(null), []);
  const navigate = (next: Parameters<typeof go>[0]) => {
    close();
    closeCatalogue();
    go(next);
  };
  const { snapshot, error: previewError } = useDemoMontage(
    state?.published,
    dataMode === "demo",
  );
  const needsCollection = !TEXT_PAGES.includes(page);
  const works =
    snapshot && snapshot.exhibition.status === "published"
      ? publicWorks(snapshot)
      : [];
  return (
    <div className="app">
      <a className="skip-link" href="#conteudo">
        Pular para o conteúdo
      </a>
      <Header
        go={navigate}
        current={page}
        account={
          openAccount && {
            name: member?.name ?? undefined,
            signedIn: !!member,
            onOpen: openAccount,
          }
        }
      />
      <VLibras enabled={prefs.libras} onError={librasFailed} />
      {librasError && (
        <DismissibleAlert
          text={librasError}
          actionLabel="Fechar"
          onAction={() => setLibrasError("")}
        />
      )}
      <div id="conteudo" tabIndex={-1}>
        {page === "about" && (
          <AboutPage
            onVisit={(guidedVisit = false) => {
              setGuided(guidedVisit);
              navigate("visit");
            }}
            onCollection={() => navigate("catalog")}
            go={navigate}
          />
        )}
        {page === "foundations" && <FoundationsPage go={navigate} />}
        {page === "calls" && <CallsPage go={navigate} />}
        {page === "privacy" && (
          <PolicyPage
            key="privacy"
            policy={PRIVACY}
            other={{ page: "rules", label: "Política do museu" }}
            accounts={chat?.accounts}
            go={navigate}
          />
        )}
        {page === "rules" && (
          <PolicyPage
            key="rules"
            policy={RULES}
            other={{ page: "privacy", label: "Política de privacidade" }}
            go={navigate}
          />
        )}
        {dataMode === "demo" && import.meta.env.DEV && page === "home" && (
          <aside className="local-preview-link" aria-label="Prévia local">
            <span>Obras de Linscker disponíveis para montagem local.</span>
            <button onClick={() => navigate("preview")}>
              Abrir prévia das obras →
            </button>
          </aside>
        )}

        {/* Visitors never sign in, so access errors only matter in the admin. */}
        {auth.error && (page === "admin" || page === "reset_password") && (
          <DismissibleAlert
            text={auth.error}
            actionLabel="Tentar de novo"
            onAction={auth.retry}
          />
        )}
        {previewError && (
          <p className="local-preview-link" role="alert">
            {previewError}
          </p>
        )}
        {loading && needsCollection && (
          <main className="admin" role="status">
            Carregando acervo…
          </main>
        )}
        {error && needsCollection && (
          <main className="admin">
            <p role="alert">{error}</p>
            <button onClick={() => void reload()}>Tentar novamente</button>
            {dataMode === "demo" && (
              <button onClick={() => void recover()}>
                Restaurar demonstração local
              </button>
            )}
          </main>
        )}
        {!loading && !error && state && snapshot && (
          <>
            {page === "home" && (
              <HomePage
                snapshot={
                  snapshot.exhibition.status === "published"
                    ? snapshot
                    : { ...snapshot, records: [], placements: [] }
                }
                onVisit={(value) => {
                  setGuided(value);
                  navigate("visit");
                }}
                onCollection={() => navigate("catalog")}
                onArtists={() => navigate("artists")}
              />
            )}
            {page === "catalog" && (
              <CatalogPage
                works={works}
                onSelect={setSelected}
                onCatalogue={openCatalogue}
              />
            )}
            {page === "artists" && (
              <ArtistsPage
                artists={snapshot.artists}
                works={works}
                onSelect={setSelected}
              />
            )}
            {page === "visit" && (
              <VisitPage
                works={works}
                artists={snapshot.artists}
                rooms={snapshot.rooms}
                books={booksOf(snapshot.exhibition)}
                onSelect={setSelected}
                disabled={!!selected || catalogue !== null || !!dialog}
                onCatalogue={openCatalogue}
                initialGuided={guided}
                onAbout={() => navigate("about")}
                connection={company}
                chatService={chat}
                badgeService={badges}
                muralService={mural}
                onAccount={openAccount}
                invite={(busy) => (
                  <VisitInvite
                    busy={busy}
                    signedIn={member === undefined ? undefined : !!member}
                    onAccount={openAccount}
                    onSurvey={openSurvey}
                  />
                )}
              />
            )}
            {page === "preview" && LocalPreviewPage && (
              <Suspense
                fallback={<main className="admin">Carregando prévia…</main>}
              >
                <LocalPreviewPage
                  base={state.published}
                  loadPreview={loadLinsckerPreview}
                />
              </Suspense>
            )}
            {page === "reset_password" && authService && (
              <ResetPassword
                service={authService}
                signedIn={!!auth.userId}
                loading={auth.loading}
                onDone={() => navigate("admin")}
                onLogin={() => navigate("admin")}
              />
            )}
            {page === "admin" && (
              <AdminArea
                auth={auth}
                artistId={artistId}
                state={state}
                repository={repository}
                onChange={setState}
                onExit={() => navigate("home")}
                onChangePassword={() => navigate("reset_password")}
              />
            )}
            {page === "not_found" && (
              <main className="admin">
                <h1>Página não encontrada</h1>
                <a
                  href="/"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate("home");
                  }}
                >
                  Voltar ao início
                </a>
              </main>
            )}
          </>
        )}
      </div>
      {page !== "visit" && page !== "admin" && page !== "preview" && (
        <Footer go={navigate} />
      )}
      {/* The work's sheet comes back when the catalogue is closed. */}
      {selected && catalogue === null && (
        <ArtworkDialog
          key={selected.id}
          selected={selected}
          onClose={close}
          onCatalogue={openCatalogue}
        />
      )}
      {dialog === "account" && accounts && (
        <AccountDialog
          accounts={accounts}
          member={member ?? null}
          initialForm="enter"
          staff={staff}
          onAdmin={() => {
            closeDialog();
            navigate("admin");
          }}
          onSurvey={visitMemory.answered() ? undefined : openSurvey}
          onClose={closeDialog}
        />
      )}
      {dialog === "survey" && survey && (
        <SurveyDialog service={survey} onClose={closeDialog} />
      )}
      {catalogue !== null && (
        <Suspense fallback={null}>
          <CatalogueDialog initialPage={catalogue} onClose={closeCatalogue} />
        </Suspense>
      )}
    </div>
  );
}
