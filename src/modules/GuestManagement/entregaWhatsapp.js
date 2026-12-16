// Envíos de WhatsApp: a qué números se puede enviar y, cuando uno no se
// entrega, por qué (en palabras del organizador). La usan la invitación, los
// side events / Pops, el Save the Date y los recordatorios.

// Cualquier país: "+", lada y número (E.164, de 8 a 15 dígitos). Sin "+" no se
// sabe de qué país es y WhatsApp no lo entregaría.
export const puedeRecibirWhatsapp = (phone) => (
    /^\+[1-9]\d{7,14}$/.test(String(phone ?? '').replace(/[\s().-]/g, ''))
)

// Códigos de Meta: https://developers.facebook.com/docs/whatsapp/cloud-api/support/error-codes
const MOTIVOS = {
    sin_whatsapp: [131026],               // sin WhatsApp, o no puede recibir el mensaje
    limite: [131049, 130472],             // WhatsApp la frenó (tope por persona / experimento)
    pais: [130497],                       // la cuenta no puede enviar a ese país
    baja: [131050],                       // la persona dejó de aceptar mensajes
    temporal: [131048, 131053, 130429, 131056, 131000, 131016],
}
const motivoDeCodigo = (code) => (
    Object.keys(MOTIVOS).find((k) => MOTIVOS[k].includes(Number(code))) ?? 'otro'
)

// Motivo de un envío fallido (fila de invitation_message_dispatches). El
// webhook guarda el error de Meta en raw_webhook.errors. null = no falló.
export const motivoNoEntrega = (dispatch) => (
    dispatch?.status === 'failed'
        ? motivoDeCodigo(dispatch.raw_webhook?.errors?.[0]?.code ?? dispatch.error_code)
        : null
)

export const textosDeEntrega = (motivo, t) => ({
    corto: t(`guests.delivery.${motivo}`),
    largo: t(`guests.delivery.${motivo}_help`),
})

// Los fallidos juntos por motivo, del más repetido al menos.
export const resumenNoEntregadas = (guests, dispatchMap, t) => {
    const cuenta = {}
    guests.forEach((g) => {
        const motivo = motivoNoEntrega(dispatchMap[g.id]) ?? 'otro'
        cuenta[motivo] = (cuenta[motivo] ?? 0) + 1
    })
    return Object.entries(cuenta)
        .sort((a, b) => b[1] - a[1])
        .map(([motivo, n]) => ({ motivo, n, ...textosDeEntrega(motivo, t) }))
}

// El envío no salió (Meta o el backend lo rechazaron al momento).
export const textoErrorEnvio = (error, t) => {
    const data = error?.response?.data
    if (data?.code === 'NO_CREDITS') return t('side_events.pop_no_credits')
    const motivo = motivoDeCodigo(data?.error?.error?.code)
    return motivo === 'otro' ? t('guests.delivery.send_error') : textosDeEntrega(motivo, t).largo
}

// Aviso en vivo: WhatsApp reporta el fallo segundos después de enviar, cuando
// la pantalla ya dijo "enviado". Uno por envío y solo de los recientes; null =
// nada que avisar. Lo usa DashboardRealtimeContext (en todo /dashboard/*).
const avisados = new Set()
const RECIENTE_MS = 10 * 60 * 1000
export const avisoNoEntregada = (row, t) => {
    const motivo = motivoNoEntrega(row)
    if (!motivo || avisados.has(row.id)) return null
    if (Date.now() - new Date(row.created_at).getTime() > RECIENTE_MS) return null
    avisados.add(row.id)
    return {
        type: 'error',
        title: t('guests.delivery.toast', { name: row.guest_name || t('guests.delivery.toast_guest') }),
        body: textosDeEntrega(motivo, t).largo,
    }
}
