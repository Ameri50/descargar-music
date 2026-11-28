const SPOTIFY_API = 'https://api.spotify.com/v1';
const SPOTIFY_TOKEN_URL = 'https://accounts.spotify.com/api/token';
const ITUNES_API = 'https://itunes.apple.com';
const DEEZER_API = 'https://api.deezer.com';
const YOUTUBE_OEMBED = 'https://www.youtube.com/oembed';

const TOKEN_SAFETY_MS = 60_000;
const CACHE_TTL_MS = 10 * 60_000;
const MAX_PAGES = 20;
const MAX_TRACKS = 2000;

let tokenCache = null;
const responseCache = new Map();

export class ApiError extends Error {
  constructor(status, code, message, extra = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

const normalize = (value = '') =>
  String(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const pickImage = (images) =>
  (images || []).slice().sort((a, b) => (b.width || 0) - (a.width || 0))[0]?.url || '';

const artistNames = (artists) => (artists || []).map((a) => a?.name).filter(Boolean);

export function parseSpotifyLink(input = '') {
  const raw = String(input).trim();
  if (!raw) return null;
  const uri = raw.match(/^spotify:(album|playlist|track):([a-zA-Z0-9]{10,})$/);
  if (uri) return { kind: uri[1], id: uri[2] };
  const web = raw.match(
    /open\.spotify\.com\/(?:intl-[a-z-]+\/)?(album|playlist|track)\/([a-zA-Z0-9]{10,})/i
  );
  if (web) return { kind: web[1].toLowerCase(), id: web[2] };
  return null;
}

export function parseYoutubeLink(input = '') {
  const raw = String(input).trim();
  if (!raw) return null;
  const patterns = [
    /(?:youtube\.com|youtube-nocookie\.com)\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/|live\/)([A-Za-z0-9_-]{11})/,
    /youtu\.be\/([A-Za-z0-9_-]{11})/,
  ];
  for (const pattern of patterns) {
    const match = raw.match(pattern);
    if (match) return { id: match[1] };
  }
  return null;
}

async function loadYoutubeItem(id) {
  const watchUrl = `https://www.youtube.com/watch?v=${id}`;
  const response = await fetchJson(
    `${YOUTUBE_OEMBED}?url=${encodeURIComponent(watchUrl)}&format=json`
  );

  if (response.status === 401 || response.status === 404) {
    throw new ApiError(
      404,
      'not_found',
      'Ese video no existe o su dueño no permite reproducirlo fuera de YouTube.'
    );
  }
  if (!response.ok) {
    throw new ApiError(502, 'youtube_error', `YouTube respondió ${response.status}. Intenta de nuevo.`);
  }

  const data = await response.json();
  return {
    kind: 'video',
    id,
    name: data.title || 'Video de YouTube',
    artists: data.author_name ? [data.author_name] : [],
    owner: data.author_name || '',
    releaseDate: '',
    releaseYear: '',
    totalTracks: 0,
    label: '',
    coverUrl: data.thumbnail_url || '',
    spotifyUrl: watchUrl,
    tracks: [],
  };
}

async function fetchJson(url, options = {}, timeoutMs = 9000) {
  let response;
  try {
    response = await fetch(url, { ...options, signal: AbortSignal.timeout(timeoutMs) });
  } catch (err) {
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
      throw new ApiError(504, 'timeout', 'El servicio tardó demasiado en responder. Intenta de nuevo.');
    }
    throw new ApiError(502, 'network', 'No se pudo conectar con el servicio externo.');
  }
  return response;
}

async function getSpotifyToken() {
  const clientId = process.env.SPOTIFY_CLIENT_ID;
  const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;

  if (tokenCache && tokenCache.expiresAt - TOKEN_SAFETY_MS > Date.now()) {
    return tokenCache.value;
  }

  const basic = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const response = await fetchJson(SPOTIFY_TOKEN_URL, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basic}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });

  if (!response.ok) {
    const detail = (await response.text()).slice(0, 160);
    throw new ApiError(
      502,
      'spotify_credentials',
      `Spotify rechazó las credenciales del servidor (${response.status}). Revisa SPOTIFY_CLIENT_ID y SPOTIFY_CLIENT_SECRET.`,
      { detail }
    );
  }

  const data = await response.json();
  tokenCache = {
    value: data.access_token,
    expiresAt: Date.now() + (Number(data.expires_in) || 3600) * 1000,
  };
  return tokenCache.value;
}

async function spotifyGet(path, token) {
  const response = await fetchJson(`${SPOTIFY_API}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (response.status === 404) {
    throw new ApiError(404, 'not_found', 'No se encontró ese álbum, playlist o canción en Spotify.');
  }
  if (response.status === 429) {
    throw new ApiError(429, 'rate_limited', 'Spotify limitó las consultas. Espera unos segundos e intenta de nuevo.');
  }
  if (response.status === 403) {
    const detail = (await response.text()).slice(0, 300);
    if (/premium/i.test(detail)) {
      throw new ApiError(
        403,
        'spotify_premium',
        'Spotify exige una suscripción Premium activa en la cuenta dueña de la app.',
        { detail }
      );
    }
    throw new ApiError(403, 'spotify_forbidden', 'Spotify bloqueó la consulta (403).', { detail });
  }
  if (!response.ok) {
    throw new ApiError(502, 'spotify_error', `Spotify respondió con un error (${response.status}).`);
  }
  return response.json();
}

function mapAlbum(album, tracks) {
  return {
    kind: 'album',
    id: album.id,
    name: album.name,
    artists: artistNames(album.artists),
    owner: '',
    releaseDate: album.release_date || '',
    releaseYear: (album.release_date || '').slice(0, 4),
    totalTracks: album.total_tracks || tracks.length,
    label: album.label || '',
    coverUrl: pickImage(album.images),
    spotifyUrl: album.external_urls?.spotify || `https://open.spotify.com/album/${album.id}`,
    tracks,
  };
}

function mapTrackItem(track, index) {
  return {
    id: track.id || `track-${index + 1}`,
    name: track.name || 'Canción',
    artists: artistNames(track.artists),
    durationMs: Number(track.duration_ms) || 0,
    trackNumber: track.track_number || index + 1,
    spotifyUrl: track.external_urls?.spotify || '',
  };
}

async function loadAlbum(id, token) {
  const album = await spotifyGet(`/albums/${id}`, token);
  let items = album.tracks?.items || [];
  let next = album.tracks?.next;

  for (let page = 1; next && page < MAX_PAGES && items.length < MAX_TRACKS; page += 1) {
    const extra = await spotifyGet(next.replace(SPOTIFY_API, ''), token);
    items = items.concat(extra.items || []);
    next = extra.next;
  }

  return mapAlbum(
    album,
    items
      .filter((t) => t && t.type !== 'episode')
      .slice(0, MAX_TRACKS)
      .map(mapTrackItem)
  );
}

async function loadPlaylist(id, token) {
  const playlist = await spotifyGet(`/playlists/${id}`, token);
  let items = playlist.tracks?.items || [];
  let next = playlist.tracks?.next;

  for (let page = 1; next && page < MAX_PAGES; page += 1) {
    const extra = await spotifyGet(next.replace(SPOTIFY_API, ''), token);
    items = items.concat(extra.items || []);
    next = extra.next;
  }

  const tracks = [];
  for (const entry of items) {
    if (tracks.length >= MAX_TRACKS) break;
    const track = entry?.track;
    if (!track || track.type === 'episode' || !track.name) continue;
    tracks.push(mapTrackItem(track, tracks.length));
  }

  return {
    kind: 'playlist',
    id: playlist.id,
    name: playlist.name,
    artists: [],
    owner: playlist.owner?.display_name || '',
    releaseDate: '',
    releaseYear: '',
    totalTracks: tracks.length,
    label: '',
    coverUrl: pickImage(playlist.images),
    spotifyUrl: playlist.external_urls?.spotify || `https://open.spotify.com/playlist/${id}`,
    tracks,
  };
}

async function loadTrack(id, token) {
  const track = await spotifyGet(`/tracks/${id}`, token);
  const album = track.album || {};
  const item = {
    kind: 'track',
    id: track.id,
    name: track.name,
    artists: artistNames(track.artists),
    owner: '',
    releaseDate: album.release_date || '',
    releaseYear: (album.release_date || '').slice(0, 4),
    totalTracks: 1,
    label: album.label || '',
    coverUrl: pickImage(album.images),
    spotifyUrl: track.external_urls?.spotify || `https://open.spotify.com/track/${id}`,
    tracks: [mapTrackItem(track, 0)],
    albumName: album.name || '',
  };
  return item;
}

async function itunesMatches(item) {
  if (!item.artists.length) return null;
  const term = encodeURIComponent(`${item.artists[0]} ${item.kind === 'track' ? item.albumName : item.name}`);
  const search = await fetchJson(
    `${ITUNES_API}/search?term=${term}&entity=album&limit=10&country=US`
  );
  if (!search.ok) return null;

  const results = (await search.json()).results || [];
  const wanted = normalize(item.kind === 'track' ? item.albumName : item.name);
  if (!wanted) return null;

  const best =
    results.find((r) => normalize(r.collectionName) === wanted) ||
    results.find((r) => normalize(r.collectionName).includes(wanted)) ||
    results.find((r) => wanted.includes(normalize(r.collectionName)));
  if (!best) return null;

  const lookup = await fetchJson(
    `${ITUNES_API}/lookup?id=${best.collectionId}&entity=song&limit=100&country=US`
  );
  if (!lookup.ok) return { album: best, songs: [] };

  const songs = ((await lookup.json()).results || []).filter((r) => r.wrapperType === 'track');
  return { album: best, songs };
}

function attachPreviews(item, itunes) {
  if (!itunes?.songs?.length) return;
  const byName = new Map();
  for (const song of itunes.songs) {
    const key = normalize(song.trackName);
    if (key && !byName.has(key)) byName.set(key, song);
  }
  for (const track of item.tracks) {
    const key = normalize(track.name);
    const match =
      byName.get(key) ||
      itunes.songs.find((song) => {
        const name = normalize(song.trackName);
        return name && (name.includes(key) || key.includes(name));
      });
    if (match) {
      if (match.previewUrl) track.previewUrl = match.previewUrl;
      if (match.trackViewUrl) track.storeUrl = match.trackViewUrl;
    }
  }
}

function storeLinks(item, itunes, deezerUrl = '') {
  if (item.kind === 'playlist') {
    return [
      { name: 'Spotify', url: item.spotifyUrl, note: 'Escucha la playlist completa.' },
      {
        name: 'Deezer',
        url: `https://www.deezer.com/search/${encodeURIComponent(item.name)}`,
        note: 'Busca estas canciones en Deezer.',
      },
    ];
  }

  const artist = item.artists[0] || '';
  const label = `${artist} ${item.kind === 'track' ? item.albumName : item.name}`.trim();
  const query = encodeURIComponent(label);
  const links = [];

  if (itunes?.album?.collectionViewUrl) {
    links.push({
      name: 'Apple Music / iTunes',
      url: itunes.album.collectionViewUrl,
      note: 'Compra el álbum en la tienda oficial de Apple.',
      official: true,
    });
  } else {
    links.push({
      name: 'Apple Music',
      url: `https://music.apple.com/search?term=${query}`,
      note: 'Busca el álbum en Apple Music.',
    });
  }

  links.push({
    name: 'Amazon Music',
    url: `https://www.amazon.com/s?k=${encodeURIComponent(`${label} digital music`)}&i=digital-music`,
    note: 'Compra el MP3 o escúchalo con Prime Music.',
  });
  links.push({
    name: 'Qobuz',
    url: `https://www.qobuz.com/search?q=${query}`,
    note: 'Compra en alta calidad sin pérdida.',
  });
  links.push({
    name: 'Bandcamp',
    url: `https://bandcamp.com/search?q=${query}`,
    note: 'Compra directo al artista cuando esté disponible.',
  });
  links.push({
    name: 'Deezer',
    url: deezerUrl || `https://www.deezer.com/search/${encodeURIComponent(label)}`,
    note: deezerUrl ? 'Escucha el álbum completo en Deezer.' : 'Escucha el álbum completo.',
  });
  links.push({
    name: 'Spotify',
    url: item.spotifyUrl,
    note: 'Escucha el contenido original.',
  });

  return links;
}

const EMBED_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8',
};

// El reproductor público (embed) de Spotify incluye la lista completa y
// previews de 30 s sin credenciales. Es el respaldo más fiel para playlists,
// que no existen en MusicBrainz ni en Deezer.
async function spotifyEmbedItem(link) {
  if (link.kind === 'track') return null;
  try {
    const response = await fetchJson(
      `https://open.spotify.com/embed/${link.kind}/${link.id}`,
      { headers: EMBED_HEADERS },
      12000
    );
    if (!response.ok) return null;

    const html = await response.text();
    const nextData = html.match(
      /<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/
    );
    if (!nextData) return null;

    const entity = JSON.parse(nextData[1])?.props?.pageProps?.state?.data?.entity;
    if (!entity?.trackList?.length) return null;

    const tracks = entity.trackList
      .filter((entry) => entry?.title)
      .map((entry, index) => {
        const id = String(entry.uri || '').split(':').pop();
        return {
          id: id || `embed-${index + 1}`,
          name: entry.title,
          artists: String(entry.subtitle || '')
            .split(/,\s*/)
            .filter(Boolean),
          durationMs: Number(entry.duration) || 0,
          trackNumber: index + 1,
          spotifyUrl: id ? `https://open.spotify.com/track/${id}` : '',
          previewUrl: entry.audioPreview?.url || '',
        };
      });

    const released = entity.releaseDate?.isoString || '';
    return {
      kind: link.kind,
      id: entity.id || link.id,
      name: entity.name || entity.title || '',
      artists: link.kind === 'album' && entity.subtitle ? [entity.subtitle] : [],
      owner: link.kind === 'playlist' ? entity.subtitle || '' : '',
      releaseDate: released.slice(0, 10),
      releaseYear: released.slice(0, 4),
      totalTracks: tracks.length,
      label: '',
      coverUrl: pickImage(entity.coverArt?.sources),
      spotifyUrl: `https://open.spotify.com/${link.kind}/${link.id}`,
      tracks,
      albumName: '',
    };
  } catch {
    return null;
  }
}

const MB_API = 'https://musicbrainz.org/ws/2';
const MB_HEADERS = {
  'User-Agent': 'MusicLink/1.0 (https://github.com/Ameri50/descargar-music)',
  Accept: 'application/json',
};
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function musicBrainzJson(path) {
  const response = await fetchJson(`${MB_API}${path}`, { headers: MB_HEADERS }, 12000);
  if (!response.ok) return null;
  return response.json();
}

// MusicBrainz enlaza muchos álbumes de Spotify mediante relaciones de URL.
// Es el respaldo cuando la Web API de Spotify no está disponible (por
// ejemplo, si la cuenta dueña de la app no tiene Premium).
async function musicBrainzAlbum(link, coverUrl) {
  if (link.kind !== 'album') return null;
  const canonical = `https://open.spotify.com/album/${link.id}`;

  try {
    const resolved = await musicBrainzJson(
      `/url?resource=${encodeURIComponent(canonical)}&inc=release-rels&fmt=json`
    );
    const relation = (resolved?.relations || []).find(
      (row) => row['target-type'] === 'release' && row.release?.id
    );
    if (!relation) return null;

    // MusicBrainz permite 1 petición por segundo.
    await wait(1100);
    const release = await musicBrainzJson(
      `/release/${relation.release.id}?inc=recordings+artist-credits+labels&fmt=json`
    );
    if (!release) return null;

    const artists = (release['artist-credit'] || [])
      .map((credit) => credit.name || credit.artist?.name)
      .filter(Boolean);

    const tracks = [];
    for (const medium of release.media || []) {
      for (const entry of medium.tracks || []) {
        const trackArtists = (entry['artist-credit'] || [])
          .map((credit) => credit.name || credit.artist?.name)
          .filter(Boolean);
        tracks.push({
          id: entry.recording?.id || `${release.id}-${tracks.length + 1}`,
          name: entry.title || 'Canción',
          artists: trackArtists.length ? trackArtists : artists,
          durationMs: Number(entry.length) || Number(entry.recording?.length) || 0,
          trackNumber: tracks.length + 1,
          spotifyUrl: '',
        });
      }
    }
    if (!tracks.length) return null;

    return {
      kind: 'album',
      id: link.id,
      name: release.title || '',
      artists,
      owner: '',
      releaseDate: release.date || '',
      releaseYear: (release.date || '').slice(0, 4),
      totalTracks: tracks.length,
      label: release['label-info']?.[0]?.label?.name || '',
      coverUrl: coverUrl || `https://coverartarchive.org/release/${release.id}/front-500`,
      spotifyUrl: canonical,
      tracks,
      albumName: '',
    };
  } catch {
    return null;
  }
}

async function deezerCandidates(title) {
  if (!title) return [];
  try {
    const response = await fetchJson(
      `${DEEZER_API}/search/album?q=${encodeURIComponent(title)}&limit=25`,
      {},
      10000
    );
    if (!response.ok) return [];
    const rows = (await response.json()).data || [];
    const wanted = normalize(title);
    return rows
      .filter((row) => row?.id && normalize(row.title) === wanted)
      .map((row) => ({
        id: String(row.id),
        title: row.title,
        artist: row.artist?.name || '',
        tracks: Number(row.nb_tracks) || 0,
        coverUrl: row.cover_big || row.cover_medium || '',
      }))
      .sort((a, b) => b.tracks - a.tracks)
      .slice(0, 6);
  } catch {
    return [];
  }
}

async function deezerAlbumItem(deezerId, link) {
  try {
    const response = await fetchJson(`${DEEZER_API}/album/${deezerId}`, {}, 10000);
    if (!response.ok) return null;
    const album = await response.json();

    let rows = album.tracks?.data || [];
    const total = Number(album.nb_tracks) || rows.length;
    if (total > rows.length) {
      const more = await fetchJson(
        `${DEEZER_API}/album/${deezerId}/tracks?limit=100`,
        {},
        10000
      );
      if (more.ok) {
        const data = (await more.json()).data || [];
        if (data.length > rows.length) rows = data;
      }
    }

    const artists = album.artist?.name ? [album.artist.name] : [];
    const tracks = rows
      .filter((track) => track?.title)
      .map((track, index) => ({
        id: `dz-${track.id}`,
        name: track.title,
        artists: track.artist?.name ? [track.artist.name] : artists,
        durationMs: (Number(track.duration) || 0) * 1000,
        trackNumber: Number(track.track_position) || index + 1,
        spotifyUrl: '',
        previewUrl: track.preview || '',
      }));
    if (!tracks.length) return null;

    return {
      item: {
        kind: 'album',
        id: link?.id || String(deezerId),
        name: album.title || '',
        artists,
        owner: '',
        releaseDate: album.release_date || '',
        releaseYear: (album.release_date || '').slice(0, 4),
        totalTracks: total || tracks.length,
        label: album.label || '',
        coverUrl: album.cover_xl || album.cover_big || '',
        spotifyUrl: link ? `https://open.spotify.com/${link.kind}/${link.id}` : '',
        tracks,
        albumName: '',
      },
      deezerUrl: album.link || `https://www.deezer.com/album/${deezerId}`,
    };
  } catch {
    return null;
  }
}

export async function loadDeezerAlbum(deezerId, rawUrl = '') {
  const link = parseSpotifyLink(rawUrl);
  const picked = await deezerAlbumItem(deezerId, link);
  if (!picked) {
    throw new ApiError(404, 'not_found', 'No se encontró ese álbum en Deezer.');
  }

  let itunes = null;
  try {
    itunes = await itunesMatches(picked.item);
    attachPreviews(picked.item, itunes);
  } catch {
    itunes = null;
  }

  return {
    source: 'deezer',
    item: picked.item,
    stores: storeLinks(picked.item, itunes, picked.deezerUrl),
  };
}

async function publicFallback(link, warning) {
  const canonical = `https://open.spotify.com/${link.kind}/${link.id}`;
  const response = await fetchJson(
    `https://open.spotify.com/oembed?url=${encodeURIComponent(canonical)}`
  );
  if (!response.ok) {
    throw new ApiError(502, 'oembed', 'No se pudo leer el enlace de Spotify.');
  }
  const data = await response.json();

  let item = {
    kind: link.kind,
    id: link.id,
    name: data.title || 'Contenido de Spotify',
    artists: data.author_name ? [data.author_name] : [],
    owner: '',
    releaseDate: '',
    releaseYear: '',
    totalTracks: 0,
    label: '',
    coverUrl: data.thumbnail_url || '',
    spotifyUrl: canonical,
    tracks: [],
    albumName: '',
  };

  let source = 'oembed';
  let deezerUrl = '';
  let candidates = [];

  const embed = await spotifyEmbedItem(link);
  const brainz = embed ? null : await musicBrainzAlbum(link, item.coverUrl);

  if (embed) {
    item = {
      ...embed,
      name: embed.name || item.name,
      coverUrl: embed.coverUrl || item.coverUrl,
    };
    source = 'spotify_embed';
  } else if (brainz) {
    item = {
      ...brainz,
      name: item.name || brainz.name,
      coverUrl: item.coverUrl || brainz.coverUrl,
    };
    source = 'musicbrainz';
  } else if (link.kind === 'album') {
    candidates = await deezerCandidates(item.name);
    if (candidates.length === 1) {
      const picked = await deezerAlbumItem(candidates[0].id, link);
      if (picked) {
        item = {
          ...picked.item,
          name: item.name || picked.item.name,
          coverUrl: item.coverUrl || picked.item.coverUrl,
        };
        deezerUrl = picked.deezerUrl;
        source = 'deezer';
      }
    }
  }

  let itunes = null;
  try {
    itunes = await itunesMatches(item);
    attachPreviews(item, itunes);
  } catch {
    // Las previews y enlaces de compra son un extra: si iTunes falla, seguimos.
    itunes = null;
  }

  if (!item.releaseYear && itunes?.album?.releaseDate) {
    item.releaseYear = String(itunes.album.releaseDate).slice(0, 4);
  }

  const result = {
    source,
    warning,
    item,
    stores: storeLinks(item, itunes, deezerUrl),
  };
  if (!item.tracks.length && candidates.length > 1) {
    result.candidates = candidates;
  }
  return result;
}

export async function analyze(rawUrl) {
  const youtube = parseYoutubeLink(rawUrl);
  if (youtube) {
    const cacheKey = `youtube:${youtube.id}`;
    const cached = responseCache.get(cacheKey);
    if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.data;
    const data = { source: 'youtube', item: await loadYoutubeItem(youtube.id), stores: [] };
    responseCache.set(cacheKey, { at: Date.now(), data });
    return data;
  }

  const link = parseSpotifyLink(rawUrl);
  if (!link) {
    throw new ApiError(
      400,
      'invalid_link',
      'Pega un enlace de Spotify (open.spotify.com) o de YouTube (youtube.com/watch?v=…, youtu.be/…).'
    );
  }

  const cacheKey = `${link.kind}:${link.id}`;
  const cached = responseCache.get(cacheKey);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.data;

  let token = null;
  let problem = null;
  try {
    token = await getSpotifyToken();
  } catch (err) {
    if (!(err instanceof ApiError)) throw err;
    problem = 'restricted';
  }

  let item = null;
  if (token) {
    try {
      item =
        link.kind === 'album'
          ? await loadAlbum(link.id, token)
          : link.kind === 'playlist'
            ? await loadPlaylist(link.id, token)
            : await loadTrack(link.id, token);
    } catch (err) {
      if (!(err instanceof ApiError)) throw err;
      if (err.code === 'spotify_premium') problem = 'premium';
      else if (['spotify_forbidden', 'spotify_credentials', 'network', 'timeout'].includes(err.code)) {
        problem = 'restricted';
      } else {
        throw err;
      }
    }
  }

  if (item) {
    let itunes = null;
    try {
      itunes = await itunesMatches(item);
      attachPreviews(item, itunes);
    } catch {
      itunes = null;
    }
    const data = { source: 'spotify', item, stores: storeLinks(item, itunes) };
    responseCache.set(cacheKey, { at: Date.now(), data });
    return data;
  }

  const warning =
    problem === 'premium'
      ? 'spotify_premium'
      : problem === 'restricted'
        ? 'spotify_restricted'
        : 'missing_credentials';
  const data = await publicFallback(link, warning);
  responseCache.set(cacheKey, { at: Date.now(), data });
  return data;
}
