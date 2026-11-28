import type { Item, Kind } from '../types';

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.round((Number(ms) || 0) / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export function formatTotal(ms: number): string {
  const minutes = Math.round((Number(ms) || 0) / 60000);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`;
}

export const KIND_LABEL: Record<Kind, string> = {
  album: 'Álbum',
  playlist: 'Playlist',
  track: 'Canción',
  video: 'Video',
};

export function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'musiclink'
  );
}

export function downloadCsv(item: Item): void {
  const header = ['#', 'Título', 'Artistas', 'Duración (mm:ss)', 'Spotify', 'Preview oficial', 'Tienda'];
  const rows = item.tracks.map((track, index) => [
    String(index + 1),
    track.name,
    track.artists.join(', '),
    formatDuration(track.durationMs),
    track.spotifyUrl,
    track.previewUrl || '',
    track.storeUrl || '',
  ]);

  const escape = (value: string) => `"${String(value ?? '').replace(/"/g, '""')}"`;
  const csv = `\uFEFF${[header, ...rows].map((row) => row.map(escape).join(',')).join('\r\n')}`;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `musiclink-${slugify(item.name)}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
