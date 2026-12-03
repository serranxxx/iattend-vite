/*
  "Información del evento" de una invitación en PDF (riel → Gestión,
  Pdf/InfoEventoPdf.jsx). El PDF es una imagen: aquí se escribe lo que dice
  para Lia, el pase de Apple Wallet y el calendario.

  Lo propio del PDF se guarda APARTE del diseño de I attend, para no heredar
  lo que traía la invitación (ni los datos de ejemplo de la plantilla):

    wallet.momentos     itinerario (también lo usan el pase y el calendario)
    wallet.zona         zona horaria
    pdfInfo.familia     { title, personas: [{ title, description }] }
    pdfInfo.regalos     [{ kind: store|bank, brand, url, bank, name, number }]
    pdfInfo.hospedaje   [{ name, url, description }]
    pdfInfo.avisos      [texto]
    pdfInfo.frase       texto

  Se comparten con el diseño: nombre y fecha (cover), saludo (greeting),
  código de vestimenta (dresscode.description) y el mensaje de la mesa de
  regalos (gifts.description). Lia los lee por la RPC get_event_details; el
  backend cambia lo demás por lo del PDF (iattend--backend helpers/detallesPdf.js).

  Lo compartido puede traer el texto de ejemplo de la plantilla
  (buildDefaultInvitationData del backend): `seccionesDeEjemplo` lo reconoce y
  `sinEjemplos` lo vacía.
*/

const EJEMPLO = {
    greeting: (inv) => /Con mucha ilusión y amor, les invitamos/.test(inv?.greeting?.description ?? ''),
    dresscode: (inv) => /Sigue el código de vestimenta formal con tu propio toque/.test(inv?.dresscode?.description ?? ''),
    gifts: (inv) => /Tu presencia es el mejor regalo, pero tus buenos deseos/.test(inv?.gifts?.description ?? ''),
}

/** Secciones compartidas que todavía tienen el texto de ejemplo de la plantilla. */
export const seccionesDeEjemplo = (inv) => Object.keys(EJEMPLO).filter((k) => EJEMPLO[k](inv))

/** La invitación sin esos textos de ejemplo. */
export const sinEjemplos = (inv) => {
    const de = seccionesDeEjemplo(inv)
    const nueva = { ...inv }
    if (de.includes('greeting')) nueva.greeting = { ...inv.greeting, title: '', description: '' }
    if (de.includes('dresscode')) nueva.dresscode = { ...inv.dresscode, description: '' }
    if (de.includes('gifts')) nueva.gifts = { ...inv.gifts, description: '' }
    return nueva
}

/** Lo propio del PDF (`data.pdfInfo`), siempre con su forma. */
export const infoPdf = (inv) => {
    const i = inv?.pdfInfo && typeof inv.pdfInfo === 'object' ? inv.pdfInfo : {}
    return {
        familia: { title: i.familia?.title ?? '', personas: Array.isArray(i.familia?.personas) ? i.familia.personas : [] },
        regalos: Array.isArray(i.regalos) ? i.regalos : [],
        hospedaje: Array.isArray(i.hospedaje) ? i.hospedaje : [],
        avisos: Array.isArray(i.avisos) ? i.avisos : [],
        frase: typeof i.frase === 'string' ? i.frase : '',
    }
}

export const nuevoId = (p = 'x') => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`

const vacio = (v) => !String(v ?? '').trim()

/**
 * Llena "Información del evento" con lo que Lia leyó del PDF (leerDatosPdf):
 * SOLO lo que está vacío (o con el texto de muestra de la plantilla); nunca
 * pisa lo que el organizador ya escribió. Las listas (momentos, familia,
 * regalos, hospedaje, avisos) solo se llenan si están vacías.
 * Devuelve { inv, llenados: [nombres de las secciones que se llenaron] }.
 */
export const aplicarDatosDelPdf = (prev, datos) => {
    if (!datos) return { inv: prev, llenados: [] }
    const ejemplo = seccionesDeEjemplo(prev)
    const info = infoPdf(prev)
    const inv = { ...prev }
    const llenados = []

    if (datos.titulo && vacio(prev.cover?.title?.text?.value)) {
        inv.cover = { ...inv.cover, title: { ...inv.cover?.title, text: { ...inv.cover?.title?.text, value: datos.titulo } } }
        llenados.push('nombre')
    }
    if (datos.fecha && vacio(prev.cover?.date?.value)) {
        inv.cover = { ...inv.cover, date: { ...inv.cover?.date, value: `${datos.fecha}T00:00:00` } }
        llenados.push('fecha')
    }
    if (datos.zona && !prev.wallet?.zona) {
        inv.wallet = { ...(inv.wallet ?? {}), zona: datos.zona }
        llenados.push('zona horaria')
    }
    const saludoLibre = ejemplo.includes('greeting') || (vacio(prev.greeting?.title) && vacio(prev.greeting?.description))
    if (saludoLibre && (datos.saludo?.titulo || datos.saludo?.texto)) {
        inv.greeting = { ...inv.greeting, title: datos.saludo.titulo || '', description: datos.saludo.texto || '', active: true }
        llenados.push('saludo')
    }
    if ((datos.momentos ?? []).length && !(prev.wallet?.momentos ?? []).length) {
        inv.wallet = {
            ...(inv.wallet ?? {}),
            momentos: datos.momentos.map((m) => ({ id: nuevoId('m'), nombre: m.nombre || '', hora: m.hora || '', lugar: m.lugar || '', direccion: m.direccion || '', url: '', principal: false })),
        }
        llenados.push('itinerario')
    }
    const nuevoInfo = { ...info }
    if ((datos.familia?.personas ?? []).length && !info.familia.personas.length) {
        nuevoInfo.familia = { title: info.familia.title || datos.familia.titulo || '', personas: datos.familia.personas.map((p) => ({ title: p.rol || '', description: p.nombres || '' })) }
        llenados.push('familia')
    }
    if (datos.vestimenta && (ejemplo.includes('dresscode') || vacio(prev.dresscode?.description))) {
        inv.dresscode = { ...inv.dresscode, description: datos.vestimenta, active: true }
        llenados.push('vestimenta')
    }
    if (datos.regalos?.mensaje && (ejemplo.includes('gifts') || vacio(prev.gifts?.description))) {
        inv.gifts = { ...inv.gifts, description: datos.regalos.mensaje, active: true }
    }
    if ((datos.regalos?.opciones ?? []).length && !info.regalos.length) {
        nuevoInfo.regalos = datos.regalos.opciones.map((o) => (o.tipo === 'banco'
            ? { kind: 'bank', bank: o.banco || '', name: o.titular || '', number: o.cuenta || '', brand: null, url: null }
            : { kind: 'store', brand: o.tienda || '', url: o.link || '', bank: null, name: null, number: null }))
        llenados.push('mesa de regalos')
    }
    if ((datos.hospedaje ?? []).length && !info.hospedaje.length) {
        nuevoInfo.hospedaje = datos.hospedaje.map((h) => ({ name: h.nombre || '', url: h.link || '', description: h.detalle || '', type: 'hotel' }))
        llenados.push('hospedaje')
    }
    if ((datos.avisos ?? []).length && !info.avisos.length) {
        nuevoInfo.avisos = datos.avisos
        llenados.push('avisos')
    }
    if (datos.frase && vacio(info.frase)) {
        nuevoInfo.frase = datos.frase
        llenados.push('frase')
    }
    if (JSON.stringify(nuevoInfo) !== JSON.stringify(info)) inv.pdfInfo = nuevoInfo
    return { inv, llenados }
}
