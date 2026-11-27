import { Pause, Play, X } from 'lucide-react';
import type { Item, Track } from '../types';

interface Props {
  track: Track;
  item: Item;
  playing: boolean;
  onToggle: () => void;
  onClose: () => void;
}

export default function PreviewBar({ track, item, playing, onToggle, onClose }: Props) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(12px,env(safe-area-inset-bottom))]">
      <div className="glass mx-auto flex max-w-3xl items-center gap-3 rounded-2xl p-2.5 pr-2 shadow-2xl shadow-black/60">
        <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-emerald-900/40">
          {item.coverUrl ? (
            <img src={item.coverUrl} alt="" className="h-full w-full object-cover" />
          ) : null}
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-zinc-100">{track.name}</p>
          <p className="truncate text-xs text-zinc-500">
            {track.artists.join(', ')} · Preview oficial de 30 s
          </p>
        </div>
        <button
          type="button"
          onClick={onToggle}
          className="grid h-10 w-10 place-items-center rounded-full bg-gradient-to-r from-emerald-400 to-lime-300 text-emerald-950 transition hover:brightness-110"
          aria-label={playing ? 'Pausar preview' : 'Reproducir preview'}
        >
          {playing ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="icon-btn"
          aria-label="Cerrar preview"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
