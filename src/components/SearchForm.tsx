import type { FormEvent } from 'react';
import { AlertCircle, Disc3, Link2, Loader2, Search, Youtube } from 'lucide-react';

export type LinkSource = 'spotify' | 'youtube';

interface Props {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (url: string) => void;
  busy: boolean;
  error: string;
  source: LinkSource;
  onSourceChange: (source: LinkSource) => void;
}

const TABS: Array<{ id: LinkSource; label: string; icon: typeof Disc3 }> = [
  { id: 'spotify', label: 'Spotify', icon: Disc3 },
  { id: 'youtube', label: 'YouTube', icon: Youtube },
];

export default function SearchForm({
  value,
  onChange,
  onSubmit,
  busy,
  error,
  source,
  onSourceChange,
}: Props) {
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!busy) onSubmit(value);
  };

  return (
    <form onSubmit={submit} className="w-full">
      <div className="mb-3 flex items-center gap-2">
        {TABS.map(({ id, label, icon: Icon }) => {
          const active = id === source;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSourceChange(id)}
              aria-pressed={active}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                active
                  ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-200'
                  : 'border-white/10 bg-white/[0.03] text-zinc-400 hover:border-white/20 hover:text-zinc-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <label className="relative flex-1">
          <span className="sr-only">Enlace de {source === 'youtube' ? 'YouTube' : 'Spotify'}</span>
          <Link2 className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-zinc-500" />
          <input
            value={value}
            onChange={(event) => onChange(event.target.value)}
            placeholder={
              source === 'youtube'
                ? 'https://www.youtube.com/watch?v=…'
                : 'https://open.spotify.com/album/…'
            }
            className="h-14 w-full rounded-2xl border border-white/10 bg-black/40 pl-12 pr-4 text-[15px] text-zinc-100 outline-none transition focus:border-emerald-400/60 focus:ring-4 focus:ring-emerald-400/10"
            inputMode="url"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
          />
        </label>
        <button
          type="submit"
          className="btn-accent h-14 shrink-0 px-7 text-[15px]"
          disabled={busy || !value.trim()}
        >
          {busy ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <Search className="h-5 w-5" />
          )}
          {busy ? 'Analizando…' : 'Analizar enlace'}
        </button>
      </div>

      {error && (
        <p className="mt-3 flex items-start gap-2 rounded-xl border border-rose-400/25 bg-rose-500/[0.08] px-4 py-3 text-sm text-rose-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </p>
      )}

      {source === 'youtube' ? (
        <p className="mt-3 text-xs text-zinc-500">
          Acepta youtube.com/watch?v=…, youtu.be/…, Shorts y YouTube Music. La ficha abre el
          reproductor oficial de YouTube; el audio lo sirve YouTube.
        </p>
      ) : (
        <p className="mt-3 text-xs text-zinc-500">
          Acepta enlaces de álbum, playlist o canción de open.spotify.com y también URIs{' '}
          <code className="rounded bg-white/5 px-1.5 py-0.5 text-[11px] text-zinc-400">
            spotify:album:…
          </code>
        </p>
      )}
    </form>
  );
}