import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { youtubeId } from "../domain/youtube";
import { mediaPlayback } from "./mediaPlayback";
import { loadYoutubeApi, type YoutubePlayer } from "./youtubeApi";
import { usePreferences } from "./preferences";
export default function YouTubeVideo({
  url,
  title,
  active,
  autoplay,
  poster,
  onPlay,
}: {
  url: string;
  title: string;
  // Scene preview: plays while the visitor faces the screen, with sound only
  // if the visitor turned it on (videos in the 3D museum start muted).
  active?: boolean;
  // Dialog: starts with sound right after the visitor opened it.
  autoplay?: boolean;
  // Takes the place of the player when YouTube refuses.
  poster?: string;
  // It really started: YouTube may refuse, as with an age restriction.
  onPlay?: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const player = useRef<YoutubePlayer | undefined>(undefined);
  const autoplayRef = useRef(autoplay);
  const onPlayRef = useRef(onPlay);
  onPlayRef.current = onPlay;
  const { sound } = usePreferences();
  const token = useRef(crypto.randomUUID()).current;
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [error, setError] = useState("");
  const [manualPause, setManualPause] = useState(false);
  const owner = useSyncExternalStore(
    mediaPlayback.subscribe,
    mediaPlayback.current,
    mediaPlayback.current,
  );
  const videoId = youtubeId(url);
  useEffect(() => {
    if (!host.current || !videoId) return;
    let mounted = true;
    setReady(false);
    setError("");
    const node = document.createElement("div");
    host.current.append(node);
    const unregister = mediaPlayback.register(token, () => {
      player.current?.pauseVideo();
      setPlaying(false);
    });
    void loadYoutubeApi()
      .then((api) => {
        if (!mounted) return;
        player.current = new api.Player(node, {
          videoId,
          host: "https://www.youtube-nocookie.com",
          playerVars: {
            origin: window.location.origin,
            playsinline: 1,
            controls: 1,
            autoplay: 0,
            rel: 0,
            // Captions on by default, in Portuguese when available.
            cc_load_policy: 1,
            cc_lang_pref: "pt",
            hl: "pt-BR",
          },
          events: {
            onReady: (e) => {
              if (!mounted) return;
              e.target.getIframe?.().setAttribute("title", `Vídeo: ${title}`);
              if (autoplayRef.current) {
                mediaPlayback.claim(token);
                e.target.unMute();
                setMuted(false);
                e.target.playVideo();
              } else e.target.mute();
              setReady(true);
            },
            onStateChange: (e) => {
              if (!mounted) return;
              if (e.data === 1 && document.hidden) {
                player.current?.pauseVideo();
                return;
              }
              setPlaying(e.data === 1);
              if (e.data === 1) onPlayRef.current?.();
              if (e.data === 2 || e.data === 0) setManualPause(true);
              if (e.data === 1) mediaPlayback.claim(token);
              if (e.data === 0 || e.data === 2) mediaPlayback.release(token);
            },
            onError: () => {
              if (mounted) {
                setManualPause(true);
                mediaPlayback.release(token);
                setError("Este vídeo só pode ser visto no YouTube.");
              }
            },
            // Browsers may refuse sound without a recent gesture; keep the
            // video going silently and let the visitor turn the sound on.
            onAutoplayBlocked: () => {
              if (!mounted) return;
              player.current?.mute();
              setMuted(true);
              player.current?.playVideo();
            },
          },
        });
      })
      .catch((error) => {
        if (mounted) setError(error.message);
      });
    return () => {
      mounted = false;
      unregister();
      player.current?.destroy();
      player.current = undefined;
      node.remove();
    };
  }, [videoId, token, title]);
  useEffect(() => {
    if (!ready || active === undefined || document.hidden) return;
    if (!active) {
      player.current?.pauseVideo();
      mediaPlayback.release(token);
      setManualPause(false);
    } else if (!manualPause && (owner === null || owner === token)) {
      if (sound) player.current?.unMute();
      else player.current?.mute();
      setMuted(!sound);
      player.current?.playVideo();
    }
  }, [active, ready, owner, manualPause, token, sound]);
  return (
    <div className="video-player" role="group" aria-label={`Vídeo: ${title}`}>
      <div ref={host} className="youtube-host" hidden={!!error} />
      {error && (
        <div className="video-refused">
          {poster && <img src={poster} alt="" />}
          <p role="status">{error}</p>
        </div>
      )}
      <div className="media-controls" hidden={!!error}>
        <button
          disabled={!ready}
          onClick={() => {
            setError("");
            if (playing) {
              setManualPause(true);
              player.current?.pauseVideo();
              mediaPlayback.release(token);
            } else {
              mediaPlayback.claim(token);
              setManualPause(false);
              player.current?.playVideo();
            }
          }}
        >
          {playing ? "Pausar" : "Reproduzir"}
        </button>
        <button
          disabled={!ready}
          onClick={() => {
            mediaPlayback.claim(token);
            if (muted) player.current?.unMute();
            else player.current?.mute();
            setMuted(!muted);
          }}
        >
          {muted ? "Ativar som" : "Silenciar"}
        </button>
        <a href={url} target="_blank" rel="noopener noreferrer">
          Abrir no YouTube
          <span className="sr-only"> (abre em nova aba)</span>
        </a>
      </div>
      {error && (
        <a
          className="solid"
          href={url}
          target="_blank"
          rel="noopener noreferrer"
        >
          Assistir no YouTube
          <span className="sr-only"> (abre em nova aba)</span>
        </a>
      )}
    </div>
  );
}
