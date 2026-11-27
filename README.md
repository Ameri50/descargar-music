# MusicLink Downloader

Analiza enlaces de Spotify y muéstralos como una ficha completa: portada, artistas, año, número de canciones, duración total y el **reproductor oficial de Spotify incrustado** para escucharlo completo con una cuenta de Spotify.

> **Aviso legal.** Esta app **no descarga ni convierte el audio protegido de Spotify**. Spotify no permite extraer su audio. Lo que hace es leer los metadatos públicos del catálogo con la API oficial y mostrar el reproductor oficial de Spotify: el audio siempre lo sirve Spotify, nunca esta app.

## Demo local

```bash
npm install
cp .env.example .env   # añade tus credenciales de Spotify
npm run dev            # http://localhost:5173
```

Sin credenciales (o si Spotify las rechaza) la app usa el **reproductor público (embed) de Spotify**: obtiene artistas, duraciones y hasta 100 canciones por álbum o playlist. Con la API oficial (cuenta con Premium) se cargan hasta **2000 canciones** por playlist. Si el embed no responde, el respaldo es **MusicBrainz** (álbumes enlazados a Spotify) y después **Deezer**. **iTunes** aporta metadatos y previews adicionales.

> **Todas las fichas** (álbum, playlist o canción) se muestran igual: portada, etiquetas, título, artistas, botones de escucha y copia, y el **reproductor oficial de Spotify incrustado**. No hay lista de canciones propia ni sección de tiendas: el reproductor cubre el contenido completo (hasta 100 canciones desde el embed público; la playlist entera con la API oficial).

> MusicLink **no descarga audio de Spotify** ni extrae canciones completas. Todo el audio lo sirve Spotify a través de su **reproductor oficial incrustado** (con una cuenta de Spotify suenan las canciones completas; para invitados Spotify limita a fragmentos de 30 s). Si quieres la música en tu dispositivo, usa el botón de Spotify o sube tus propios archivos a tu reproductor (por ejemplo ONDA).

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

Cuando Spotify no está disponible (Premium, credenciales o red), el endpoint responde igualmente `200` con `source: "spotify_embed"`, `"musicbrainz"`, `"deezer"` o `"oembed"`. Si hay varias coincidencias en Deezer, la respuesta incluye `candidates` y el handler acepta `GET /api/resolve?mode=deezer&id=<deezer-id>&url=<enlace-spotify>`, pero la interfaz ya no muestra el selector: la ficha usa el reproductor oficial.

## Enlaces de tiendas

El endpoint sigue calculando `stores` y `track.storeUrl` (Apple Music/iTunes, Amazon Music, Qobuz, Bandcamp, Deezer y Spotify) por si quieres consumirlos desde otra interfaz; la ficha de MusicLink ya no muestra la sección de tiendas.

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
│   ├── App.tsx            # Orquestación: búsqueda, historial
│   ├── components/        # SearchForm, ResultView, HistoryPanel
│   └── lib/               # api, format, history
├── vite.config.ts         # React + middleware /api/resolve en dev
├── vercel.json            # maxDuration de la función serverless
└── .env.example
```

## Privacidad

- El historial de enlaces se guarda en `localStorage` del navegador (máx. 10 entradas, se puede borrar).
- El servidor mantiene una caché en memoria de 10 minutos por álbum/playlist/canción para no agotar la cuota de Spotify.
- No se recopilan analíticas ni se envían datos a terceros (solo las llamadas a Spotify, MusicBrainz, Deezer e iTunes necesarias).
