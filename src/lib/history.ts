import type { AnalyzeResponse, Kind } from '../types';

export interface HistoryEntry {
  url: string;
  kind: Kind;
  name: string;
  artists: string[];
  coverUrl: string;
  at: number;
  source: AnalyzeResponse['source'];
}

const KEY = 'musiclink-history-v1';
const MAX = 10;

export function loadHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((entry) => entry && typeof entry.url === 'string' && typeof entry.name === 'string')
      .slice(0, MAX);
  } catch {
    return [];
  }
}

export function saveHistory(entries: HistoryEntry[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(entries.slice(0, MAX)));
  } catch {
    /* almacenamiento lleno o deshabilitado */
  }
}

export function pushHistory(entries: HistoryEntry[], entry: HistoryEntry): HistoryEntry[] {
  const next = [entry, ...entries.filter((item) => item.url !== entry.url)].slice(0, MAX);
  saveHistory(next);
  return next;
}

export function clearHistory(): HistoryEntry[] {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* noop */
  }
  return [];
}
