import { createContext } from 'react'

// Modo Acercar (EditorShell → EditCanvas → ReactHost → la pieza):
// { cerca: { z, min, max, aire: { t, r, b, l }, n, desde, hasta } | null, onZoom(z),
//   onFuera(), onFase('entra' | 'sale') }.
// `aire` = lo que tapan la barra, Capas y la pastilla (px); `n` sube en cada
// "Centrar"; `desde` / `hasta` = la pieza de siempre, para entrar y salir volando. null fuera de Acercar.
export const CercaContext = createContext(null)
