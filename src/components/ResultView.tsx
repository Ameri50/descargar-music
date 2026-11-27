import { useState } from 'react';
import {
  ArrowUpRight,
  BadgeCheck,
  Check,
  Copy,
  Disc3,
  Download,
  ExternalLink,
  ListMusic,
  Loader2,
  Music2,
  Pause,
  Play,
  Radio,
  ShoppingBag,
  ShoppingCart,
  Timer,
} from 'lucide-react';
import type { AnalyzeResponse, Track } from '../types';
import { downloadCsv, formatDuration, formatTotal, KIND_LABEL } from '../lib/format';

interface Props {
  data: AnalyzeResponse;
  playingId: string | null;
  onPreview: (track: Track) => void;
  onPickDeezer?: (id: string) => void;
  picking?: boolean;
}

export default function ResultView({ data, playingId, onPreview, onPickDeezer, picking }: Props) {
  const { item } = data;
  const [copied, setCopied] = useState('');
  const [chosen, setChosen] = useState('');

  const hasCandidates = Boolean(data.candidates?.length);

  const copy = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
    } catch {
      setCopied('error');
    }
    window.setTimeout(() => setCopied(''), 1600);
  };

  const pick = (id: string) => {
    if (!onPickDeezer || picking) return;
    setChosen(id);
    onPickDeezer(id);
  };

  const totalMs = item.tracks.reduce((sum, track) => sum + track.durationMs, 0);

  const spotifyEmbedUrl = (() => {
    const match = item.spotifyUrl.match(
      /open\.spotify\.com\/(?:intl-[a-z-]+\/)?(album|playlist|track)\/([a-zA-Z0-9]{10,})/i
    );
    const kind = match?.[1]?.toLowerCase();
    const id = match?.[2] || (/^[a-zA-Z0-9]{10,}$/.test(item.id) ? item.id : '');
    if (!kind || !id) return '';
    return `https://open.spotify.com/embed/${kind}/${id}?utm_source=generator&theme=0`;
  })();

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
                <Disc3 className="h-3.5 w-3.5" />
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
              {data.source === 'spotify' || data.source === 'spotify_embed' ? (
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
                <ExternalLink className="h-4 w-4" />
                Escuchar completa
              </a>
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
              {item.kind !== 'playlist' && (
                <a href="#tiendas" className="btn-ghost">
                  <ShoppingBag className="h-4 w-4" />
                  Comprar o descargar
                </a>
              )}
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

      {spotifyEmbedUrl && (
        <div className="glass mt-4 rounded-3xl p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <p className="flex items-center gap-2 text-sm font-medium text-zinc-200">
              <Disc3 className="h-4 w-4 text-emerald-300" />
              Reproductor oficial de Spotify
            </p>
            <p className="text-xs text-zinc-500">
              Con tu cuenta de Spotify suenan las canciones completas. MusicLink no extrae el audio.
            </p>
          </div>
          <p className="mt-2 text-xs text-zinc-500">
            Si solo suena un fragmento de 30 s, inicia sesión en Spotify dentro del reproductor: es
            el límite de Spotify para invitados.
          </p>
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
        </div>
      )}

      {item.kind !== 'playlist' && (
        <div className="mt-6 overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03]">
        <div className="flex items-center justify-between border-b border-white/5 px-5 py-4">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-200">
            <ListMusic className="h-4 w-4 text-emerald-300" />
            Canciones
          </h3>
          <span className="text-xs text-zinc-500">{item.tracks.length || '—'}</span>
        </div>

        {item.tracks.length ? (
          <>
            <ul>
            {item.tracks.map((track, index) => {
              const isPlaying = playingId === track.id;
              return (
                <li
                  key={`${track.id}-${index}`}
                  className="grid grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-3 border-b border-white/[0.04] px-3 py-3 transition last:border-0 hover:bg-white/[0.035] sm:px-5"
                >
                  <span className="text-right text-xs tabular-nums text-zinc-500">
                    {index + 1}
                  </span>
                  <div className="min-w-0">
                    <p className={`truncate text-sm font-medium ${isPlaying ? 'text-emerald-300' : 'text-zinc-100'}`}>
                      {track.name}
                    </p>
                    <p className="truncate text-xs text-zinc-500">
                      {track.artists.join(', ') || 'Artista desconocido'}
                    </p>
                  </div>
                  <div className="flex items-center gap-0.5 sm:gap-1.5">
                    <span className="mr-1 text-xs tabular-nums text-zinc-500">
                      {formatDuration(track.durationMs)}
                    </span>
                    {track.previewUrl && (
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => onPreview(track)}
                        title={isPlaying ? 'Detener preview' : 'Preview oficial de 30 s'}
                        aria-label={isPlaying ? 'Detener preview' : `Escuchar preview de ${track.name}`}
                      >
                        {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                      </button>
                    )}
                    {track.spotifyUrl && (
                      <>
                        <button
                          type="button"
                          className="icon-btn hidden sm:inline-flex"
                          onClick={() => copy(track.spotifyUrl, track.id)}
                          title="Copiar enlace de Spotify"
                          aria-label={`Copiar enlace de ${track.name}`}
                        >
                          {copied === track.id ? (
                            <Check className="h-4 w-4 text-emerald-300" />
                          ) : (
                            <Copy className="h-4 w-4" />
                          )}
                        </button>
                        <a
                          href={track.spotifyUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="icon-btn"
                          title="Escuchar completa en Spotify"
                          aria-label={`Escuchar ${track.name} completa en Spotify`}
                        >
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      </>
                    )}
                    {track.storeUrl && (
                      <a
                        href={track.storeUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="icon-btn"
                        title="Comprar o descargar en iTunes"
                        aria-label={`Comprar o descargar ${track.name} en iTunes`}
                      >
                        <ShoppingCart className="h-4 w-4" />
                      </a>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </>
        ) : hasCandidates ? (
          <div className="px-4 py-5 sm:px-5">
            <p className="text-sm text-zinc-400">
              Encontramos {data.candidates!.length} álbumes con ese nombre en Deezer. Elige el correcto
              para cargar canciones, previews y enlaces de compra.
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {data.candidates!.map((candidate) => {
                const busy = picking && chosen === candidate.id;
                return (
                  <button
                    key={candidate.id}
                    type="button"
                    onClick={() => pick(candidate.id)}
                    disabled={picking}
                    className="group flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-3 text-left transition hover:border-emerald-400/30 hover:bg-emerald-400/[0.06] disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-gradient-to-br from-emerald-500/25 to-emerald-950/40">
                      {candidate.coverUrl ? (
                        <img
                          src={candidate.coverUrl}
                          alt=""
                          className="h-full w-full object-cover"
                          loading="lazy"
                        />
                      ) : (
                        <Music2 className="h-5 w-5 text-emerald-200/70" />
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-zinc-100">
                        {candidate.title}
                      </span>
                      <span className="block truncate text-xs text-zinc-500">
                        {candidate.artist || 'Artista desconocido'}
                        {candidate.tracks ? ` · ${candidate.tracks} canciones` : ''}
                      </span>
                    </span>
                    {busy ? (
                      <Loader2 className="h-4 w-4 shrink-0 animate-spin text-emerald-300" />
                    ) : (
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-zinc-500 transition group-hover:text-emerald-300" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <p className="px-5 py-10 text-center text-sm text-zinc-500">
            {data.warning === 'missing_credentials'
              ? 'La lista de canciones necesita credenciales de Spotify. Mientras tanto, usa las tiendas de abajo para comprar o descargar el álbum.'
              : data.warning
                ? 'No encontramos este álbum en MusicBrainz ni en Deezer. Prueba con otro enlace o compra desde las tiendas de abajo.'
                : 'Este contenido no tiene canciones disponibles.'}
          </p>
        )}
        </div>
      )}

      {item.kind !== 'playlist' && (
        <div id="tiendas" className="mt-8 scroll-mt-6">
        <div className="mb-4">
          <h3 className="flex items-center gap-2 text-lg font-semibold">
            <ShoppingBag className="h-5 w-5 text-emerald-300" />
            Comprar o descargar
          </h3>
          <p className="mt-1 text-sm text-zinc-500">
            Tiendas oficiales para conseguir el audio. MusicLink no extrae ni convierte el audio
            protegido de Spotify.
          </p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.stores.map((store) => (
            <a
              key={store.name}
              href={store.url}
              target="_blank"
              rel="noreferrer"
              className="group rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition hover:border-emerald-400/30 hover:bg-emerald-400/[0.06]"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="flex items-center gap-2 text-sm font-medium text-zinc-100">
                    {store.name}
                    {store.official && (
                      <BadgeCheck className="h-4 w-4 text-emerald-300" aria-label="Oficial" />
                    )}
                  </p>
                  {store.note && <p className="mt-1 text-xs text-zinc-500">{store.note}</p>}
                </div>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-zinc-500 transition group-hover:text-emerald-300" />
              </div>
            </a>
          ))}
        </div>
        </div>
      )}
    </section>
  );
}
