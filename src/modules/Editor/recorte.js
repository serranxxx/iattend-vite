/*
  Recorte de una foto suelta (sticker) de la invitación: `crop` = { ar, z, x, y }.
  El marco mide el ancho del elemento (w) y alto w × ar; la foto lo llena
  ("cover") con `z` de zoom (1 a ZOOM_MAX) y x / y de encuadre en % (0 = pegada
  a la izquierda o arriba). Sin `crop`, la foto completa. La foto original no se
  toca. Gemela en iattend-events: src/helpers/recorte.ts (ahí van los gestos).
*/

export const ZOOM_MAX = 5

// `ar` = alto / ancho; null = el de la foto original.
export const PROPORCIONES = [
    { id: 'original', ar: null },
    { id: '1:1', ar: 1 },
    { id: '4:5', ar: 5 / 4 },
    { id: '3:4', ar: 4 / 3 },
    { id: '9:16', ar: 16 / 9 },
    { id: '4:3', ar: 3 / 4 },
    { id: '16:9', ar: 9 / 16 },
]

const acotar = (v, a, b) => Math.min(b, Math.max(a, v))

// `nar`: alto / ancho de la foto original.
export const recorteDe = (item, nar) => item.crop ?? { ar: nar, z: 1, x: 50, y: 50 }

const iguales = (a, b) => Math.abs(a / b - 1) < 0.01
export const proporcionDe = (crop, nar) =>
    (iguales(crop.ar, nar) ? 'original' : PROPORCIONES.find((p) => p.ar && iguales(p.ar, crop.ar))?.id ?? null)

// Sin zoom y con su proporción es la foto completa: no se guarda recorte.
const guardar = (crop, nar) => (crop.z <= 1 && iguales(crop.ar, nar) ? null : crop)

// Otra proporción: el marco conserva su área, para que no crezca de golpe.
export const parcheProporcion = (item, nar, ar) => {
    const antes = recorteDe(item, nar)
    const nuevo = ar ?? nar
    return { w: acotar(item.w * Math.sqrt(antes.ar / nuevo), 3, 160), crop: guardar({ ...antes, ar: nuevo }, nar) }
}

export const parcheSinRecorte = (item, nar) => ({ w: parcheProporcion(item, nar, null).w, crop: null })

// Cambia el zoom dejando al centro lo que estaba al centro.
export const parcheZoom = (item, nar, zoom) => {
    const c = recorteDe(item, nar)
    const z = acotar(zoom, 1, ZOOM_MAX)
    const ancho = Math.max(1, c.ar / nar)
    const eje = (v, total, marco) => {
        const a = total * c.z
        const b = total * z
        const p = (marco / 2 + (v / 100) * (a - marco)) / a
        return b - marco > 0.001 ? acotar(((p * b - marco / 2) / (b - marco)) * 100, 0, 100) : v
    }
    return { crop: guardar({ ar: c.ar, z, x: eje(c.x, ancho, 1), y: eje(c.y, ancho * nar, c.ar) }, nar) }
}
