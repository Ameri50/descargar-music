# MusicLink Downloader

Analiza enlaces de Spotify y muéstralos como una ficha completa: portada, artistas, año, número de canciones, duración y lista de temas con previews oficiales de 30 segundos, además de enlaces a tiendas autorizadas para comprar o descargar la música legalmente.

> **Aviso legal.** Esta app **no descarga ni convierte el audio protegido de Spotify**. Spotify no permite extraer su audio. Lo que hace es leer los metadatos públicos del catálogo con la API oficial y ofrecer previews oficiales de iTunes/Apple Music y enlaces de compra en tiendas legales.

## Demo local

```bash
npm install
cp .env.example .env   # añade tus credenciales de Spotify
npm run dev            # http://localhost:5173
```

Sin credenciales (o si Spotify las rechaza) la app usa el **reproductor público (embed) de Spotify**: incluye la lista de temas, artistas, duraciones y previews de 30 s, también para **playlists** (hasta 100 canciones por lista). Con la API oficial (cuenta con Premium) se cargan hasta **2000 canciones** por playlist. Si el embed no responde, el respaldo es **MusicBrainz** (álbumes enlazados a Spotify) y después **Deezer**: cuando hay una única coincidencia exacta se carga directamente y, si hay varias, aparece un selector para elegir el álbum. **iTunes** aporta previews y enlaces oficiales de compra para álbumes.

> En una playlist la sección de tiendas se sustituye por "Escuchar en streaming" (Spotify y Deezer): las playlists no se compran, y cada canción tiene su preview de 30 s. La ficha incluye además el **reproductor oficial de Spotify incrustado** (álbum, playlist o canción): con una cuenta de Spotify reproduce las canciones completas dentro de la página, sin que MusicLink extraiga audio. El reproductor oficial reproduce la playlist completa aunque la lista de arriba muestre solo 100 canciones.

> MusicLink **no descarga audio de Spotify** ni extrae canciones completas. Los **previews oficiales de 30 s** suenan dentro de la app, y las canciones completas se escuchan con el **reproductor oficial de Spotify incrustado** (o abriendo Spotify): el audio siempre lo sirve Spotify, nunca esta app. Para bajar la música, usa los enlaces de compra de las tiendas oficiales o sube tus propios archivos a tu reproductor (por ejemplo ONDA).

### Nota sobre Spotify Premium

Desde 2025 la Web API de Spotify responde **403** a las apps en modo desarrollo si la cuenta dueña de la app no tiene **Premium activo**:

> Active premium subscription required for the owner of the app.

Si eso ocurre, MusicLink no se rompe: lo detecta y sirve la ficha desde MusicBrainz (o Deezer como respaldo) + iTunes. En cuanto la cuenta tenga Premium, la app vuelve a usar Spotify automáticamente.

## Cómo obtener las credenciales de Spotify

1. Entra en <https://developer.spotify.com/dashboard> con tu cuenta.
2. **Create app**: nombre, descripción y redirect URI `http://localhost:5173` (no se usa, pero es obligatoria).
3. En la app creada abre **Settings → View client ID** y copia:
   - `Client ID` → `SPOTIFY_CLIENT_ID`
   - `Client Secret` → `SPOTIFY_CLIENT_SECRET`
4. Guárdalos en `.env` (nunca los commitees):

```env
SPOTIFY_CLIENT_ID=xxxxxxxxxxxxxxxx
SPOTIFY_CLIENT_SECRET=xxxxxxxxxxxxxxxx
```

El backend pide un token con el flujo **Client Credentials** y lo reutiliza hasta que caduca. Las credenciales **solo viven en el servidor**: el navegador nunca las recibe ni las puede leer.

## Scripts

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Vite en `:5173` con el endpoint `/api/resolve` montado como middleware. |
| `npm run typecheck` | TypeScript en modo estricto, sin emitir. |
| `npm run build` | `tsc --noEmit` + build de producción en `dist/`. |
| `npm start` | Servidor Node en `:4173` que sirve `dist/` y `/api/resolve`. |
| `npm run preview` | `build` + `start` en un solo paso. |

## Qué acepta

- `https://open.spotify.com/album/…`
- `https://open.spotify.com/playlist/…`
- `https://open.spotify.com/track/…`
- Enlaces con prefijo de idioma (`/intl-es/…`) y parámetros (`?si=…`).
- URIs `spotify:album:…`, `spotify:playlist:…`, `spotify:track:…`.

Se valida en dos capas: el cliente rechaza formatos inválidos antes de llamar a la API y el servidor vuelve a validar con el mismo criterio.

## Contrato del endpoint

`GET /api/resolve?url=<enlace-de-spotify>`

```jsonc
{
  "source": "spotify",          // "spotify" | "spotify_embed" | "musicbrainz" | "deezer" | "oembed"
  "warning": "spotify_premium", // "missing_credentials" | "spotify_premium" | "spotify_restricted"
  "item": {
    "kind": "album",            // album | playlist | track
    "id": "4Gqg391dMB9BA7pPW331Ag",
    "name": "Album name",
    "artists": ["Artist"],
    "owner": null,              // nombre del dueño en playlists
    "releaseDate": "2023-07-13",
    "releaseYear": 2023,
    "totalTracks": 12,
    "label": "Label",
    "coverUrl": "https://i.scdn.co/…",
    "spotifyUrl": "https://open.spotify.com/album/…",
    "tracks": [
      {
        "id": "…",
        "name": "Song",
        "artists": ["Artist"],
        "durationMs": 214000,
        "trackNumber": 1,
        "spotifyUrl": "https://open.spotify.com/track/…",
        "previewUrl": "https://audio-ssl.itunes.apple.com/…", // si iTunes la tiene
        "storeUrl": "https://music.apple.com/…"
      }
    ]
  },
  "stores": [
    { "name": "Apple Music", "url": "https://music.apple.com/…", "official": true }
  ],
  "candidates": [               // solo si hay varias coincidencias en Deezer
    { "id": "137217782", "title": "After Hours", "artist": "The Weeknd", "tracks": 14, "coverUrl": "…" }
  ]
}
```

Errores: `400 invalid_link`, `404 not_found`, `429 rate_limited`, `502 spotify_credentials`, `502 spotify_error`, `502 oembed`, `502 network`, `504 timeout`, `500 internal`. Todos devuelven `{ code, message }`.

Cuando Spotify no está disponible (Premium, credenciales o red), el endpoint responde igualmente `200` con `source: "spotify_embed"`, `"musicbrainz"`, `"deezer"` o `"oembed"` y un `warning` que la interfaz explica. Si hay varias coincidencias en Deezer, la respuesta incluye `candidates` para que el usuario elija; el frontend carga el elegido con `GET /api/resolve?mode=deezer&id=<deezer-id>&url=<enlace-spotify>`.

## Fuentes de descarga / compra

Para cada álbum, playlist o canción se generan enlaces a:

- **Apple Music / iTunes**: si la búsqueda en iTunes encuentra el disco, se enlaza a la ficha oficial y se añaden previews de 30 s.
- **Amazon Music**, **Qobuz**, **Bandcamp** y **Deezer**: búsqueda directa por artista y título.
- **Spotify**: ficha original (streaming legal).

La app muestra una insignia **Oficial** cuando el enlace viene de la API de iTunes y no de una búsqueda por texto.

## Despliegue en Vercel

El proyecto ya está preparado para Vercel:

- `api/resolve.js` es una función serverless que reutiliza el mismo handler que en desarrollo.
- El frontend se publica como sitio estático (Vite).
- Define las variables de entorno en **Project Settings → Environment Variables**:
  - `SPOTIFY_CLIENT_ID`
  - `SPOTIFY_CLIENT_SECRET`

Con la CLI:

```bash
npm i -g vercel
vercel            # primer deploy (preview)
vercel env add SPOTIFY_CLIENT_ID
vercel env add SPOTIFY_CLIENT_SECRET
vercel --prod
```

O desde el panel de Vercel: importa el repo de GitHub, framework **Vite**, build `npm run build`, output `dist`.

## Estructura

```
.
├── api/resolve.js         # Función serverless de Vercel (delega al handler)
├── server/
│   ├── handler.js         # Handler HTTP compartido (dev, Node y Vercel)
│   ├── index.mjs          # Servidor Node de producción: dist/ + API
│   └── spotify.js         # Spotify Web API, MusicBrainz, Deezer, iTunes, tiendas y caché
├── src/
│   ├── App.tsx            # Orquestación: búsqueda, historial, previews
│   ├── components/        # SearchForm, ResultView, HistoryPanel, PreviewBar
│   └── lib/               # api, format, history
├── vite.config.ts         # React + middleware /api/resolve en dev
├── vercel.json            # maxDuration de la función serverless
└── .env.example
```

## Privacidad

- El historial de enlaces se guarda en `localStorage` del navegador (máx. 10 entradas, se puede borrar).
- El servidor mantiene una caché en memoria de 10 minutos por álbum/playlist/canción para no agotar la cuota de Spotify.
- No se recopilan analíticas ni se envían datos a terceros (solo las llamadas a Spotify, MusicBrainz, Deezer e iTunes necesarias).
