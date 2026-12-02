/*
  Momentos del pase de una invitación en PDF (`data.formato === 'pdf'`).
  Una invitación en PDF no usa el itinerario del diseño de I attend
  (`itinerary.object`), así que el panel "Pase digital" tiene su propia
  lista sencilla en `invitation.wallet.momentos`:

    [{ id, nombre, hora, direccion, url, principal }]

  · `hora`: hora de pared tal cual, en el formato del itinerario ("4:00 pm"),
    sin zona horaria.
  · `url` (opcional): link de Google Maps; el backend saca de ahí las
    coordenadas para la pantalla de bloqueo.
  · `principal`: uno solo; es el "lugar del evento" del pase. Sin marca, el
    último con dirección (misma regla que lugarPrincipal.js).

  Misma lectura en iattend--backend/services/wallet/datosPase.js
  (`momentosPdf`) y en iattend-events Ticket.tsx (la hora del primero).
*/

export const momentosDePase = (invitation) => {
    const lista = invitation?.wallet?.momentos
    return Array.isArray(lista) ? lista : []
}

export const conDireccionPase = (m) => Boolean(String(m?.direccion ?? '').trim())

// Índice del principal, o -1 sin direcciones.
export const indicePrincipalPase = (momentos = []) => {
    const marcado = momentos.findIndex((m) => m?.principal === true && conDireccionPase(m))
    if (marcado >= 0) return marcado
    for (let i = momentos.length - 1; i >= 0; i--) if (conDireccionPase(momentos[i])) return i
    return -1
}

export const marcarPrincipalPase = (momentos = [], indice) =>
    momentos.map((m, i) => ({ ...m, principal: i === indice }))

export const nuevoMomentoPase = () => ({
    id: `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    nombre: '',
    hora: '',
    direccion: '',
    url: '',
    principal: false,
})
