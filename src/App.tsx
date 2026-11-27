import { useCallback, useRef, useState } from 'react';
import {
  AudioLines,
  BadgeCheck,
  ListMusic,
  Link2,
  Play,
  ShieldCheck,
  ShoppingBag,
} from 'lucide-react';
import SearchForm from './components/SearchForm';
import ResultView from './components/ResultView';
import HistoryPanel from './components/HistoryPanel';
import PreviewBar from './components/PreviewBar';
import { analyzeLink, loadDeezerAlbum } from './lib/api';
import { clearHistory, loadHistory, pushHistory, type HistoryEntry } from './lib/history';
import type { AnalyzeResponse, Track } from './types';

const SPOTIFY_WEB = /open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:album|playlist|track)\//i;
const SPOTIFY_URI = /^spotify:(?:album|playlist|track):[A-Za-z0-9]+$/;

export default function App() {
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());
  const [previewTrack, setPreviewTrack] = useState<Track | null>(null);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [picking, setPicking] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const resultRef = useRef<HTMLDivElement | null>(null);

  const closePreview = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.removeAttribute('src');
    }
    setPreviewTrack(null);
    setPreviewPlaying(false);
  }, []);

  const handlePreview = useCallback(
    (track: Track) => {
      const audio = audioRef.current;
      if (!audio || !track.previewUrl) return;

      if (previewTrack?.id === track.id) {
        if (audio.paused) audio.play().catch(() => {});
        else audio.pause();
        return;
      }

      setPreviewTrack(track);
      audio.src = track.previewUrl;
      audio.currentTime = 0;
      audio.play().catch(() => setPreviewPlaying(false));
    },
    [previewTrack]
  );

  const analyze = useCallback(
    async (raw: string) => {
      const value = raw.trim();
      if (busy) return;
      if (!value) {
        setError('Pega un enlace de Spotify para empezar.');
        return;
      }
      if (!SPOTIFY_WEB.test(value) && !SPOTIFY_URI.test(value)) {
        setError(
          'Ese enlace no es de Spotify. Usa open.spotify.com/album/…, /playlist/… o /track/…'
        );
        return;
      }

      setInput(value);
      setBusy(true);
      setError('');
      closePreview();

      try {
        const data = await analyzeLink(value);
        setResult(data);
        setHistory((prev) =>
          pushHistory(prev, {
            url: value,
            kind: data.item.kind,
            name: data.item.name,
            artists: data.item.artists,
            coverUrl: data.item.coverUrl,
            at: Date.now(),
            source: data.source,
          })
        );
        window.requestAnimationFrame(() =>
          resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'No se pudo analizar el enlace.');
      } finally {
        setBusy(false);
      }
    },
    [busy, closePreview]
  );

  const pickDeezer = useCallback(
    async (deezerId: string) => {
      if (!result || picking) return;
      const spotifyUrl = result.item.spotifyUrl;
      setPicking(true);
      setError('');
      closePreview();

      try {
        const data = await loadDeezerAlbum(deezerId, spotifyUrl);
        setResult(data);
        setHistory((prev) =>
          pushHistory(prev, {
            url: spotifyUrl,
            kind: data.item.kind,
            name: data.item.name,
            artists: data.item.artists,
            coverUrl: data.item.coverUrl,
            at: Date.now(),
            source: data.source,
          })
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'No se pudo abrir ese álbum de Deezer.');
      } finally {
        setPicking(false);
      }
    },
    [closePreview, picking, result]
  );

  return (
    <div className="relative min-h-screen overflow-x-hidden">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-48 left-1/2 h-[38rem] w-[38rem] -translate-x-1/2 animate-drift rounded-full bg-emerald-500/10 blur-3xl" />
        <div className="absolute bottom-[-14rem] right-[-10rem] h-[30rem] w-[30rem] rounded-full bg-lime-400/[0.06] blur-3xl" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_15%_-10%,rgba(16,185,129,0.10),transparent_45%),radial-gradient(circle_at_85%_15%,rgba(163,230,53,0.05),transparent_40%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(5,7,10,0)_0%,rgba(5,7,10,0.65)_78%,#05070a_100%)]" />
      </div>

      <div className="mx-auto w-full max-w-5xl px-4 pb-32 pt-6 sm:px-6">
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-emerald-400 to-lime-300 text-emerald-950 shadow-lg shadow-emerald-500/20">
              <AudioLines className="h-5 w-5" />
            </div>
            <div>
              <p className="text-base font-semibold tracking-tight">MusicLink</p>
              <p className="text-xs text-zinc-500">Downloader de metadatos</p>
            </div>
          </div>
          <span className="pill hidden sm:inline-flex">
            <BadgeCheck className="h-3.5 w-3.5 text-emerald-300" />
            Spotify Web API
          </span>
        </header>

        <main>
          <section className="pt-14 sm:pt-20">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/[0.07] px-3 py-1 text-xs font-medium text-emerald-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Metadatos · Previews · Tiendas oficiales
            </p>
            <h1 className="max-w-3xl text-balance text-4xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
              Tu enlace de Spotify,
              <span className="bg-gradient-to-r from-emerald-300 to-lime-200 bg-clip-text text-transparent">
                {' '}
                convertido en un álbum completo.
              </span>
            </h1>
            <p className="mt-4 max-w-2xl text-pretty text-[15px] leading-relaxed text-zinc-400 sm:text-base">
              Pega un enlace de álbum, playlist o canción. MusicLink detecta el contenido, lista las
              canciones con su duración y te lleva a previews y tiendas autorizadas para conseguir
              el audio legalmente.
            </p>

            <div className="mt-8">
              <SearchForm
                value={input}
                onChange={setInput}
                onSubmit={analyze}
                busy={busy}
                error={error}
              />
            </div>

            <ul className="mt-8 grid gap-3 text-sm sm:grid-cols-3">
              <li className="glass flex items-start gap-3 rounded-2xl p-4">
                <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                <span className="text-zinc-400">
                  <b className="font-medium text-zinc-200">Metadatos oficiales</b> de Spotify: portada,
                  artistas, año y pistas.
                </span>
              </li>
              <li className="glass flex items-start gap-3 rounded-2xl p-4">
                <Play className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                <span className="text-zinc-400">
                  <b className="font-medium text-zinc-200">Previews de 30 s</b> cortesía de iTunes
                  cuando están disponibles.
                </span>
              </li>
              <li className="glass flex items-start gap-3 rounded-2xl p-4">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                <span className="text-zinc-400">
                  <b className="font-medium text-zinc-200">Solo fuentes autorizadas</b>: nada de extraer
                  audio protegido.
                </span>
              </li>
            </ul>
          </section>

          <div ref={resultRef} className="scroll-mt-6">
            {result ? (
              <div className="pt-12">
                <ResultView
                  data={result}
                  playingId={previewPlaying ? previewTrack?.id ?? null : null}
                  onPreview={handlePreview}
                  onPickDeezer={pickDeezer}
                  picking={picking}
                />
              </div>
            ) : (
              <section className="mt-14 grid gap-3 sm:grid-cols-3">
                {[
                  {
                    icon: Link2,
                    title: '1 · Pega el enlace',
                    text: 'Copia el enlace desde Spotify: Compartir → Copiar enlace.',
                  },
                  {
                    icon: ListMusic,
                    title: '2 · Revisa el álbum',
                    text: 'Portada, artistas, año y todas las canciones con su duración.',
                  },
                  {
                    icon: ShoppingBag,
                    title: '3 · Consigue el audio',
                    text: 'Escucha previews y compra en tiendas oficiales cuando esté disponible.',
                  },
                ].map(({ icon: Icon, title, text }) => (
                  <div key={title} className="glass rounded-2xl p-5">
                    <Icon className="h-5 w-5 text-emerald-300" />
                    <p className="mt-3 text-sm font-semibold text-zinc-200">{title}</p>
                    <p className="mt-1 text-sm text-zinc-500">{text}</p>
                  </div>
                ))}
              </section>
            )}
          </div>

          <div className="mt-10">
            <HistoryPanel
              entries={history}
              onPick={(url) => analyze(url)}
              onClear={() => setHistory(clearHistory())}
            />
          </div>

          <footer className="mt-16 border-t border-white/5 pt-6 text-xs leading-relaxed text-zinc-600">
            <p>
              MusicLink muestra metadatos públicos, previews oficiales y enlaces a tiendas
              autorizadas. No descarga, extrae ni convierte el audio protegido de Spotify.
            </p>
            <p className="mt-2">
              Hecho con React, Vite y la Spotify Web API. Las credenciales viven solo en el servidor.
            </p>
          </footer>
        </main>
      </div>

      {previewTrack && result && (
        <PreviewBar
          track={previewTrack}
          item={result.item}
          playing={previewPlaying}
          onToggle={() => handlePreview(previewTrack)}
          onClose={closePreview}
        />
      )}

      <audio
        ref={audioRef}
        preload="none"
        onPlay={() => setPreviewPlaying(true)}
        onPause={() => setPreviewPlaying(false)}
        onEnded={() => setPreviewPlaying(false)}
      />
    </div>
  );
}
