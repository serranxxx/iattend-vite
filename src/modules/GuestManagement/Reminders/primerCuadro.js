import { useEffect, useState } from 'react'
import { supabase } from '../../../lib/supabase'
import { esVideo } from '../../SideEvents/fotosPortada'

/*
  Primer cuadro de un video como imagen (JPG), para lo que no puede llevar
  video: el encabezado de imagen de los recordatorios de WhatsApp cuando la
  portada (o la imagen del link) es un video. Meta solo acepta una imagen.

  Se sube una sola vez a `user_images/<carpeta>/link/primer-cuadro-<huella>.jpg`
  (la huella sale de la URL del video, así un video = un archivo) y las
  siguientes veces se reusa. `carpeta` = el id de la invitación o
  `flash-<id>` en un Pop. Nunca se sobrescribe: user_images no tiene política
  de UPDATE.
*/

const ANCHO_MAX = 1080

const huella = async (texto) => {
    const bytes = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(texto))
    return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 16)
}

// El primer cuadro (unas centésimas adentro: en el 0 exacto algunos
// navegadores todavía no pintan nada).
const cargarPrimerCuadro = (url) => new Promise((resolve, reject) => {
    const video = document.createElement('video')
    video.crossOrigin = 'anonymous'
    video.muted = true
    video.playsInline = true
    video.preload = 'auto'
    video.onloadedmetadata = () => { video.currentTime = Math.min(0.05, (video.duration || 1) / 2) }
    video.onseeked = () => resolve(video)
    video.onerror = () => reject(new Error(`No cargó ${url}`))
    video.src = url
})

const aJpg = (video) => new Promise((resolve, reject) => {
    const escala = Math.min(1, ANCHO_MAX / (video.videoWidth || ANCHO_MAX))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round((video.videoWidth || ANCHO_MAX) * escala)
    canvas.height = Math.round((video.videoHeight || ANCHO_MAX) * escala)
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height)
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo exportar el cuadro'))), 'image/jpeg', 0.9)
})

const pendientes = new Map()

// WhatsApp solo acepta JPG / PNG en el encabezado: una WebP (las páginas de
// una invitación en PDF, fotos comprimidas) se pasa a JPG una vez y se sube
// a `<carpeta>/link/jpg-<huella>.jpg`.
export const esWebp = (url) => typeof url === 'string' && /\.webp(\?|#|$)/i.test(url)

const cargarImagen = (url) => new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error(`No cargó ${url}`))
    img.src = url
})

const imagenAJpg = (img) => new Promise((resolve, reject) => {
    const escala = Math.min(1, ANCHO_MAX / (img.naturalWidth || ANCHO_MAX))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round((img.naturalWidth || ANCHO_MAX) * escala)
    canvas.height = Math.round((img.naturalHeight || ANCHO_MAX) * escala)
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo exportar la imagen'))), 'image/jpeg', 0.9)
})

// Sube (una sola vez) el JPG que arma `armar` en `path`; devuelve su URL pública.
const subirUnaVez = async (path, armar) => {
    const { data: { publicUrl } } = supabase.storage.from('user_images').getPublicUrl(path)
    const ya = await fetch(publicUrl, { method: 'HEAD' }).then((r) => r.ok).catch(() => false)
    if (ya) return publicUrl
    const blob = await armar()
    const { error } = await supabase.storage.from('user_images').upload(path, blob, { contentType: 'image/jpeg', upsert: false })
    // Si otra pestaña lo subió primero, también sirve.
    if (error && !/exists|duplicate/i.test(error.message ?? '')) throw error
    return publicUrl
}

/** URL pública (https) de la WebP pasada a JPG. Lanza si no se pudo. */
export const jpgDe = (url, carpeta) => {
    const llave = `jpg|${carpeta}|${url}`
    if (!pendientes.has(llave)) {
        pendientes.set(llave, (async () => subirUnaVez(
            `${carpeta}/link/jpg-${await huella(url)}.jpg`,
            async () => imagenAJpg(await cargarImagen(url)),
        ))().catch((e) => { pendientes.delete(llave); throw e }))
    }
    return pendientes.get(llave)
}

/** URL pública (https) del primer cuadro del video. Lanza si no se pudo. */
export const primerCuadroDe = (videoUrl, carpeta) => {
    const llave = `${carpeta}|${videoUrl}`
    if (!pendientes.has(llave)) {
        pendientes.set(llave, (async () => subirUnaVez(
            `${carpeta}/link/primer-cuadro-${await huella(videoUrl)}.jpg`,
            async () => aJpg(await cargarPrimerCuadro(videoUrl)),
        ))().catch((e) => { pendientes.delete(llave); throw e }))
    }
    return pendientes.get(llave)
}

/**
 * Imagen para el encabezado de WhatsApp: la del link (`urlImage`) o, sin
 * ella, la primera de la portada (`prod`: URL o lista). Si es un video,
 * devuelve su primer cuadro ya subido; si es una WebP, su copia en JPG
 * (null mientras se prepara o si falló).
 */
export const useImagenEncabezado = (urlImage, prod, carpeta) => {
    const fuente = urlImage || (Array.isArray(prod) ? prod.find(Boolean) : prod) || null
    const conVideo = typeof fuente === 'string' && esVideo(fuente)
    const conWebp = !conVideo && esWebp(fuente)
    const convertir = conVideo || conWebp
    const [cuadro, setCuadro] = useState(null)
    useEffect(() => {
        setCuadro(null)
        if (!convertir || !carpeta) return undefined
        let alive = true
        ;(conVideo ? primerCuadroDe(fuente, carpeta) : jpgDe(fuente, carpeta))
            .then((url) => { if (alive) setCuadro(url) })
            .catch((e) => console.error('No se pudo preparar la imagen del encabezado:', e))
        return () => { alive = false }
    }, [fuente, conVideo, convertir, carpeta])
    return convertir ? cuadro : fuente
}
