import { useState } from 'react';
import {
  BadgeCheck,
  Check,
  Copy,
  Disc3,
  Download,
  ExternalLink,
  ListMusic,
  Music2,
  Play,
  Radio,
  Shuffle,
  Timer,
  Youtube,
} from 'lucide-react';
import type { AnalyzeResponse } from '../types';
import { downloadCsv, formatTotal, KIND_LABEL } from '../lib/format';

interface Props {
  data: AnalyzeResponse;
}

export default function ResultView({ data }: Props) {
  const { item } = data;
  const [copied, setCopied] = useState('');

  const copy = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
    } catch {
      setCopied('error');
    }
    window.setTimeout(() => setCopied(''), 1600);
  };

  const totalMs = item.tracks.reduce((sum, track) => sum + track.durationMs, 0);

  const isYoutube = data.source === 'youtube' || item.kind === 'video';

  const playableTracks = item.tracks.filter((track) => track.spotifyUrl);
  const canShuffle = !isYoutube && item.kind !== 'track' && playableTracks.length > 1;

  const playRandom = () => {
    const pick = playableTracks[Math.floor(Math.random() * playableTracks.length)];
    if (pick) window.open(pick.spotifyUrl, '_blank', 'noopener');
  };

  const spotifyEmbedUrl = (() => {
    if (isYoutube) return '';
    const match = item.spotifyUrl.match(
      /open\.spotify\.com\/(?:intl-[a-z-]+\/)?(album|playlist|track)\/([a-zA-Z0-9]{10,})/i
    );
    const kind = match?.[1]?.toLowerCase();
    const id = match?.[2] || (/^[a-zA-Z0-9]{10,}$/.test(item.id) ? item.id : '');
    if (!kind || !id) return '';
    return `https://open.spotify.com/embed/${kind}/${id}?utm_source=generator&theme=0`;
  })();

  const youtubeEmbedUrl = isYoutube ? `https://www.youtube.com/embed/${item.id}?rel=0` : '';
  const hasPlayer = Boolean(spotifyEmbedUrl || youtubeEmbedUrl);

  return (
    <section className="animate-rise">
      <div className="glass relative overflow-hidden rounded-3xl p-5 sm:p-7">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(52,211,153,0.16),transparent_55%)]" />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-end">
          <div className="relative h-40 w-40 shrink-0 overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-500/25 to-emerald-950/40 shadow-glow sm:h-48 sm:w-48">
            {item.coverUrl ? (
              <img
                src={item.coverUrl}
                alt={`Portada de ${item.name}`}
                className="h-full w-full object-cover"
                loading="lazy"
              />
            ) : (
              <div className="grid h-full w-full place-items-center text-emerald-200/70">
                <Music2 className="h-12 w-12" />
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="pill border-emerald-400/25 bg-emerald-400/10 text-emerald-200">
                {isYoutube ? (
                  <Youtube className="h-3.5 w-3.5" />
                ) : (
                  <Disc3 className="h-3.5 w-3.5" />
                )}
                {KIND_LABEL[item.kind]}
              </span>
              {item.releaseYear && <span className="pill">{item.releaseYear}</span>}
              {item.tracks.length > 0 && (
                <span className="pill">
                  <ListMusic className="h-3.5 w-3.5" />
                  {item.tracks.length} canciones
                </span>
              )}
              {totalMs > 0 && (
                <span className="pill">
                  <Timer className="h-3.5 w-3.5" />
                  {formatTotal(totalMs)}
                </span>
              )}
              {data.source === 'youtube' ? (
                <span className="pill border-red-400/20 bg-red-500/10 text-red-200">
                  <Youtube className="h-3.5 w-3.5" />
                  YouTube
                </span>
              ) : data.source === 'spotify' || data.source === 'spotify_embed' ? (
                <span className="pill border-sky-400/20 bg-sky-400/10 text-sky-200">
                  <BadgeCheck className="h-3.5 w-3.5" />
                  Metadatos oficiales
                </span>
              ) : data.source === 'musicbrainz' ? (
                <span className="pill border-amber-400/20 bg-amber-400/10 text-amber-200">
                  <Radio className="h-3.5 w-3.5" />
                  MusicBrainz
                </span>
              ) : data.source === 'deezer' ? (
                <span className="pill border-amber-400/20 bg-amber-400/10 text-amber-200">
                  <Radio className="h-3.5 w-3.5" />
                  Deezer
                </span>
              ) : (
                <span className="pill border-amber-400/20 bg-amber-400/10 text-amber-200">
                  <Radio className="h-3.5 w-3.5" />
                  Vista básica
                </span>
              )}
            </div>

            <h2 className="mt-3 text-balance text-2xl font-semibold tracking-tight sm:text-4xl">
              {item.name}
            </h2>
            <p className="mt-1 text-sm text-zinc-400 sm:text-base">
              {item.artists.length
                ? item.artists.join(' · ')
                : item.owner
                  ? `Playlist de ${item.owner}`
                  : isYoutube
                    ? 'Canal desconocido'
                    : 'Artista desconocido'}
              {item.albumName ? ` · ${item.albumName}` : ''}
            </p>
            {item.label && <p className="mt-1 text-xs text-zinc-500">{item.label}</p>}

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <a
                href={item.spotifyUrl}
                target="_blank"
                rel="noreferrer"
                className="btn-accent px-5 py-2.5 text-sm"
              >
                {isYoutube ? (
                  <ExternalLink className="h-4 w-4" />
                ) : (
                  <Play className="h-4 w-4" />
                )}
                {isYoutube ? 'Abrir en YouTube' : item.kind === 'track' ? 'Reproducir' : 'Reproducir todo'}
              </a>
              {canShuffle && (
                <button type="button" className="btn-ghost" onClick={playRandom}>
                  <Shuffle className="h-4 w-4" />
                  Aleatorio
                </button>
              )}
              <button
                type="button"
                className="btn-ghost"
                onClick={() => copy(item.spotifyUrl, 'spotify')}
              >
                {copied === 'spotify' ? (
                  <Check className="h-4 w-4 text-emerald-300" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
                {copied === 'spotify' ? 'Copiado' : 'Copiar enlace'}
              </button>
              {item.tracks.length > 0 && (
                <button type="button" className="btn-ghost" onClick={() => downloadCsv(item)}>
                  <Download className="h-4 w-4" />
                  Descargar CSV
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {hasPlayer && (
        <div className="glass mt-4 rounded-3xl p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <p className="flex items-center gap-2 text-sm font-medium text-zinc-200">
              {isYoutube ? (
                <Youtube className="h-4 w-4 text-red-400" />
              ) : (
                <Disc3 className="h-4 w-4 text-emerald-300" />
              )}
              {isYoutube ? 'Reproductor oficial de YouTube' : 'Reproductor oficial de Spotify'}
            </p>
            <p className="text-xs text-zinc-500">
              {isYoutube
                ? 'El audio lo sirve YouTube desde su reproductor oficial. MusicLink no lo descarga ni lo extrae.'
                : 'Con tu cuenta de Spotify suenan las canciones completas. MusicLink no extrae el audio.'}
            </p>
          </div>

          {isYoutube ? (
            <div className="mt-3 aspect-video w-full overflow-hidden rounded-2xl bg-black">
              <iframe
                title={`Reproductor de YouTube: ${item.name}`}
                src={youtubeEmbedUrl}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                loading="lazy"
                className="h-full w-full"
                style={{ border: 0 }}
              />
            </div>
          ) : (
            <>
              <p className="mt-2 hidden text-xs text-zinc-500 sm:block">
                Si solo suena un fragmento de 30 s, inicia sesión en Spotify dentro del reproductor:
                es el límite de Spotify para invitados.
              </p>
              <div className="mt-3 rounded-2xl border border-emerald-400/25 bg-emerald-400/[0.07] p-3 sm:hidden">
                <p className="text-xs leading-relaxed text-emerald-100/90">
                  En el móvil el navegador no comparte tu sesión de Spotify con este reproductor:
                  Spotify lo pinta en versión compacta (sin barra de progreso) y solo deja oír{' '}
                  <b className="font-semibold">Muestra</b> de 30 s. No depende del tamaño de pantalla:
                  con sesión iniciada y cookies de terceros permitidas (Chrome de Android) se ve como
                  en la computadora. En iPhone es imposible; para oírlo completo, ábrelo en la app.
                </p>
                <a
                  href={item.spotifyUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-accent mt-2 w-full justify-center py-2.5 text-sm"
                >
                  <ExternalLink className="h-4 w-4" />
                  Abrir en la app de Spotify
                </a>
              </div>
              <iframe
                title={`Reproductor de Spotify: ${item.name}`}
                src={spotifyEmbedUrl}
                width="100%"
                height={item.kind === 'track' ? 152 : 352}
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                loading="lazy"
                className="mt-3 block w-full rounded-2xl"
                style={{ border: 0 }}
              />
            </>
          )}
        </div>
      )}
    </section>
  );
}
