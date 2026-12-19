import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Tooltip } from 'antd'
import { CercaContext } from './cercaContext'
import { ChevronLeft, CircleCheck, CircleDashed, CircleHelp, Laptop, Layers, Maximize, Maximize2, Minimize2, Minus, PanelLeft, PanelRightClose, PenLine, Plus, Redo2, RotateCcwSquare, Smartphone, Tablet, Undo2, ZoomIn } from 'lucide-react'
import { DevicePreview } from '../Invitation/Build/PageSections/DevicePreview'
import { DEVICE_SIZES } from '../Invitation/Build/PageSections/deviceSizes'
import { MediaSiderContext } from '../../components/ImagesStorage/MediaSiderContext'
import { refPanelArrastrable } from '../Invitation/Build/PageSections/layerItems'
import { LienzoInmersivo } from './LienzoInmersivo'
import { INMERSIVO_EASE, INMERSIVO_MS, reducirMovimiento } from './inmersivo'
import ws from '../Invitation/Build/PageSections/EditorWorkspace.module.css'
import eb from '../Invitation/Build/PageSections/ElementBar.module.css'

/*
  Área de trabajo única de los editores de I attend (invitación, side events
  y Pops). Ver docs/sistema-diseno-editor.md. Pone el marco y la
  experiencia; cada editor le da su contenido:

  - Riel de herramientas + panel deslizable (340 px) a la izquierda. El panel
    lateral es para AGREGAR o para lo global. `tools`: [{ id, icon, title,
    hint, hidden?, parent? }]; `renderTool(id)` dibuja el panel abierto. El
    estado (`activeTool`, `toolOpen`) es del editor, que lo abre desde otras
    piezas (barras, pickers de imagen, tour).
  - Escenario con zoom (80 % · 100 % · Ajustar) y la pieza al centro
    (`canvas`); en "Ver en vivo", `liveContent` dentro de DevicePreview
    (iPhone · iPad · Mac, el iPad gira).
  - `bar`: la barra contextual de lo elegido, arriba de la pieza (la pieza
    baja para dejarle lugar). Lo que MODIFICA va ahí.
  - `layers` (nodo) o `layersRef` (portal): panel Capas a la derecha. Con el
    panel de herramienta abierto en pantallas < 1100 px se esconde.
  - Dock: deshacer · rehacer · Editar | Ver en vivo · dispositivos · Acercar · tour.
  - `column`: columna a la derecha que reemplaza riel y dock (Envío de los
    side events): la pieza se va al iPhone, a la izquierda. Con
    `column.completa` la columna toma todo el ancho y la pieza se desvanece.
  - Teclado de pantalla (iPad): el escenario sube lo justo para que el texto
    que se escribe quede arriba del teclado (REMOTE_TEXT_FOCUS).
*/

// Herramientas cuyo panel vuelve arriba al abrirlas (su vista previa va arriba).
const ARRIBA_AL_ABRIR = new Set(['wallet', 'link'])
const ZOOM_MIN = 0.5
const COLUMN_MIN = 420
// Acercar: zoom mínimo y máximo, alto mínimo de la pieza a la vista al entrar y paso de − / +.
const CERCA_MIN = 0.5
const CERCA_MAX = 4
const CERCA_ALTO = 280
const CERCA_PASO = 0.25
// Aire a los lados de la pieza en Acercar.
const CERCA_LADO = 32
const DEVICES = [{ id: 'ios', Icon: Smartphone, label: 'iPhone' }, { id: 'ipad', Icon: Tablet, label: 'iPad' }, { id: 'mac', Icon: Laptop, label: 'Mac' }]
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))

// Tamaño del área de trabajo (no de la ventana: arriba va el header).
const useSize = (ref, topOffset) => {
    const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight - topOffset })
    useEffect(() => {
        const el = ref.current
        if (!el) return
        const ro = new ResizeObserver(([entry]) => {
            const { width, height } = entry.contentRect
            if (width && height) setSize({ w: width, h: height })
        })
        ro.observe(el)
        return () => ro.disconnect()
    }, [])
    return size
}

// Pantalla táctil (iPad): ahí el fondo del tablero no responde a los
// gestos del navegador (data-fijo).
const TACTIL = typeof window !== 'undefined' && Boolean(window.matchMedia?.('(pointer: coarse)').matches)

// Alto visible real (--alto-visible en <html>): en Safari de iPad 100dvh
// puede medir más que lo que se ve y el dock quedaba debajo de la orilla.
// window.innerHeight sí es lo visible (sin contar el teclado).
const useAltoVisible = () => {
    useEffect(() => {
        const raiz = document.documentElement
        const medir = () => raiz.style.setProperty('--alto-visible', `${window.innerHeight}px`)
        medir()
        window.addEventListener('resize', medir)
        window.addEventListener('orientationchange', medir)
        return () => {
            window.removeEventListener('resize', medir)
            window.removeEventListener('orientationchange', medir)
            raiz.style.removeProperty('--alto-visible')
        }
    }, [])
}

// Pantalla completa: `data-editor-completo` en <html> esconde el header del
// dashboard y el área de trabajo toma su lugar (EditorWorkspace.module.css).
// No se recuerda: al volver a entrar, el header (Publicar, regresar) está.
// `moviendo`: mientras crece, la pieza sigue el alto sin su propia transición.
const usePantallaCompleta = () => {
    const [completa, setCompleta] = useState(false)
    const [moviendo, setMoviendo] = useState(false)
    useEffect(() => {
        if (!completa) return undefined
        document.documentElement.setAttribute('data-editor-completo', '')
        return () => document.documentElement.removeAttribute('data-editor-completo')
    }, [completa])
    useEffect(() => {
        if (!moviendo) return undefined
        const timer = setTimeout(() => setMoviendo(false), 420)
        return () => clearTimeout(timer)
    }, [moviendo, completa])
    return { completa, moviendo, alternarCompleta: () => { setMoviendo(true); setCompleta((v) => !v) } }
}

// Teclado de pantalla (iPad): tapa la mitad de abajo y el editor no hace
// scroll, así que el texto que se está escribiendo quedaba debajo. La pieza
// avisa dónde quedó ese texto (`iattend-text-focus`) y el escenario sube lo
// justo para dejarlo arriba del teclado, sin pasarse del header y la barra.
const KEYBOARD_MIN = 120   // menos que esto no es un teclado (barra de atajos)
const LIFT_TOP = 140       // header (60) + barra
const LIFT_GAP = 24
const useKeyboardLift = () => {
    const [lift, setLift] = useState(0)
    const liftRef = useRef(0)
    useEffect(() => {
        const vv = window.visualViewport
        if (!vv) return
        let focus = null
        const apply = (v) => { liftRef.current = v; setLift(v) }
        let hadKeyboard = false
        const update = () => {
            const covered = window.innerHeight - (vv.height + vv.offsetTop)
            // Al cerrar el teclado Safari deja la página recorrida: se regresa.
            if (covered >= KEYBOARD_MIN) hadKeyboard = true
            else if (hadKeyboard) { hadKeyboard = false; if (window.scrollY) window.scrollTo(0, 0) }
            if (!focus?.rect || covered < KEYBOARD_MIN || !focus.frame?.isConnected) { if (liftRef.current) apply(0); return }
            const box = focus.frame.getBoundingClientRect()
            const scale = focus.frame.offsetHeight ? box.height / focus.frame.offsetHeight : 1
            const top = box.top + liftRef.current + focus.rect.y * scale
            const bottom = top + focus.rect.h * scale
            const visibleBottom = vv.offsetTop + vv.height - LIFT_GAP
            const next = Math.round(Math.max(0, Math.min(bottom - visibleBottom, top - LIFT_TOP)))
            if (Math.abs(next - liftRef.current) > 2) apply(next)
        }
        const onFocus = (e) => {
            const { rect, source } = e.detail ?? {}
            const frame = rect && source ? [...document.querySelectorAll('iframe')].find((f) => f.contentWindow === source) : null
            focus = rect && frame ? { rect, frame } : null
            update()
        }
        window.addEventListener('iattend-text-focus', onFocus)
        vv.addEventListener('resize', update)
        vv.addEventListener('scroll', update)
        return () => {
            window.removeEventListener('iattend-text-focus', onFocus)
            vv.removeEventListener('resize', update)
            vv.removeEventListener('scroll', update)
        }
    }, [])
    return lift
}

// Ancho de `lateral` en el modo inmersivo (la paleta de dibujo).
const LATERAL_W = 112


// Ancho del riel (px): plegado (solo íconos) y abierto (con nombres, solo el agrupado).
const RIEL_CERRADO = 57
const RIEL_ABIERTO = 216

export const EditorShell = ({
    className,
    topOffset = 60,
    // Herramientas
    tools, activeTool, toolOpen: toolOpenEditor, onPickTool, onCloseTool, renderTool,
    // `panelColor` ({ title, hint, icon, content, onClose }): el selector de
    // color de las barras ocupa el panel lateral mientras está abierto (ver
    // usePanelColor en ColorPopover.jsx); al cerrarlo vuelve el de antes.
    panelColor = null,
    // Pieza
    card = { w: 390, h: 780 }, canvas, liveContent,
    // La pieza siempre ajustada al espacio (sin el zoom elegido): p. ej. el
    // muestrario de la Edición avanzada del PDF, mucho más ancho que la pieza.
    ajustar = false,
    // Botón "Acercar" del dock: la pieza a lo ancho del espacio libre, en una
    // ventana más corta con su mismo scroll (--pieza-alto). Solo la invitación.
    acercable = false,
    // Botón de pantalla completa en el dock: oculta el header del dashboard.
    sinHeader = false,
    live, setLive, device, setDevice, onBlur, onLeaveEdit,
    // "Ver en vivo" como un invitado que ya confirmó (opcional: solo si el
    // editor lo pasa; hoy side events / Pop, SideWorkspace).
    vistaConfirmada, onVistaConfirmada,
    // `hasLayers`: hay panel Capas (con `layersRef` el contenido llega por portal).
    bar, layers, layersRef, hasLayers = false,
    // Dock
    onUndo, onRedo, canUndo, canRedo, onReplayTour,
    // Envío (side events)
    column = null,
    mediaSider = null,
    // Modo inmersivo (dibujo a pantalla completa): riel sí, sin panel, Capas ni
    // dock; la pieza centrada y 50 % más grande en un tablero con zoom y
    // arrastre (LienzoInmersivo) y `lateral` a la derecha (la paleta de dibujo).
    inmersivo = false, lateral = null,
    // Gestos del tablero inmersivo (LienzoInmersivo): `sinHerramienta` (sin
    // pincel, un dedo mueve el tablero) y `onTapFuera` (tocar fuera de la pieza).
    inmersivoGestos = null,
    // Pops+ (Pop Free probando funciones Plus): `aviso` = barra arriba de la
    // pieza cuando no hay barra contextual; `railPie` = al pie del riel (la
    // prueba gratis). Una herramienta con `plus: true` lleva un punto lima.
    aviso = null, railPie = null,
    children,
}) => {
    const { t } = useTranslation()
    // Cada toque en el riel (también sobre la herramienta ya abierta).
    const [toque, setToque] = useState(0)
    const wsRef = useRef(null)
    const vp = useSize(wsRef, topOffset)
    const keyboardLift = useKeyboardLift()
    useAltoVisible()
    const { completa, moviendo, alternarCompleta } = usePantallaCompleta()

    const [landscape, setLandscape] = useState(false)
    const [rotated, setRotated] = useState(false)

    // `column.saliendo`: la columna se va (se desvanece) mientras el resto ya
    // vuelve a editar.
    const withColumn = Boolean(column) && !column.saliendo
    const liveDevice = withColumn ? 'ios' : device
    // Envío: el iPhone (con su leyenda, ~34 px) a la izquierda y la columna
    // con todo el ancho que sobra.
    const columnScale = clamp(Math.min((vp.h - 40) / (DEVICE_SIZES.ios.h + 34), (vp.w - 40 - COLUMN_MIN - 64) / DEVICE_SIZES.ios.w), ZOOM_MIN, 1)
    const columnaCompleta = withColumn && Boolean(column.completa)
    const columnWidth = columnaCompleta ? vp.w - 32 : Math.max(COLUMN_MIN, vp.w - 40 - DEVICE_SIZES.ios.w * columnScale - 48)

    // El panel de herramienta flota encima del tablero; la pieza y el dock se
    // recorren al centro del espacio que queda. En pantallas angostas (iPad
    // vertical) no caben los dos paneles y la pieza: se esconde Capas, y el
    // lado derecho deja lugar al círculo de Lia.
    const toolOpen = toolOpenEditor || Boolean(panelColor)
    const panelOpen = toolOpen && !withColumn && !inmersivo
    // Acercar: null · 'auto' (el de entrada) · el zoom elegido (− / + o
    // pellizcando). Como el tablero de Dibujar, pero con Capas.
    const [cerca, setCerca] = useState(null)
    // `viaje`: la ida ('entra') y la vuelta ('sale') de Acercar. La pieza tiene
    // que enterarse antes de que su iframe cambie de tamaño para volar sin
    // parpadeo: al entrar, el tablero se pinta cuando avisa que está lista; al
    // salir, cuando ya llegó a su lugar (REMOTE_CERCA, useCerca en events).
    const [viaje, setViaje] = useState(null)
    const fueraDeEditar = live || withColumn || inmersivo || ajustar
    const quiereCerca = acercable && Boolean(cerca) && !fueraDeEditar
    const enCerca = quiereCerca && viaje?.fase !== 'entra'
    useEffect(() => { if (fueraDeEditar) { setCerca(null); setViaje(null) } }, [fueraDeEditar])
    const terminarViaje = (fase) => {
        if (fase === 'sale') setCerca(null)
        setViaje(fase === 'sale' ? null : (v) => (v ? { ...v, fase: null } : v))
    }
    useEffect(() => {
        const fase = viaje?.fase
        if (!fase) return undefined
        // Por si la pieza no responde.
        const timer = setTimeout(() => terminarViaje(fase), fase === 'sale' ? 1200 : 500)
        return () => clearTimeout(timer)
    }, [viaje?.fase])
    const showLayers = hasLayers && !live && !withColumn && !inmersivo
    // Capas se puede ocultar (y se recuerda): queda una píldora para abrirla.
    const [capasOcultas, setCapasOcultas] = useState(() => {
        try { return localStorage.getItem('iattend_capas_ocultas') === '1' } catch { return false }
    })
    const ocultarCapas = (v) => {
        setCapasOcultas(v)
        try { localStorage.setItem('iattend_capas_ocultas', v ? '1' : '0') } catch { /* sin almacenamiento */ }
    }
    const hideLayers = panelOpen && vp.w < 1100
    // Riel agrupado (herramientas con `grupo`, la invitación): se abre con
    // nombres y etiquetas de grupo ("Herramientas") o se pliega a íconos; se
    // recuerda en localStorage. Abierto, la pieza deja su ancho de más.
    const agrupado = tools.some((x) => x.grupo)
    const [rielAbierto, setRielAbierto] = useState(() => {
        try { return localStorage.getItem('iattend_riel_abierto') !== '0' } catch { return true }
    })
    const alternarRiel = () => setRielAbierto((v) => {
        try { localStorage.setItem('iattend_riel_abierto', v ? '0' : '1') } catch { /* sin almacenamiento */ }
        return !v
    })
    const rielExpandido = agrupado && rielAbierto
    const extraRiel = rielExpandido ? RIEL_ABIERTO - RIEL_CERRADO : 0
    const capasALaVista = showLayers && !capasOcultas && !hideLayers
    const cercaL = (panelOpen ? 397 : RIEL_CERRADO) + CERCA_LADO + extraRiel
    const cercaR = (capasALaVista ? 240 : 0) + CERCA_LADO
    const lejosL = withColumn ? 40 : (panelOpen ? 405 : 96) + extraRiel
    // Si centrada quedaría debajo de Capas (iPad vertical), le deja su lugar.
    const tocaCapas = capasALaVista && !ajustar && (vp.w - lejosL - 96 - card.w) / 2 + 96 < 240
    const lejosR = withColumn ? columnWidth + 40 : inmersivo ? 96 + LATERAL_W : panelOpen && showLayers && !capasOcultas ? (hideLayers ? 150 : 248) : tocaCapas ? 248 : 96
    const padL = enCerca ? cercaL : lejosL
    const padR = enCerca ? cercaR : lejosR
    // La pieza siempre se ajusta a la pantalla (`ajustar` = el muestrario, mucho
    // más grande, que baja del mínimo para caber completo).
    const fitScale = clamp(Math.min((vp.w - lejosL - lejosR) / (card.w + 20), (vp.h - 150) / card.h), ajustar ? 0.2 : ZOOM_MIN, 1)
    // En "Ver en vivo" con la barra Sin confirmar / Confirmado arriba, el
    // dispositivo deja su lugar (como la pieza con la barra de edición).
    const barraVivo = live && !withColumn && Boolean(onVistaConfirmada)
    const fitFor = (d) => clamp(Math.min((vp.w - padL - padR) / (d.w + 40), (vp.h - (barraVivo ? 184 : 150)) / (d.h + 20)), 0.2, 1)
    // El iPad usa el mismo zoom de pie y acostado: al girar no cambia de tamaño.
    const liveFit = liveDevice === 'ipad'
        ? Math.min(fitFor(DEVICE_SIZES.ipad), fitFor(DEVICE_SIZES.ipadLandscape))
        : fitFor(DEVICE_SIZES[liveDevice] ?? DEVICE_SIZES.ios)
    // Acercar: la pieza recibe todo el tablero (riel, paneles, Capas y barra
    // flotan encima: al abrirlos solo cambia `aire` y la hoja se recorre), y adentro la invitación se recorre y se acerca
    // libremente. De entrada llena el ancho libre, sin dejar menos de
    // CERCA_ALTO px de la pieza a la vista.
    const zoomCerca = cerca && cerca !== 'auto' ? cerca
        : Math.round(clamp(Math.min((vp.w - cercaL - cercaR) / card.w, (vp.h - 176) / CERCA_ALTO), CERCA_MIN, 3) * 100) / 100
    const [centrados, setCentrados] = useState(0)
    const onBlurRef = useRef(onBlur)
    useEffect(() => { onBlurRef.current = onBlur })
    const barraArriba = bar || barraVivo || (aviso && !live && !withColumn)
    const onViaje = useRef(terminarViaje)
    useEffect(() => { onViaje.current = terminarViaje })
    const acercado = useMemo(() => (quiereCerca ? {
        cerca: {
            z: zoomCerca, min: CERCA_MIN, max: CERCA_MAX, aire: { t: 92, r: cercaR, b: 92, l: cercaL }, n: centrados,
            desde: viaje?.desde ?? null, hasta: viaje?.hasta ?? null,
        },
        onZoom: setCerca,
        onFuera: () => onBlurRef.current?.(),
        onFase: (fase) => onViaje.current(fase),
    } : null), [quiereCerca, zoomCerca, cercaL, cercaR, centrados, viaje?.desde, viaje?.hasta])
    // Recuadro de la pieza de siempre ({ x, y, z, h }) en px del tablero de
    // Acercar: de ahí sale y ahí regresa volando. El riel se queda como esté.
    const altoLienzo = useRef(card.h)
    const canvasScaleRef = useRef(null)
    const alternarCerca = () => {
        if (!cerca) {
            const el = canvasScaleRef.current
            const r = el?.querySelector('iframe')?.getBoundingClientRect()
            const w = wsRef.current?.getBoundingClientRect()
            if (el) altoLienzo.current = el.offsetHeight
            setCerca('auto')
            setViaje({ fase: 'entra', desde: r?.width && w ? { x: r.left - w.left, y: r.top - w.top, z: r.width / card.w, h: card.h } : null })
            return
        }
        if (viaje?.fase) return
        const arriba = barraArriba ? 92 : 20
        setViaje({
            fase: 'sale',
            hasta: {
                x: lejosL + (vp.w - lejosL - lejosR) / 2 - (card.w * fitScale) / 2,
                y: arriba + (vp.h - arriba - 92) / 2 - (altoLienzo.current * fitScale) / 2,
                z: fitScale,
                h: card.h,
            },
        })
    }
    const zoomBase = enCerca ? 1 : withColumn ? columnScale : live ? liveFit : fitScale
    const zoom = inmersivo ? zoomBase * 1.5 : zoomBase
    const center = `calc(${padL}px + (100% - ${padL + padR}px) / 2)`

    const rectNormal = useRef(null)
    const rectInmersivo = useRef(null)
    const refCanvasScale = useCallback((el) => {
        canvasScaleRef.current = el
        if (!el) return undefined
        return () => { rectNormal.current = { rect: el.getBoundingClientRect(), w: el.offsetWidth } }
    }, [])

    // En pantalla táctil la pieza se queda fija en su lugar: el tablero no se
    // arrastra ni se pellizca (el zoom es el botón del dock). Con data-fijo el
    // navegador tampoco mueve ni acerca la página desde el fondo.
    const fijo = TACTIL && !live && !withColumn && !inmersivo

    const setMode = (mode) => {
        if ((mode === 'live') === live) return
        if (mode === 'live') onLeaveEdit?.()
        setLive(mode === 'live')
    }

    // Transición del modo inmersivo: la pieza viaja (FLIP) de su lugar en el
    // tablero normal al del inmersivo (LienzoInmersivo, `desde`) y de regreso
    // (abajo). Cada tablero deja su recuadro al desmontarse; riel, Capas y
    // dock vuelven deslizándose (`volviendo` → data-entrada).
    const [volviendo, setVolviendo] = useState(false)
    const inmersivoAntes = useRef(inmersivo)
    useLayoutEffect(() => {
        if (inmersivoAntes.current === inmersivo) return undefined
        inmersivoAntes.current = inmersivo
        if (inmersivo) return undefined
        setVolviendo(true)
        const timer = setTimeout(() => setVolviendo(false), INMERSIVO_MS + 200)
        const el = canvasScaleRef.current
        const prev = rectInmersivo.current
        if (el && prev?.width && el.offsetWidth && !reducirMovimiento()) {
            // De donde estaba en el inmersivo a su lugar (origen al centro).
            const fin = el.getBoundingClientRect()
            const z1 = prev.width / el.offsetWidth
            const ox = el.offsetWidth / 2
            const oy = el.offsetHeight / 2
            const dx = prev.left - fin.left + ox * (z1 - zoom)
            const dy = prev.top - fin.top + oy * (z1 - zoom)
            el.animate(
                [{ transform: `translate(${dx}px, ${dy}px) scale(${z1})` }, { transform: `scale(${zoom})` }],
                { duration: INMERSIVO_MS, easing: INMERSIVO_EASE },
            )
        }
        return () => clearTimeout(timer)
    }, [inmersivo])

    // Cambio de modo (editar ↔ columna de Envío ↔ en vivo): la pieza viaja
    // (FLIP) de su lugar anterior al nuevo con un fundido, y al volver a editar
    // riel, Capas y dock entran deslizándose. En ese cuadro el escenario no
    // anima su padding (si no, el lugar final se mediría a medio camino).
    const modo = withColumn ? 'columna' : live ? 'vivo' : enCerca ? 'cerca' : 'editar'
    const [modoPintado, setModoPintado] = useState(modo)
    const cambiandoModo = modoPintado !== modo && !inmersivo
    const rectAntes = useRef(null)
    useLayoutEffect(() => {
        const el = canvasScaleRef.current
        if (!el || inmersivo) return undefined
        if (!cambiandoModo) {
            rectAntes.current = el.getBoundingClientRect()
            return undefined
        }
        const prev = rectAntes.current
        const venia = modoPintado
        setModoPintado(modo)
        let timer = null
        if (modo === 'editar' && venia === 'columna') {
            setVolviendo(true)
            timer = setTimeout(() => setVolviendo(false), INMERSIVO_MS + 200)
        }
        if (modo === 'cerca' || venia === 'cerca') {
            // Acercar: el vuelo lo hace la pieza, adentro (useCerca en events).
            el.style.transition = 'none'
            void el.offsetWidth
            requestAnimationFrame(() => { el.style.transition = '' })
        } else if (prev?.width && el.offsetWidth && !reducirMovimiento()) {
            // La escala ya en su valor final: con su transición a medio camino
            // el lugar final saldría corrido.
            el.style.transition = 'none'
            const fin = el.getBoundingClientRect()
            const z1 = prev.width / el.offsetWidth
            const ox = el.offsetWidth / 2
            const oy = el.offsetHeight / 2
            const dx = prev.left - fin.left + ox * (z1 - zoom)
            const dy = prev.top - fin.top + oy * (z1 - zoom)
            el.animate(
                [{ transform: `translate(${dx}px, ${dy}px) scale(${z1})`, opacity: 0.35 }, { transform: `scale(${zoom})`, opacity: 1 }],
                { duration: INMERSIVO_MS + 60, easing: INMERSIVO_EASE },
            )
            el.style.transition = ''
        }
        rectAntes.current = el.getBoundingClientRect()
        return () => { if (timer) clearTimeout(timer) }
    })

    const tool = panelColor
        ? { id: '__color', icon: panelColor.icon, title: panelColor.title, hint: panelColor.hint }
        : tools.find((x) => x.id === activeTool)
    // Pase digital e Imagen del link empiezan con su vista previa arriba: al
    // abrirlos (o volver a tocarlos) el panel regresa al inicio.
    const toolBodyRef = useRef(null)
    useEffect(() => {
        if (toolOpen && ARRIBA_AL_ABRIR.has(activeTool)) toolBodyRef.current?.scrollTo({ top: 0, behavior: 'smooth' })
    }, [activeTool, toolOpen, toque])
    const railOn = (item) => !panelColor && toolOpen && (activeTool === item.id || tool?.parent === item.id)

    return (
        <MediaSiderContext.Provider value={mediaSider}>
        <div ref={wsRef} className={`${ws.workspace} ${className ?? ''}`} data-editor-area data-sin-header={sinHeader || undefined}>
            {/* ── Riel y panel de herramienta ──
                En el modo inmersivo (Dibujar) el riel se queda, para cambiar de
                herramienta sin salir primero; el panel no se abre. */}
            {!withColumn && (
                <div ref={refPanelArrastrable} className={ws.left} data-live={live || undefined} data-vivo-activo={(live && tool?.enVivo) || undefined} data-entrada={volviendo || undefined} data-edit-keep data-editor-left>
                    <div className={ws.rail} data-agrupado={agrupado || undefined} data-abierto={rielExpandido || undefined}>
                        {/* Riel agrupado: "Herramientas" y el botón para abrir / plegar. */}
                        {agrupado && (
                            <div className={ws.railCabeza}>
                                <span className={ws.railCabezaTitulo}>{t('build_editor.tools_title')}</span>
                                <Tooltip title={rielExpandido ? undefined : t('build_editor.tools_expand')} placement="right">
                                    <button type="button" className={ws.railAlternar} onClick={alternarRiel} aria-expanded={rielExpandido} aria-label={t(rielExpandido ? 'build_editor.tools_collapse' : 'build_editor.tools_expand')}>
                                        <PanelLeft size={18} />
                                    </button>
                                </Tooltip>
                            </div>
                        )}
                        {tools.filter((item) => !item.hidden).map((item, i, visibles) => (
                            <Fragment key={item.id}>
                            {/* `item.grupo` / `item.grupoTitulo` (opcional): al empezar un
                                grupo, una línea (si no es el primero) y su etiqueta, que
                                solo se ve con el riel abierto. */}
                            {item.grupo && item.grupo !== visibles[i - 1]?.grupo && (
                                <div className={ws.railGrupo} data-primero={i === 0 || undefined}>
                                    <span className={ws.railGrupoTitulo}>{item.grupoTitulo}</span>
                                </div>
                            )}
                            <div className={ws.railItem}>
                                {/* `item.aviso` (texto): punto rojo en el ícono y el motivo en el tooltip.
                                    Con el riel abierto el nombre ya se ve: sin tooltip. */}
                                <Tooltip title={rielExpandido && !item.aviso ? undefined : item.aviso ? `${item.title} · ${item.aviso}` : item.title} placement="right">
                                    <button
                                        type="button"
                                        className={ws.railButton}
                                        data-en-vivo={item.enVivo || undefined}
                                        data-on={railOn(item) || item.destacado || undefined}
                                        data-tour={`tool-${item.id}`}
                                        aria-label={item.aviso ? `${item.title}. ${item.aviso}` : item.title}
                                        onClick={() => { panelColor?.onClose(); setToque((n) => n + 1); onPickTool(item.id) }}
                                    >
                                        <item.icon size={20} />
                                        {agrupado && <span className={ws.railTexto}>{item.title}</span>}
                                        {item.aviso && <span className={ws.railAviso} aria-hidden />}
                                        {!item.aviso && item.plus && <span className={ws.railPlus} aria-hidden />}
                                    </button>
                                </Tooltip>
                            </div>
                            </Fragment>
                        ))}
                        {railPie}
                    </div>

                    {/* Siempre montado: abre y cierra deslizando su ancho (0 ↔ 340). */}
                    {tool && (
                        <div className={ws.toolPanel} data-open={(toolOpen && !inmersivo) || undefined} aria-hidden={!toolOpen || inmersivo}>
                            <div className={ws.toolInner}>
                                <div className={ws.toolHead}>
                                    <span className={ws.toolIcon}><tool.icon size={16} /></span>
                                    <div className={ws.toolTitles}>
                                        <span className={ws.toolTitle}>{tool.title}</span>
                                        <span className={ws.toolHint}>{tool.hint}</span>
                                    </div>
                                </div>
                                <div ref={toolBodyRef} className={`${ws.toolBody} scroll-invitation`} data-tool-body>
                                    {panelColor ? panelColor.content : renderTool(tool.id)}
                                </div>
                            </div>
                            {/* Asa para plegar el panel, en su orilla derecha (como Canva). */}
                            <button type="button" className={ws.toolHandle} aria-label={t('build_editor.close')} onClick={panelColor ? panelColor.onClose : onCloseTool}>
                                <ChevronLeft size={16} />
                            </button>
                        </div>
                    )}
                </div>
            )}

            {/* ── Escenario ── */}
            {/* Tocar el tablero fuera de la pieza (y de lo marcado data-edit-keep
                y los popovers) suelta lo elegido. */}
            <div
                className={ws.stage}
                data-fijo={fijo || undefined}
                style={{
                    padding: `${enCerca ? 0 : barraArriba ? 92 : 20}px ${enCerca ? 0 : padR}px ${withColumn ? 20 : enCerca ? 0 : 92}px ${enCerca ? 0 : padL}px`,
                    transform: keyboardLift ? `translateY(-${keyboardLift}px)` : undefined,
                    transition: cambiandoModo ? 'none' : 'padding 0.25s ease, transform 0.25s ease',
                    // Inmersivo: el tablero de LienzoInmersivo ocupa su lugar.
                    ...(inmersivo ? { display: 'none' } : {}),
                }}
                onPointerDown={(e) => {
                    if (!live && onBlur && !e.target.closest('[data-tour="preview"], [data-side-card], [data-edit-keep], .ant-dropdown, .ant-popover, .ant-select-dropdown, .ant-picker-dropdown, .ant-color-picker, .pac-container')) onBlur()
                }}
            >
                {/* --canvas-zoom: lo que no deba achicarse con el zoom (manijas,
                    columnas) usa su inverso. */}
                {!inmersivo && (
                    <div ref={refCanvasScale} className={ws.canvasScale} data-cerca={enCerca || undefined} style={{ transform: `scale(${zoom})`, ...(moviendo ? { transition: 'none' } : {}), '--canvas-zoom': zoom, ...(enCerca ? { '--pieza-ancho': `${vp.w}px`, '--pieza-alto': `${vp.h}px` } : {}), ...(columnaCompleta ? { opacity: 0, pointerEvents: 'none' } : {}) }} aria-hidden={columnaCompleta || undefined}>
                        {live || withColumn
                            ? <DevicePreview device={liveDevice} landscape={landscape} rotated={rotated}>{liveContent}</DevicePreview>
                            : <CercaContext.Provider value={acercado}>{canvas}</CercaContext.Provider>}
                    </div>
                )}
            </div>

            {/* ── Modo inmersivo: tablero con zoom y arrastre (LienzoInmersivo) ── */}
            {inmersivo && (
                <LienzoInmersivo
                    canvas={canvas}
                    card={card}
                    zoomInicial={zoom}
                    desde={rectNormal}
                    rectSalida={rectInmersivo}
                    area={{ left: 96 + extraRiel, right: LATERAL_W + 64, top: bar ? 92 : 24, bottom: 96 }}
                    sinHerramienta={Boolean(inmersivoGestos?.sinHerramienta)}
                    onTapFuera={inmersivoGestos?.onTapFuera}
                />
            )}

            {/* ── Aviso en vivo ── */}
            {/* Con Diseño abierto (sigue activo) el aviso sobra y taparía la pieza. */}
            {live && !withColumn && !(toolOpen && tool?.enVivo) && (
                <div className={ws.liveHint} style={{ left: panelOpen ? padL + 20 : undefined, top: barraVivo ? 76 : undefined }}>
                    <span className={ws.liveDot} />
                    {t(tools.some((x) => x.enVivo) ? 'build_editor.live_hint_design' : 'build_editor.live_hint')}
                </div>
            )}

            {/* ── Capas ── */}
            {showLayers && (
                <div ref={layersRef} className={ws.layersDock} style={hideLayers ? { display: 'none' } : undefined} data-tour="layers" data-ocultas={capasOcultas || undefined} data-entrada={volviendo || undefined} aria-hidden={capasOcultas || undefined}>
                    {layers}
                    <Tooltip title={t('build_editor.layers_panel_hide')} placement="left">
                        <button type="button" className={ws.layersHide} onClick={() => ocultarCapas(true)} aria-label={t('build_editor.layers_panel_hide')}>
                            <PanelRightClose size={16} />
                        </button>
                    </Tooltip>
                </div>
            )}
            {showLayers && !hideLayers && capasOcultas && (
                <button type="button" className={ws.layersShow} data-capas-mostrar onClick={() => ocultarCapas(false)}>
                    <Layers size={16} /> {t('build_editor.layers_title')}
                </button>
            )}

            {/* ── Barra contextual (arriba de la pieza) ── */}
            {bar && !live && !withColumn && (
                // --barra-max: el ancho libre entre el panel y Capas (una barra
                // ancha, como la de Patrocinadores, se acomoda en dos renglones).
                <div className={ws.elementBar} style={{ left: center, '--barra-max': `${Math.max(280, vp.w - padL - padR - 24)}px` }} data-tour="bar">
                    {bar}
                </div>
            )}

            {/* ── Aviso de Pops+ (sin barra contextual) ── */}
            {aviso && !bar && !live && !withColumn && !inmersivo && (
                <div className={ws.elementBar} style={{ left: center, '--barra-max': `${Math.max(280, vp.w - padL - padR - 24)}px` }} data-edit-keep>
                    {aviso}
                </div>
            )}

            {/* ── "Ver en vivo": la página sin confirmar o como la ve un invitado
                que ya confirmó (misma barra que las de edición). ── */}
            {barraVivo && (
                <div className={ws.elementBar} style={{ left: center }}>
                    <div className={eb.bar} role="radiogroup" aria-label={t('build_editor.live_confirmed_hint')}>
                        <div className={ws.segment}>
                            <button type="button" role="radio" aria-checked={!vistaConfirmada} className={`${ws.segBtn} ${ws.segSmall}`} data-on={!vistaConfirmada || undefined} onClick={() => onVistaConfirmada(false)}>
                                <CircleDashed size={14} /> {t('build_editor.live_unconfirmed')}
                            </button>
                            <button type="button" role="radio" aria-checked={Boolean(vistaConfirmada)} className={`${ws.segBtn} ${ws.segSmall}`} data-on={vistaConfirmada || undefined} onClick={() => onVistaConfirmada(true)}>
                                <CircleCheck size={14} /> {t('build_editor.live_confirmed')}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Columna (Envío) ── */}
            {column && (
                <div className={`${ws.column} ${column.in && !column.saliendo ? ws.columnIn : ''}`} style={{ width: columnWidth, transition: column.noAnim ? 'none' : undefined, ...(column.saliendo ? { pointerEvents: 'none' } : {}) }} data-tour="guests" aria-hidden={column.saliendo || undefined}>
                    {column.node}
                </div>
            )}

            {/* ── Lateral del modo inmersivo (paleta de dibujo) ── */}
            {inmersivo && lateral && (
                <div className={ws.lateral} style={{ width: LATERAL_W }} data-edit-keep data-tour="lateral">
                    {lateral}
                </div>
            )}

            {/* ── Dock ── */}
            {enCerca && (
                <div className={ws.dock} data-edit-keep data-entrada style={{ left: center }}>
                    <button type="button" className={ws.dockIcon} disabled={!canUndo} onClick={onUndo} aria-label={t('build_editor.undo')}>
                        <Undo2 size={17} />
                    </button>
                    <button type="button" className={ws.dockIcon} disabled={!canRedo} onClick={onRedo} aria-label={t('build_editor.redo')}>
                        <Redo2 size={17} />
                    </button>
                    <span className={ws.dockDivider} />
                    <button type="button" className={ws.dockIcon} disabled={zoomCerca <= CERCA_MIN} onClick={() => setCerca(clamp(zoomCerca - CERCA_PASO, CERCA_MIN, CERCA_MAX))} aria-label={t('build_editor.zoom_out')}>
                        <Minus size={17} />
                    </button>
                    <span className={ws.dockZoom}>{Math.round(zoomCerca * 100)}%</span>
                    <button type="button" className={ws.dockIcon} disabled={zoomCerca >= CERCA_MAX} onClick={() => setCerca(clamp(zoomCerca + CERCA_PASO, CERCA_MIN, CERCA_MAX))} aria-label={t('build_editor.zoom_in')}>
                        <Plus size={17} />
                    </button>
                    <button type="button" className={ws.dockIcon} onClick={() => { setCerca('auto'); setCentrados((n) => n + 1) }} aria-label={t('build_editor.recenter')}>
                        <Maximize size={16} />
                    </button>
                    <button type="button" className={ws.dockListo} onClick={alternarCerca}>{t('side_events.draw_done')}</button>
                </div>
            )}
            {!withColumn && !inmersivo && !enCerca && (
                <div className={ws.dock} data-edit-keep data-tour="dock" data-entrada={volviendo || undefined} style={{ left: center }}>
                    <Tooltip title={t('build_editor.undo')}>
                        <button type="button" className={ws.dockIcon} disabled={!canUndo} onClick={onUndo} aria-label={t('build_editor.undo')} data-tour="undo">
                            <Undo2 size={17} />
                        </button>
                    </Tooltip>
                    <Tooltip title={t('build_editor.redo')}>
                        <button type="button" className={ws.dockIcon} disabled={!canRedo} onClick={onRedo} aria-label={t('build_editor.redo')} data-tour="redo">
                            <Redo2 size={17} />
                        </button>
                    </Tooltip>
                    <span className={ws.dockDivider} />

                    <div className={ws.segment} data-tour="live-toggle">
                        <button type="button" className={ws.segBtn} data-on={!live || undefined} onClick={() => setMode('edit')}>
                            <PenLine size={14} /> {t('build_editor.mode_edit')}
                        </button>
                        <button type="button" className={`${ws.segBtn} ${ws.segLive}`} data-on={live || undefined} data-tour="live" onClick={() => setMode('live')}>
                            <span className={ws.segDot} /> {t('build_editor.live')}
                        </button>
                    </div>

                    {/* Dispositivos: siempre montado para que el dock crezca y se
                        encoja suave al entrar y salir de "Ver en vivo". */}
                    <div className={ws.devicesWrap} data-open={live || undefined} aria-hidden={!live || undefined}>
                        <div className={ws.devicesInner}>
                            <div className={ws.segment} data-tour="devices">
                                {DEVICES.map((d) => (
                                    <button key={d.id} type="button" tabIndex={live ? undefined : -1} className={`${ws.segBtn} ${ws.segSmall}`} data-on={device === d.id || undefined} onClick={() => setDevice(d.id)}>
                                        <d.Icon size={14} /> {d.label}
                                    </button>
                                ))}
                            </div>
                            {/* Girar el iPad: solo con él elegido. */}
                            <div className={ws.rotateWrap} data-open={(live && device === 'ipad') || undefined}>
                                <div className={ws.devicesInner}>
                                    <Tooltip title={t('build_editor.rotate_device')}>
                                        <button
                                            type="button"
                                            tabIndex={live && device === 'ipad' ? undefined : -1}
                                            className={ws.dockIcon}
                                            data-on={landscape || undefined}
                                            aria-label={t('build_editor.rotate_device')}
                                            onClick={() => { setRotated(true); setLandscape((v) => !v) }}
                                        >
                                            <RotateCcwSquare size={17} />
                                        </button>
                                    </Tooltip>
                                </div>
                            </div>

                        </div>
                    </div>

                    {((acercable && !live && !ajustar) || onReplayTour) && <span className={ws.dockDivider} />}
                    {acercable && !live && !ajustar && (
                        <button type="button" className={ws.dockText} onClick={alternarCerca}>
                            <ZoomIn size={15} /> {t('build_editor.close_up')}
                        </button>
                    )}
                    {onReplayTour && (
                        <Tooltip title={t('build_tour.replay')}>
                            <button type="button" className={`${ws.dockIcon} ${ws.dockMuted}`} onClick={onReplayTour} aria-label={t('build_tour.replay')} data-tour="tour-replay">
                                <CircleHelp size={16} />
                            </button>
                        </Tooltip>
                    )}
                    {sinHeader && (
                        <>
                            <span className={ws.dockDivider} />
                            <Tooltip title={t(completa ? 'build_editor.fullscreen_exit' : 'build_editor.fullscreen')}>
                                <button type="button" className={ws.dockIcon} data-on={completa || undefined} aria-pressed={completa} aria-label={t(completa ? 'build_editor.fullscreen_exit' : 'build_editor.fullscreen')} onClick={alternarCompleta}>
                                    {completa ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
                                </button>
                            </Tooltip>
                        </>
                    )}
                </div>
            )}

            {children}
        </div>
        </MediaSiderContext.Provider>
    )
}
