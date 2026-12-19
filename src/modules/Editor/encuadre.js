/*
  Encuadre de las fotos de la invitación (separadores, Cita, fondo de un
  módulo, dresscode, galería, momentos, destinos y portada): zoom y posición
  de la foto dentro de su recuadro, que no cambia de proporción. Se guarda
  junto a la imagen como `frames = { [url]: { z, x, y } }`: cambiar la foto la
  deja sin encuadre. Gemela de iattend-events `helpers/encuadre.tsx`, que lo
  pinta y pone los gestos (app/host/EncuadreActivo).

  Rutas de `frames` (las mismas que usa la pieza en `data-encuadre`):
    cover.image.frames · quote.image.frames · <módulo>.dynamic_background.frames
    <módulo>.dynamic_separator.image.frames · dresscode.frames · gallery.frames
    itinerary.object.N.frames · destinations.cards.N.frames
  (<módulo> es la llave en los datos: Familia = people.)
*/
export const ENCUADRE_ZOOM_MAX = 5

const acotar = (v, a, b, d) => (Number.isFinite(Number(v)) ? Math.min(b, Math.max(a, Number(v))) : d)

export const leerRuta = (obj, path) => path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj)

export const encuadreDe = (frames, src) => {
    if (!src || !frames || typeof frames !== 'object') return null
    const a = frames[src]
    if (!a) return null
    const z = acotar(a.z, 1, ENCUADRE_ZOOM_MAX, 1)
    const x = acotar(a.x, 0, 100, 50)
    const y = acotar(a.y, 0, 100, 50)
    return z === 1 && x === 50 && y === 50 ? null : { z, x, y }
}

// Copia solo el camino hasta `frames` y le aplica `fn(entrada actual)` a `src`
// (null = quitar la entrada).
const conEntrada = (inv, path, src, fn) => {
    const keys = path.split('.')
    const next = { ...inv }
    let cursor = next
    keys.slice(0, -1).forEach((k) => {
        const child = cursor[k]
        cursor[k] = Array.isArray(child) ? [...child] : { ...(child ?? {}) }
        cursor = cursor[k]
    })
    const last = keys[keys.length - 1]
    const frames = { ...(cursor[last] ?? {}) }
    const entrada = fn(frames[src] ?? null)
    if (entrada && Object.keys(entrada).length) frames[src] = entrada
    else delete frames[src]
    cursor[last] = frames
    return next
}

// Sin la mezcla (m): solo { z, x, y }.
const sinMezcla = (a) => {
    if (!a) return {}
    const { m: _m, ...resto } = a
    return resto
}

/** La invitación con el encuadre de `src` en `path` (null = quitarlo). Conserva la mezcla. */
export const conEncuadre = (inv, path, src, e) => conEntrada(inv, path, src, (a) => ({
    ...(e ? { z: e.z, x: Math.round(e.x * 10) / 10, y: Math.round(e.y * 10) / 10 } : {}),
    ...(a?.m != null ? { m: a.m } : {}),
}))

/*
  "Combinar con el fondo" de una foto: multiplicar (mix-blend-mode) con su
  opacidad `m` (0.1–1) en la misma entrada de `frames`. null = foto normal.
*/
export const mezclaDe = (frames, src) => {
    const m = src && frames?.[src]?.m
    return m == null ? null : acotar(m, 0.1, 1, 1)
}
export const conMezcla = (inv, path, src, m) => conEntrada(inv, path, src, (a) => ({
    ...sinMezcla(a),
    ...(m != null ? { m: Math.round(m * 100) / 100 } : {}),
}))
