# MusicLink Downloader

Analiza enlaces de **Spotify** y de **YouTube** y muéstralos como una ficha completa: portada, artistas, año, número de canciones o duración total, y el **reproductor oficial incrustado** (Spotify o YouTube) para escucharlo dentro de la página.

> **Aviso legal.** Esta app **no descarga, extrae ni convierte audio protegido**. Lo que hace es leer metadatos públicos (API de Spotify, oEmbed de YouTube) y mostrar el reproductor oficial: el audio siempre lo sirve Spotify o YouTube, nunca esta app.

## Demo local

```bash
npm install
cp .env.example .env   # añade tus credenciales de Spotify
npm run dev            # http://localhost:5173
```

Sin credenciales (o si Spotify las rechaza) la app usa el **reproductor público (embed) de Spotify**: obtiene artistas, duraciones y hasta 100 canciones por álbum o playlist. Con la API oficial (cuenta con Premium) se cargan hasta **2000 canciones** por playlist. Si el embed no responde, el respaldo es **MusicBrainz** (álbumes enlazados a Spotify) y después **Deezer**. **iTunes** aporta metadatos y previews adicionales.

> **Todas las fichas** (álbum, playlist o canción) se muestran igual: portada, etiquetas, título, artistas, botones de escucha y copia, y el **reproductor oficial de Spotify incrustado**. No hay lista de canciones propia ni sección de tiendas: el reproductor cubre el contenido completo (hasta 100 canciones desde el embed público; la playlist entera con la API oficial).

> **Botones de la ficha:** **Reproducir todo** abre el álbum o la playlist en Spotify para escucharlo entero desde el principio (en una canción suelta se llama **Reproducir**). **Aleatorio** abre una canción al azar del álbum o playlist en Spotify. Ambos solo abren la app o la web oficial de Spotify; MusicLink no reproduce audio por su cuenta.

> MusicLink **no descarga audio**. Todo el audio lo sirve Spotify o YouTube a través de su **reproductor oficial incrustado** (en Spotify, con una cuenta suenan las canciones completas; para invitados limita a fragmentos de 30 s). Si quieres la música en tu dispositivo, usa el botón de Spotify o sube tus propios archivos a tu reproductor (por ejemplo ONDA).

> **YouTube:** se detectan `youtube.com/watch?v=…`, `youtu.be/…`, Shorts, `youtube.com/live/…` y YouTube Music. Los metadatos vienen del **oEmbed oficial** (`youtube.com/oembed`: título, canal y miniatura) y la ficha incrusta `youtube.com/embed/<id>` en 16:9. El audio lo sirve YouTube; MusicLink no lo descarga ni lo separa del video.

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

**Spotify**

- `https://open.spotify.com/album/…`
- `https://open.spotify.com/playlist/…`
- `https://open.spotify.com/track/…`
- Enlaces con prefijo de idioma (`/intl-es/…`) y parámetros (`?si=…`).
- URIs `spotify:album:…`, `spotify:playlist:…`, `spotify:track:…`.

**YouTube**

- `https://www.youtube.com/watch?v=<id>`
- `https://youtu.be/<id>`
- `https://www.youtube.com/shorts/<id>` y `/live/<id>`
- `https://music.youtube.com/watch?v=<id>`

Se valida en dos capas: el cliente rechaza formatos inválidos antes de llamar a la API y el servidor vuelve a validar con el mismo criterio.

## Contrato del endpoint

`GET /api/resolve?url=<enlace-de-spotify-o-youtube>`

```jsonc
{
  "source": "spotify",          // "spotify" | "spotify_embed" | "musicbrainz" | "deezer" | "oembed" | "youtube"
  "warning": "spotify_premium", // "missing_credentials" | "spotify_premium" | "spotify_restricted"
  "item": {
    "kind": "album",            // album | playlist | track | video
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

En YouTube la respuesta usa `"source": "youtube"`, `"kind": "video"`, `item.artists` con el canal, `coverUrl` con la miniatura (`i.ytimg.com`) y `spotifyUrl` con la URL `watch?v=<id>` (es la URL canónica del contenido, sirve para "Abrir en YouTube" y copiar). `tracks` y `stores` van vacíos; el reproductor usa `youtube.com/embed/<id>`.

Errores: `400 invalid_link`, `404 not_found`, `429 rate_limited`, `502 spotify_credentials`, `502 spotify_error`, `502 youtube_error`, `502 oembed`, `502 network`, `504 timeout`, `500 internal`. Todos devuelven `{ code, message }`.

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
│   └── spotify.js         # Spotify Web API, YouTube oEmbed, MusicBrainz, Deezer, iTunes y caché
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
- El servidor mantiene una caché en memoria de 10 minutos por álbum/playlist/canción/video para no repetir consultas.
- No se recopilan analíticas ni se envían datos a terceros (solo las llamadas a Spotify, YouTube oEmbed, MusicBrainz, Deezer e iTunes necesarias).
