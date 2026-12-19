import { useEffect, useRef, useState } from 'react'
import { Tooltip } from 'antd'
import { ChevronDown, ChevronUp } from 'lucide-react'
import { Deslizador } from '../../../Editor/Deslizador'
import styles from './ElementBar.module.css'

/*
  Piezas de las barras "elegir en la barra, afinar en un mini desplegable"
  (SeparatorBar, ElementBar): botón de ícono con su nombre al pasar el cursor,
  punto morado de "ya cambiado", mini desplegable con un solo slider, atajos
  de esquina dibujados, centro que se desplaza de lado y la transición del
  ancho de la barra.
*/

// Botón de ícono con su nombre al pasar el cursor.
// `variante`: otra clase base (swatchBtn, miniatura); `className` se suma (antd
// le pone la suya al abrir un Popover, sin quitarle el estilo).
export const Btn = ({ tip, variante, className, children, ...props }) => (
    <Tooltip title={tip} placement="bottom" mouseEnterDelay={0.25} arrow={false}>
        <button type="button" className={[variante ?? styles.iconBtn, className].filter(Boolean).join(' ')} aria-label={tip} {...props}>{children}</button>
    </Tooltip>
)

// Punto morado: ese ajuste ya se cambió.
export const Punto = () => <span className={styles.punto} aria-hidden />

// Slider de un desplegable mínimo: un paso de deshacer por arrastre.
export const MiniSlider = ({ value, min, max, step = 1, onChange }) => {
    const [local, setLocal] = useState(value)
    const arrastrando = useRef(false)
    useEffect(() => { if (!arrastrando.current) setLocal(value) }, [value])
    return (
        <Deslizador
            className={styles.miniSlider}
            min={min}
            max={max}
            step={step}
            value={local}
            onChange={(v) => { setLocal(v); onChange(v, { snapshot: !arrastrando.current }); arrastrando.current = true }}
            onChangeComplete={() => { arrastrando.current = false }}
        />
    )
}

// Atajos de esquina dibujados: rectas, suaves, redondas.
export const Esquina = ({ r }) => {
    const d = r === 'rectas' ? 'M4 18V4h14' : r === 'suaves' ? 'M4 18V10a6 6 0 0 1 6-6h8' : 'M4 18a14 14 0 0 1 14-14'
    return <svg width="18" height="18" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d={d} /></svg>
}

// Centro de la barra que se desplaza de lado si no cabe, con desvanecido en
// la orilla que tiene más.
export const Desliza = ({ children }) => {
    const ref = useRef(null)
    const [orillas, setOrillas] = useState({ izq: false, der: false })
    useEffect(() => {
        const el = ref.current
        if (!el) return
        const medir = () => setOrillas({ izq: el.scrollLeft > 2, der: el.scrollLeft + el.clientWidth < el.scrollWidth - 2 })
        medir()
        el.addEventListener('scroll', medir, { passive: true })
        const ro = new ResizeObserver(medir)
        ro.observe(el)
        return () => { el.removeEventListener('scroll', medir); ro.disconnect() }
    }, [])
    return <div ref={ref} className={styles.desliza} data-izq={orillas.izq || undefined} data-der={orillas.der || undefined}>{children}</div>
}


// Etiqueta · slider · valor de un mini desplegable.
export const Mini = ({ etiqueta, valor, ...props }) => (
    <>
        <span className={styles.miniLabel}>{etiqueta}</span>
        <MiniSlider {...props} />
        <span className={styles.miniValor}>{valor}</span>
    </>
)

// Flecha de un botón que abre mini desplegable.
export const Flecha = ({ abierto }) => (abierto ? <ChevronUp size={13} /> : <ChevronDown size={13} />)

// Ícono del ajuste a la izquierda de la barra transformada (solo dice dónde estás; para volver, Listo).
export const AquiEstas = ({ children }) => <span className={styles.volver} aria-hidden>{children}</span>
