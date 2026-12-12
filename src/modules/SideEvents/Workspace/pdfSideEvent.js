/*
  Side event / Pop en PDF (acordado con iattend-events, dic 2026). Todo va en
  `side_events.body`, sin columnas nuevas:

  body.formato = 'pdf'  → la pieza es el PDF. Sin valor = el diseño de siempre.
  body.pdf = la misma ficha que `invitations.data.pdf` (Invitation/Pdf/
             convertirPdf.js): { pages: [{ url, w, h, pagina, hd? }], paginas,
             source, fileName, uploadedAt, carpeta, version, links }.
  Carpeta en Storage: `user_images/<carpeta del side event>/pdf/<huella>/`
  (`flash-<id>` en un Pop; el id de la invitación en un side event de boda,
  la misma de Subidos), así cuenta para su espacio.

  La "Información del evento" (InfoSidePdf) usa los campos que el side event
  ya tiene: `name` (columna), `hour` / `dates` / `ends`, `place_name` y
  `address`. En la página no sale nada debajo del PDF: van al WhatsApp, el
  pase y el calendario. La primera página es la imagen del link si el
  organizador no eligió otra (`body.linkImage`), y `body.image` si estaba
  vacía. Volver al diseño solo quita `formato`: el PDF se queda guardado.
  Events lo pinta en /side-event/:codigo y /side-event-host.
*/

import { Modal } from 'antd'
import { supabase } from '../../../lib/supabase'
import { carpetaDePdf } from '../../Invitation/Pdf/pdfsSubidos'

export const esSidePdf = (body) => body?.formato === 'pdf'

export const primeraPagina = (body) => body?.pdf?.pages?.[0]?.url ?? null

// Pone una ficha como el PDF del side event.
export const conPdf = (body, ficha) => ({
    ...body,
    formato: 'pdf',
    pdf: { ...ficha },
    image: body?.image || ficha?.pages?.[0]?.url || null,
})

// La conversión en alta resolución de un PDF viejo: solo si sigue siendo el suyo.
export const conPdfMejorado = (body, anterior, nueva) => {
    const actual = carpetaDePdf(body?.pdf)
    if (actual !== carpetaDePdf(anterior) && actual !== carpetaDePdf(nueva)) return body
    return { ...body, pdf: { ...nueva } }
}

export const sinPdf = (body) => {
    const { formato: _formato, ...resto } = body ?? {}
    return resto
}

// Imagen del link (url_image) de un side event en PDF.
export const imagenDelLinkPdf = (body) => body?.linkImage || primeraPagina(body)

export const confirmarVolverAlDiseno = (onOk) => {
    Modal.confirm({
        title: '¿Volver al diseño de I attend?',
        content: 'Tus invitados verán el evento diseñado en I attend en lugar del PDF. El PDF se queda guardado por si regresas.',
        okText: 'Volver al diseño',
        cancelText: 'Cancelar',
        onOk,
    })
}

// ¿Otro evento usa este PDF? (la invitación o un side event que comparte la
// carpeta; en un Pop la carpeta es solo suya). `propioId`: el side event abierto.
export const pdfEnUsoFuera = async ({ carpeta, invitationId, propioId }) => {
    if (!invitationId) return false
    const [inv, sides] = await Promise.all([
        supabase.from('invitations').select('data').eq('id', invitationId).maybeSingle(),
        supabase.from('side_events').select('id, body').eq('invitation_id', invitationId),
    ])
    const usaInv = inv.data?.data?.formato === 'pdf' && carpetaDePdf(inv.data.data.pdf) === carpeta
    const usaSide = (sides.data ?? []).some((x) => String(x.id) !== String(propioId) && esSidePdf(x.body) && carpetaDePdf(x.body.pdf) === carpeta)
    return usaInv || usaSide
}
