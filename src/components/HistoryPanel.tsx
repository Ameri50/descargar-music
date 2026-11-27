import { Clock3, History, Trash2 } from 'lucide-react';
import type { HistoryEntry } from '../lib/history';
import { KIND_LABEL } from '../lib/format';

interface Props {
  entries: HistoryEntry[];
  onPick: (url: string) => void;
  onClear: () => void;
}

export default function HistoryPanel({ entries, onPick, onClear }: Props) {
  if (!entries.length) return null;

  return (
    <section className="animate-rise">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-300">
          <History className="h-4 w-4 text-emerald-300" />
          Consultas recientes
        </h2>
        <button
          type="button"
          onClick={onClear}
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs text-zinc-500 transition hover:bg-white/5 hover:text-zinc-300"
        >
          <Trash2 className="h-3.5 w-3.5" />
          Borrar historial
        </button>
      </div>
      <div className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-2">
        {entries.map((entry) => (
          <button
            key={entry.url}
            type="button"
            onClick={() => onPick(entry.url)}
            className="group flex w-64 shrink-0 snap-start items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-2.5 text-left transition hover:border-emerald-400/30 hover:bg-white/[0.06]"
            title={`Analizar de nuevo: ${entry.name}`}
          >
            <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-emerald-500/25 to-emerald-950/40">
              {entry.coverUrl ? (
                <img
                  src={entry.coverUrl}
                  alt=""
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
              ) : (
                <div className="grid h-full w-full place-items-center text-emerald-200/60">
                  <Clock3 className="h-5 w-5" />
                </div>
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-zinc-200 group-hover:text-white">
                {entry.name}
              </p>
              <p className="truncate text-xs text-zinc-500">
                {KIND_LABEL[entry.kind]}
                {entry.artists.length ? ` · ${entry.artists.join(', ')}` : ''}
              </p>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}
