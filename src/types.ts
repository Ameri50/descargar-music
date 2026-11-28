export type Kind = 'album' | 'playlist' | 'track' | 'video';

export interface Track {
  id: string;
  name: string;
  artists: string[];
  durationMs: number;
  trackNumber?: number;
  spotifyUrl: string;
  previewUrl?: string;
  storeUrl?: string;
}

export interface Item {
  kind: Kind;
  id: string;
  name: string;
  artists: string[];
  owner: string;
  releaseDate: string;
  releaseYear: string;
  totalTracks: number;
  label: string;
  coverUrl: string;
  spotifyUrl: string;
  tracks: Track[];
  albumName?: string;
}

export interface StoreLink {
  name: string;
  url: string;
  note?: string;
  official?: boolean;
}

export interface DeezerCandidate {
  id: string;
  title: string;
  artist: string;
  tracks: number;
  coverUrl: string;
}

export interface AnalyzeResponse {
  source: 'spotify' | 'spotify_embed' | 'musicbrainz' | 'deezer' | 'oembed' | 'youtube';
  warning?: 'missing_credentials' | 'spotify_premium' | 'spotify_restricted';
  item: Item;
  stores: StoreLink[];
  candidates?: DeezerCandidate[];
}
