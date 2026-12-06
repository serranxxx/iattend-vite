import axios from 'axios'

// Búsqueda de canciones de Spotify. El secreto de la app de Spotify vive solo
// en el backend: el navegador pide la búsqueda a `GET /api/spotify/search`,
// que obtiene el token (client credentials) y responde con los tracks tal como
// los da Spotify (`tracks.items`). Lo usan BuildGenerals, SongBar, el Save the
// Date y la canción de un Pop (también en /crear-pop, sin sesión).
export async function searchSpotifyTracks(query) {
    const q = (query ?? '').trim()
    if (!q) return []
    const { data } = await axios.get(`${import.meta.env.VITE_API_URL}/api/spotify/search`, {
        params: { q, limit: 5 },
    })
    return data?.items ?? data?.tracks?.items ?? []
}
