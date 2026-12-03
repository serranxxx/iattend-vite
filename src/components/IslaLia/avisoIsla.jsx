import { createRoot } from 'react-dom/client'
import { IslaLia } from './IslaLia'
import { leerIsla, ponerIsla } from './islaStore'

/*
  Aviso de Lia estilo Dynamic Island, como el `message` de antd:

    const isla = mostrarIsla({ estado: 'cargando', texto: 'Lia está leyendo…' })
    isla.actualizar({ estado: 'listo', texto: 'Listo', duracion: 5000 })

  Mostrar otra reemplaza a la anterior. La isla (IslaLia.jsx) se monta en su
  propia raíz en <body> la primera vez.
*/
let raiz = null
const montar = () => {
    if (raiz || typeof document === 'undefined') return
    const nodo = document.createElement('div')
    nodo.setAttribute('data-isla-lia', '')
    document.body.appendChild(nodo)
    raiz = createRoot(nodo)
    raiz.render(<IslaLia />)
}

let reloj = null
let siguienteId = 0

const cerrar = (id) => {
    const actual = leerIsla()
    if (!actual || actual.id !== id) return
    ponerIsla({ ...actual, saliendo: true })
    // Lo que tarda en encogerse (.isla[data-saliendo]).
    setTimeout(() => { if (leerIsla()?.id === id) ponerIsla(null) }, 420)
}

const programarCierre = (id, duracion) => {
    clearTimeout(reloj)
    if (duracion) reloj = setTimeout(() => cerrar(id), duracion)
}

export const mostrarIsla = ({ estado = 'cargando', texto = '', duracion = 0 } = {}) => {
    montar()
    const id = ++siguienteId
    ponerIsla({ id, estado, texto, saliendo: false })
    programarCierre(id, duracion)
    return {
        actualizar: ({ estado: e, texto: t, duracion: d = 0 } = {}) => {
            const actual = leerIsla()
            if (!actual || actual.id !== id) return
            ponerIsla({ ...actual, ...(e ? { estado: e } : {}), ...(t != null ? { texto: t } : {}), saliendo: false })
            programarCierre(id, d)
        },
        cerrar: () => cerrar(id),
    }
}
