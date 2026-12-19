// Orden de un elemento suelto de la invitación dentro de su sección
// (decorations.<sección>). Dos planos: detrás del contenido (z "back") y
// delante; en cada plano manda el orden de la lista (el último va encima).
const atras = (it) => it.z === 'back'
const porPlano = (lista) => [...lista.filter(atras), ...lista.filter((it) => !atras(it))]

/** `a`: 'front' | 'up' | 'down' | 'back'. Sin nada que mover regresa la misma lista. */
export const moverCapa = (lista, id, a) => {
    const orden = porPlano(lista)
    const i = orden.findIndex((it) => it.id === id)
    if (i < 0) return lista
    const it = orden[i]
    const resto = orden.filter((x) => x.id !== id)
    if (a === 'front') return i === orden.length - 1 && !atras(it) ? lista : [...resto, { ...it, z: 'front' }]
    if (a === 'back') return i === 0 && atras(it) ? lista : [{ ...it, z: 'back' }, ...resto]
    const j = a === 'up' ? i + 1 : i - 1
    // En la orilla de su plano, un paso más lo pasa al otro lado del contenido.
    if (!orden[j] || atras(orden[j]) !== atras(it)) {
        if (atras(it) !== (a === 'up')) return lista
        return orden.map((x) => (x.id === id ? { ...x, z: a === 'up' ? 'front' : 'back' } : x))
    }
    ;[orden[i], orden[j]] = [orden[j], orden[i]]
    return orden
}
