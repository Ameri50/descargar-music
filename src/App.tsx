import { useCallback, useRef, useState } from 'react';
import {
  AudioLines,
  BadgeCheck,
  Disc3,
  ListMusic,
  Link2,
  Play,
  ShieldCheck,
} from 'lucide-react';
import SearchForm, { type LinkSource } from './components/SearchForm';
import ResultView from './components/ResultView';
import HistoryPanel from './components/HistoryPanel';
import { analyzeLink } from './lib/api';
import { clearHistory, loadHistory, pushHistory, type HistoryEntry } from './lib/history';
import type { AnalyzeResponse } from './types';

const SPOTIFY_WEB = /open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:album|playlist|track)\//i;
const SPOTIFY_URI = /^spotify:(?:album|playlist|track):[A-Za-z0-9]+$/;
const YOUTUBE_WEB =
  /^(?:https?:\/\/)?(?:www\.|m\.|music\.)?(?:youtube\.com\/(?:watch\?|shorts\/|embed\/|live\/)|youtu\.be\/)/i;

export default function App() {
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<AnalyzeResponse | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>(() => loadHistory());
  const [source, setSource] = useState<LinkSource>('spotify');

  const resultRef = useRef<HTMLDivElement | null>(null);

  const analyze = useCallback(
    async (raw: string) => {
      const value = raw.trim();
      if (busy) return;
      if (!value) {
        setError('Pega un enlace de Spotify o de YouTube para empezar.');
        return;
      }
      if (!SPOTIFY_WEB.test(value) && !SPOTIFY_URI.test(value) && !YOUTUBE_WEB.test(value)) {
        setError(
          'Ese enlace no es de Spotify ni de YouTube. Usa open.spotify.com/album/…, youtube.com/watch?v=… o youtu.be/…'
        );
        return;
      }

      setInput(value);
      setBusy(true);
      setError('');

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
    [busy]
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
            Spotify · YouTube
          </span>
        </header>

        <main>
          <section className="pt-14 sm:pt-20">
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-emerald-400/20 bg-emerald-400/[0.07] px-3 py-1 text-xs font-medium text-emerald-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Metadatos · Reproductor oficial
            </p>
            <h1 className="max-w-3xl text-balance text-4xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
              Tu enlace de Spotify o YouTube,
              <span className="bg-gradient-to-r from-emerald-300 to-lime-200 bg-clip-text text-transparent">
                {' '}
                convertido en una ficha completa.
              </span>
            </h1>
            <p className="mt-4 max-w-2xl text-pretty text-[15px] leading-relaxed text-zinc-400 sm:text-base">
              Pega un enlace de álbum, playlist o canción de Spotify, o un video de YouTube.
              MusicLink lo detecta y lo abre con el reproductor oficial de Spotify o de YouTube para
              que lo escuches dentro de la página, sin descargar audio.
            </p>

            <div className="mt-8">
              <SearchForm
                value={input}
                onChange={setInput}
                onSubmit={analyze}
                busy={busy}
                error={error}
                source={source}
                onSourceChange={setSource}
              />
            </div>

            <ul className="mt-8 grid gap-3 text-sm sm:grid-cols-3">
              <li className="glass flex items-start gap-3 rounded-2xl p-4">
                <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                <span className="text-zinc-400">
                  <b className="font-medium text-zinc-200">Metadatos oficiales</b>: portada, artistas,
                  año y pistas de Spotify, o título y canal de YouTube.
                </span>
              </li>
              <li className="glass flex items-start gap-3 rounded-2xl p-4">
                <Play className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                <span className="text-zinc-400">
                  <b className="font-medium text-zinc-200">Reproductor oficial</b> de Spotify o YouTube
                  incrustado: escucha dentro de la página.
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
                <ResultView data={result} />
              </div>
            ) : (
              <section className="mt-14 grid gap-3 sm:grid-cols-3">
                {[
                  {
                    icon: Link2,
                    title: '1 · Pega el enlace',
                    text: 'Copia el enlace desde Spotify o YouTube: Compartir → Copiar enlace.',
                  },
                  {
                    icon: ListMusic,
                    title: '2 · Revisa la ficha',
                    text: 'Portada, artistas, año y canciones de Spotify, o el video y su canal.',
                  },
                  {
                    icon: Disc3,
                    title: '3 · Escúchalo dentro',
                    text: 'El reproductor oficial de Spotify o YouTube suena en la página, sin descargar audio.',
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
              MusicLink muestra metadatos públicos y el reproductor oficial de Spotify o YouTube. No
              descarga, extrae ni convierte el audio protegido.
            </p>
            <p className="mt-2">
              Hecho con React, Vite y las APIs oficiales de Spotify y YouTube. Las credenciales viven solo en el
              servidor.
            </p>
          </footer>
        </main>
      </div>

    </div>
  );
}
