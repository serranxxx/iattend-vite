import { useLayoutEffect, useRef } from 'react'

// Cada vez que la barra crece o se encoge (entrar o salir de Forma / Esquinas,
// Vector ↔ Imagen, el valor de Tamaño al abrirlo) su ancho viaja del anterior al
// nuevo; si cambió de modo, sus botones entran con un fundido. Si llega otro
// cambio a medio camino, sale del ancho en que iba. Sin animación con reducir
// movimiento.
// Ancho de la última barra que se fue: la que llega en seguida (otra barra,
// p. ej. la del elemento → Recortar) parte de él.
let ultima = null

export const useAnchoSuave = (modo) => {
    const ref = useRef(null)
    const antes = useRef({ ancho: null, modo, anim: null, el: null })
    useLayoutEffect(() => {
        const el = ref.current
        if (!el) return
        const st = antes.current
        // A medio camino (misma barra): parte del ancho que lleva.
        const enCurso = st.anim && st.el === el && st.anim.playState === 'running'
        const recien = st.ancho == null && ultima && performance.now() - ultima.t < 250 ? ultima.ancho : null
        const desde = enCurso ? el.getBoundingClientRect().width : (st.ancho ?? recien)
        if (st.anim) { st.anim.onfinish = null; st.anim.cancel() }
        el.style.overflow = ''
        const ancho = el.getBoundingClientRect().width
        const cambioModo = st.modo !== modo || (st.ancho == null && recien != null)
        antes.current = { ancho, modo, anim: null, el }
        const quieto = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
        if (quieto || desde == null || Math.abs(desde - ancho) < 1) return
        el.style.overflow = 'hidden'
        const a = el.animate([{ width: `${desde}px` }, { width: `${ancho}px` }], { duration: 320, easing: 'cubic-bezier(0.2, 0.7, 0.2, 1)' })
        a.onfinish = () => { el.style.overflow = '' }
        antes.current.anim = a
        if (cambioModo) {
            ;[...el.children].forEach((c, i) => c.animate([{ opacity: 0, transform: 'translateY(3px)' }, { opacity: 1, transform: 'none' }], { duration: 220, delay: 60 + i * 12, easing: 'ease-out', fill: 'backwards' }))
        }
    })
    // Al irse deja su ancho para la que llegue.
    useLayoutEffect(() => () => {
        const el = antes.current.el
        if (el) ultima = { ancho: el.getBoundingClientRect().width, t: performance.now() }
    }, [])
    return ref
}
