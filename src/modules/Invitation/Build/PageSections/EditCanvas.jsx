import { useContext, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Popover } from 'antd'
import { Music } from 'lucide-react'
import ReactHost from '../../../../components/Host/ReactHost'
import { CoverTitleStyle } from '../BuildSections/CoverTitleStyle'
import { CoverMedia } from '../BuildSections/CoverMedia'
import { CoverDateStyle } from '../BuildSections/CoverDateStyle'
import { DressImages, ModuleBackground, ModuleSeparator, MomentAddress, MomentImage, QuoteBackground } from '../BuildSections/ModuleStyle'
import { createPortal } from 'react-dom'
import { ModuleOrder } from './ModuleOrder'
import { ModuleLayers } from './ModuleLayers'
import { CancionPop } from '../../../SideEvents/CancionPop'
import { PdfLayers } from '../../Pdf/PdfLayers'
import { CercaContext } from '../../../Editor/cercaContext'
import { TrazoSvg } from '../../../Editor/Dibujo'
import { esPdf, SECCION_PDF } from '../../Pdf/pdfInvitacion'
import styles from './EditCanvas.module.css'

// Los popovers sobre la pieza se cierran al tocar fuera, pero no al usar lo
// que ellos mismos abren (selectores, color, el selector de imágenes): esos
// viven en portales fuera del popover y antd los tomaría como "fuera".
// La barra de texto y el riel / panel del editor cuentan como "adentro": usarlos
// no cierra la herramienta abierta (p. ej. elegir el color del título).
const INSIDE = '[data-text-bar], [data-editor-left], .ant-popover, .ant-dropdown, .ant-select-dropdown, .ant-color-picker, .ant-picker-dropdown, .pac-container, .ant-slider, .ant-tooltip, .ant-tabs-dropdown, [data-canvas-popover-trigger]'
const useOutsideClose = (open, onClose) => {
    useEffect(() => {
        if (!open) return
        const onDown = (e) => { if (!e.target.closest(INSIDE)) onClose() }
        document.addEventListener('pointerdown', onDown, true)
        return () => document.removeEventListener('pointerdown', onDown, true)
    }, [open, onClose])
}

// Vidrio esmerilado de los popovers (#FFF al 80 %, blur 8px). Va inline en el
// contenedor del Popover: el CSS-in-JS de antd se inyecta después que el CSS
// de la app y le ganaba al fondo blanco.
// Alto de una pantalla de la pieza (.card): la portada lo sigue midiendo
// cuando la pieza va a todo su largo (Dibujar).
const ALTO_PANTALLA = 780
// Anchos reales de los popovers (contenido + padding + borde).
const TITLE_POPOVER_WIDTH = 302
const MEDIA_POPOVER_WIDTH = 342
const SONG_POPOVER_WIDTH = 322
const MODULE_POPOVER_WIDTH = 302
const EDGE_GAP = 24
// Cuánto sobresale de cada lado el panel que flota sobre las imágenes.
const OVER_BLEED = 24
// Duración de la salida de la columna de módulos (igual que en su CSS).
const ORDER_OUT_MS = 160
// …y cuánto más ancho que eso (centrado sobre las imágenes).
const OVER_SCALE = 1.5

// Sección del editor → llave del módulo en la invitación (casi siempre la
// misma; Personas se edita como "family" pero vive en `people`).
const MODULE_KEY = { family: 'people' }
const moduleKey = (section) => MODULE_KEY[section] ?? section

// Herramientas que en el editor de escritorio son barras arriba de la pieza.
const BAR_FIELDS = new Set(['background', 'quote_image', 'title', 'quote_text', 'separator'])
// Campos con barra propia en el editor de escritorio (onFieldBar): imagen /
// dirección de un momento, imagen de un destino, la paleta, las imágenes y
// el link de inspiración del dresscode, las imágenes de la galería y la
// tarjeta abierta de la mesa de regalos y la fecha, la canción y la imagen o
// video de la portada.
const FIELD_BAR = /^((moment_address|moment_image|dest_image|dress_link|gift_card):\d+|dress_colors|dress_images|gallery_images|date|song|cover_media)$/
const isBarField = (field) => BAR_FIELDS.has(field) || FIELD_BAR.test(field)

// Los popovers se portalean al body, pero en React sus eventos siguen
// subiendo por el árbol hasta el tablero de BuildContent, que con un
// mousedown empieza a arrastrarse (pan). Arrastrar algo dentro de un popover
// (una imagen, un slider) movía la invitación entera.
const stopBoardPan = (e) => e.stopPropagation()

const FROST = {
    background: 'rgba(255, 255, 255, 0.8)',
    backdropFilter: 'blur(8px)',
    WebkitBackdropFilter: 'blur(8px)',
    border: '1px solid rgba(255, 255, 255, 0.65)',
    borderRadius: 16,
    boxShadow: '0 12px 32px rgba(12, 23, 27, 0.18)',
    padding: 0,
}

export const EditCanvas = ({
    // Editor del celular: chip de la canción y "Cambiar fondo" (en la pieza)
    // más grandes, a la medida del dedo (44 px).
    movil = false,
    invitation,
    invitationID,
    // Plan de la invitación: solo se le pasa a la pieza en PDF, para que el
    // botón CONFIRMAR / el dock salga como lo verá el invitado (Pro o Lite).
    plan = null,
    selectedSection,
    onSelectSection,
    onFieldChange,
    scrollToSection,
    onSectionChange,
    textureOverride,
    fontOverride,
    activeLang,
    onHostReady,
    deselectSignal,
    // Parte de la portada elegida en la pieza (title / date / null). Con el
    // título elegido aparece el botón de su tipografía.
    selectedField,
    onClearField,
    setInvitation,
    setSaved,
    onUndo,
    canUndo,
    // Abre una herramienta del riel del editor (EditorWorkspace), p. ej. la
    // Paleta desde el chip "Color del tema".
    onOpenTool,
    // Textos (título de la portada, texto de la Cita): en vez de su popover,
    // el editor muestra la barra de texto arriba de la pieza. Recibe
    // 'cover' | 'quote' | null.
    onTextTool,
    // Fondo de un bloque (brocha / "Cambiar fondo" de la Cita): en vez de su
    // popover, el editor muestra la barra de fondo. Recibe la sección o null.
    onModuleTool,
    // Separador de un bloque: en vez de su popover, la barra del separador.
    onSeparatorTool,
    // Color de la fecha de la portada: en el panel "Color" del riel.
    onDateColor,
    // Ícono / imagen de un momento: se elige en el panel del riel.
    onIconTool,
    // Imagen / dirección de un momento, imagen de un destino o paleta del
    // dresscode: en vez de su popover, una barra. Recibe el campo
    // ("moment_address:2", "dress_colors") o null.
    onFieldBar,
    // Recortando una foto (EncuadreBar): tocar la pieza no suelta su barra.
    retener = false,
    // Editor de escritorio: el orden de los módulos va como panel "Capas"
    // (siempre visible) en este nodo, no como columna junto a la pieza.
    layersTarget,
    // Para marcar en Capas lo que está elegido: el texto de un bloque
    // ({ path }) y el elemento suelto ({ section, id }).
    activeText,
    selectedLayer,
    // Herramienta Dibujar (EditorWorkspace): { pincel (o null si no se está
    // dibujando: pluma de selección / sin pluma), modo ('pincel' | 'seleccion'),
    // completa (la pieza a todo su largo), onDibujo }. Con pincel, una capa
    // encima de la pieza toma el puntero y pinta el trazo en curso; al soltar
    // lo manda a la pieza (ReactHost → HOST_DIBUJO_TRAZO), que lo ancla a su
    // sección y lo regresa (REMOTE_DIBUJO → onDibujo).
    dibujo = null,
}) => {
    const { t } = useTranslation()
    const acercado = useContext(CercaContext)
    // El chip "Color del tema" muestra el color secundario de la paleta.
    const themeColor = invitation?.generals?.colors?.secondary ?? '#FFFFFF'
    const cardRef = useRef(null)
    const songChipRef = useRef(null)

    // Los popovers abren a la izquierda de su ancla. Si la pantalla está
    // apretada y no cabría, el ancla se corre a la derecha lo justo para que
    // el popover no se recorte (en vez de voltearlo). Todo en px de la
    // tarjeta, que está escalada por el zoom del escenario.
    const fitLeft = (leftCardPx, width) => {
        const r = cardRef.current?.getBoundingClientRect()
        if (!r) return leftCardPx
        const scale = r.width / cardRef.current.offsetWidth
        const deficit = width + EDGE_GAP - (r.left + leftCardPx * scale)
        return deficit > 0 ? leftCardPx + deficit / scale : leftCardPx
    }

    // Popover de la herramienta del título. El botón vive dentro de la pieza
    // (pegado al bloque del título); la pieza manda su posición y aquí se
    // pone un ancla invisible encima para que el popover se abra ahí.
    // tool = { field, section, rect, side }: "title" (portada) o "background" /
    // "separator" de un módulo. Se cierra si se suelta lo que lo abrió.
    const [tool, setTool] = useState(null)
    const barToolsRef = useRef(false)
    useEffect(() => { barToolsRef.current = Boolean(onModuleTool) }, [onModuleTool])
    useEffect(() => {
        setTool((prev) => {
            if (!prev) return prev
            // Las de la portada (título, fecha) viven mientras su parte siga elegida.
            if (prev.field === 'title' || prev.field === 'date') return selectedField === prev.field ? prev : null
            if (prev.field === 'quote_text' || prev.field === 'quote_image') return selectedSection === 'quote' ? prev : null
            return selectedSection === prev.section ? prev : null
        })
    }, [selectedField, selectedSection])
    // Pegado a la "T": a su izquierda si cabe; si la pantalla está apretada,
    // arriba de ella (antd lo baja si tampoco cabe arriba). Nunca se desliza
    // y se despega del botón.
    const fitsLeft = (leftCardPx, width) => {
        const r = cardRef.current?.getBoundingClientRect()
        if (!r) return true
        const scale = r.width / cardRef.current.offsetWidth
        return r.left + leftCardPx * scale - width - EDGE_GAP >= 0
    }
    // Editor del celular (en callbacks: ref).
    const movilRef = useRef(movil)
    const retenerRef = useRef(retener)
    useEffect(() => { retenerRef.current = retener }, [retener])
    useEffect(() => { movilRef.current = movil }, [movil])
    const onFieldTool = (field, rect, section = 'cover') => {
        // La cartera avisa qué tarjeta abrió (sin alternar) y cuándo la cierra.
        if (field === 'gift_card_close') {
            setTool((prev) => (prev?.field.startsWith('gift_card:') ? null : prev))
            return
        }
        if (field.startsWith('gift_card:')) {
            if (onFieldBar) setTool({ field, section, rect, side: 'left', left: rect.x })
            return
        }
        if (onIconTool && field.startsWith('moment_icon:')) {
            onIconTool(Number(field.split(':')[1]))
            return
        }
        // Título y fecha: pegados a su bloque (izquierda si cabe, si no arriba).
        const isTitle = field === 'title' || field === 'date' || field === 'quote_text'
        const width = field === 'title' || field === 'quote_text' ? TITLE_POPOVER_WIDTH
            : field === 'cover_media' ? MEDIA_POPOVER_WIDTH : MODULE_POPOVER_WIDTH
        // La "T" va arriba si no cabe a la izquierda. Los paneles de un módulo
        // (fondo, separador) siempre a la izquierda: si la pantalla está
        // apretada se recorren a la derecha lo justo para no cortarse.
        // Las imágenes del dresscode: el panel se pone justo encima de ellas
        // (mismo lugar y tamaño), no al lado.
        const side = field === 'dress_images' || field === 'gallery_images' ? 'over'
            : isTitle && !fitsLeft(rect.x - 8, width) ? 'top' : 'left'
        const left = side === 'left' ? fitLeft(rect.x - 8, width) : rect.x
        const closed = lastClosed.current
        lastClosed.current = null
        if (closed && closed.field === field && closed.section === section && Date.now() - closed.t < 600) return
        // Fondo de un bloque: siempre a la izquierda de la pieza, pegado a su
        // orilla (y pasando la columna de módulos si está de ese lado), para
        // no taparla. Es una columna con scroll (ScrollPanel).
        let bgPlace = null
        if (field === 'background' || field === 'quote_image') {
            const r = cardRef.current?.getBoundingClientRect()
            const scale = r ? r.width / cardRef.current.offsetWidth : 1
            const orderW = orderMounted && !layersTarget && orderSide === 'left' ? 64 : 0
            bgPlace = { side: 'left', left: -8 - orderW / scale }
        }
        setTool((prev) => (prev && prev.field === field && prev.section === section
            // otro toque al mismo botón lo cierra (en el celular, el del texto
            // que se escribe no: es tocar para mover el cursor)
            ? (movilRef.current && (field === 'title' || field === 'quote_text') ? prev : null)
            : { field, section, rect, side, left, ...(bgPlace ?? {}) }))
    }
    useOutsideClose(Boolean(tool), () => setTool(null))

    // Barra de texto (EditorWorkspace): se abre al elegir un texto en la pieza
    // (título de la portada / texto de la Cita), no con la "T", que en este
    // editor ni se muestra (textBar).
    const textTarget = onTextTool ? (selectedField === 'title' ? 'cover' : selectedField === 'quote_text' ? 'quote' : null) : null
    useEffect(() => { onTextTool?.(textTarget) }, [textTarget])
    const isTextTool = (field) => Boolean(onTextTool) && (field === 'title' || field === 'quote_text')

    // Barra de fondo (EditorWorkspace): sigue a la herramienta de fondo abierta.
    const moduleTarget = onModuleTool && tool && (tool.field === 'background' || tool.field === 'quote_image') ? tool.section : null
    useEffect(() => { onModuleTool?.(moduleTarget) }, [moduleTarget])
    const separatorTarget = onSeparatorTool && tool && tool.field === 'separator' ? tool.section : null
    useEffect(() => { onSeparatorTool?.(separatorTarget) }, [separatorTarget])
    const fieldBar = onFieldBar && tool && FIELD_BAR.test(tool.field) ? tool.field : null
    useEffect(() => { onFieldBar?.(fieldBar) }, [fieldBar])

    // Tocar dentro de la pieza también cierra los popovers (la pieza vive en
    // un iframe: useOutsideClose no ve esos toques). Si el toque era el mismo
    // botón que abrió el popover, el REMOTE_FIELD_TOOL que llega justo
    // después no debe volver a abrirlo: ese toque lo cierra (como antes).
    const lastClosed = useRef(null)
    const onPiecePointerDown = () => {
        if (retenerRef.current) return
        setTool((prev) => {
            // La tarjeta de regalos abierta sigue mientras la cartera no la cierre
            // (manda "gift_card_close"): se toca para escribir sus campos.
            if (prev?.field.startsWith('gift_card:')) return prev
            // Celular: la barra del texto que se está escribiendo (título,
            // cita) sigue al tocar dentro de la pieza (mover el cursor,
            // seleccionar una palabra con doble toque…); se va al soltar el
            // texto o tocar otra zona (efecto de selectedField / selectedSection).
            if (movilRef.current && (prev?.field === 'title' || prev?.field === 'quote_text')) return prev
            if (prev) lastClosed.current = { field: prev.field, section: prev.section, t: Date.now() }
            return null
        })
        setChipPop(null)
        // Y los popovers de antd de las barras (Estilo, Fondo, tipografía…):
        // escuchan "mousedown" afuera en la ventana, que un toque dentro del
        // iframe nunca dispara. Se simula ese toque afuera: manda el último
        // clic (si abre otra cosa, como el panel de íconos, ya no queda nada
        // encima).
        document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window }))
    }

    // Popover del chip "Canción" de arriba. `chipPop` = { kind, ...ancla en
    // px de la tarjeta } calculada al abrir. ("Cambiar fondo" ya no es chip:
    // es un botón dentro de la portada que manda REMOTE_FIELD_TOOL
    // "cover_media".)
    const [chipPop, setChipPop] = useState(null)
    useOutsideClose(Boolean(chipPop), () => setChipPop(null))
    // Los chips solo están en la portada: al irse de ella se cierra su popover.
    useEffect(() => { if (selectedSection !== (esPdf(invitation) ? SECCION_PDF : 'cover')) setChipPop(null) }, [selectedSection])
    // El ancla se calcula al abrir: si la ventana cambia de tamaño con un
    // popover abierto, se cierra en vez de quedar mal colocado.
    useEffect(() => {
        // En el celular no: abrir el teclado (buscar canción, escribir la
        // dirección) cambia el alto de la ventana y cerraba la barra recién abierta.
        const onResize = () => { if (movilRef.current) return; setTool(null); setChipPop(null) }
        window.addEventListener('resize', onResize)
        // El banco de imágenes se abrió en el riel (Subidos en modo "elegir"): los popovers
        // se cierran para no taparlo; lo que se elija se sigue aplicando. Las
        // herramientas que en este editor son barras (fondo, textos) siguen.
        const onClosePops = () => {
            setTool((prev) => (prev && barToolsRef.current && isBarField(prev.field) ? prev : null))
            setChipPop(null)
        }
        window.addEventListener('iattend-close-popovers', onClosePops)
        // Una barra terminó (p. ej. se guardó la dirección del momento).
        const onCloseTool = () => setTool(null)
        window.addEventListener('iattend-close-tool', onCloseTool)
        return () => {
            window.removeEventListener('resize', onResize)
            window.removeEventListener('iattend-close-popovers', onClosePops)
            window.removeEventListener('iattend-close-tool', onCloseTool)
        }
    }, [])

    // Columna de módulos (T, deshacer y la pill): aparece al elegir algo en la
    // pieza y se va al tocar fuera (deselectSignal). Entra y sale con
    // animación: al ocultarse se queda montada lo que dura la salida.
    const [orderOpen, setOrderOpen] = useState(false)
    const showOrder = orderOpen && selectedSection !== 'cover'
    const [orderMounted, setOrderMounted] = useState(false)
    const [orderLeaving, setOrderLeaving] = useState(false)
    // Lado de la columna (izquierda / derecha de la pieza); se recuerda. Por
    // omisión a la derecha (la izquierda es del riel de herramientas).
    const [orderSide, setOrderSide] = useState(() => localStorage.getItem('iattend_order_side_v2') === 'left' ? 'left' : 'right')
    const changeOrderSide = (side) => {
        setOrderSide(side)
        localStorage.setItem('iattend_order_side_v2', side)
    }
    useEffect(() => {
        if (showOrder) { setOrderMounted(true); setOrderLeaving(false); return }
        if (!orderMounted) return
        setOrderLeaving(true)
        const timer = setTimeout(() => { setOrderMounted(false); setOrderLeaving(false) }, ORDER_OUT_MS)
        return () => clearTimeout(timer)
    }, [showOrder])
    useEffect(() => { if (deselectSignal) setOrderOpen(false) }, [deselectSignal])
    const selectFromPiece = (type, field) => {
        setOrderOpen(true)
        onSelectSection(type, field)
    }
    // Al mover un módulo en la columna, la pieza lo sigue: se elige y se baja
    // hasta él (cuando ya se redibujó con el orden nuevo).
    const [scrollRequest, setScrollRequest] = useState(null)
    const moveTimer = useRef(null)
    useEffect(() => () => clearTimeout(moveTimer.current), [])
    const onModuleMoved = (type) => {
        onSelectSection(type)
        clearTimeout(moveTimer.current)
        moveTimer.current = setTimeout(() => setScrollRequest((prev) => ({ section: type, n: (prev?.n ?? 0) + 1 })), 250)
    }
    const getScale = () => {
        const r = cardRef.current?.getBoundingClientRect()
        return r ? r.width / cardRef.current.offsetWidth : 1
    }

    const toggleChip = (kind, chip, width) => {
        if (chipPop?.kind === kind) { setChipPop(null); return }
        const r = cardRef.current?.getBoundingClientRect()
        const c = chip.current?.getBoundingClientRect()
        if (!r || !c) return
        const scale = r.width / cardRef.current.offsetWidth
        const left = (c.left - r.left) / scale
        setChipPop({ kind, left: fitLeft(left - 8, width), top: (c.top - r.top) / scale, width: c.width / scale, height: c.height / scale })
    }
    const song = invitation?.cover?.song ?? null
    // Invitación en PDF: la canción (la misma cover.song) se elige desde el
    // PDF; el chip siempre está a la vista (no hay portada).
    const enPdf = esPdf(invitation)
    const seccionCancion = enPdf ? SECCION_PDF : 'cover'
    const setSong = (value) => {
        setInvitation((prev) => ({ ...prev, cover: { ...prev.cover, song: value } }))
        setSaved(false)
    }

    /* ── Dibujar ── */
    // Alto de la pieza a todo su largo (REMOTE_HEIGHT) mientras se dibuja.
    const [alturaPieza, setAlturaPieza] = useState(null)
    const completa = Boolean(dibujo?.completa)
    useEffect(() => { if (!completa) setAlturaPieza(null) }, [completa])
    // Trazo que entra elegido a Dibujar (desde Capas): se elige en cuanto la
    // pieza ya se pintó a todo su largo (avisa su alto).
    const selId = dibujo?.sel ? `${dibujo.sel.section}:${dibujo.sel.id}` : null
    useEffect(() => {
        if (!selId || !alturaPieza || dibujo?.pincel) return undefined
        const [section, id] = selId.split(':')
        const t = setTimeout(() => window.dispatchEvent(new CustomEvent('iattend-host-layer-select', { detail: { section, id, scroll: true } })), 150)
        return () => clearTimeout(t)
    }, [selId, Boolean(alturaPieza)])
    const capaRef = useRef(null)
    const trazoRef = useRef(null)
    const [trazo, setTrazo] = useState(null) // { pts en px de la pieza, w, h }
    const pincel = dibujo?.pincel ?? null
    const aLocal = (pts) => {
        const el = capaRef.current
        if (!el) return null
        const r = el.getBoundingClientRect()
        const s = r.width / (el.offsetWidth || r.width)
        return { pts: pts.map(([x, y]) => [(x - r.left) / s, (y - r.top) / s]), w: el.offsetWidth, h: el.offsetHeight }
    }
    const empezarTrazo = (e) => {
        if (!pincel || e.button !== 0) return
        e.preventDefault()
        e.stopPropagation()
        try { e.currentTarget.setPointerCapture?.(e.pointerId) } catch { /* puntero ya suelto */ }
        trazoRef.current = [[e.clientX, e.clientY]]
        setTrazo(aLocal(trazoRef.current))
    }
    const moverTrazo = (e) => {
        const pts = trazoRef.current
        if (!pts) return
        const u = pts[pts.length - 1]
        if (Math.hypot(e.clientX - u[0], e.clientY - u[1]) < 0.8) return
        trazoRef.current = [...pts, [e.clientX, e.clientY]]
        setTrazo(aLocal(trazoRef.current))
    }
    const terminarTrazo = () => {
        const pts = trazoRef.current
        trazoRef.current = null
        if (!pts || !pincel) { setTrazo(null); return }
        window.dispatchEvent(new CustomEvent('iattend-host-dibujo', { detail: { pts, pincel } }))
    }
    // El trazo en curso se queda pintado hasta que la pieza regresa el
    // guardado (cambian los elementos) para que no parpadee; con un tope.
    useEffect(() => {
        if (!trazo || trazoRef.current) return undefined
        const t = setTimeout(() => setTrazo(null), 700)
        return () => clearTimeout(t)
    }, [trazo])
    useEffect(() => { if (!trazoRef.current) setTrazo(null) }, [invitation?.decorations])
    // Dos dedos (zoom / mover el tablero, LienzoInmersivo): el trazo se descarta.
    useEffect(() => {
        const cancelar = () => { trazoRef.current = null; setTrazo(null) }
        window.addEventListener('iattend-dibujo-cancelar', cancelar)
        return () => window.removeEventListener('iattend-dibujo-cancelar', cancelar)
    }, [])

    return (
        <div className={styles.wrap}>
            {/* En la portada no hay orden que tocar: la columna no aparece. */}
            {/* Invitación en PDF: la capa "PDF" con sus elementos sueltos. */}
            {layersTarget && esPdf(invitation) && createPortal(
                <PdfLayers
                    invitation={invitation}
                    selected={selectedSection === SECCION_PDF}
                    onSelect={() => onSelectSection(SECCION_PDF)}
                    selectedLayer={selectedLayer}
                    setInvitation={setInvitation}
                    setSaved={setSaved}
                />,
                layersTarget,
            )}
            {layersTarget && !esPdf(invitation) && createPortal(
                <ModuleLayers
                    invitation={invitation}
                    selectedSection={selectedSection}
                    onSelect={(type, field) => onSelectSection(type, field ?? null)}
                    onOpenField={(field, section) => onFieldTool(field, { x: 0, y: 0, w: 0, h: 0 }, section)}
                    activeField={tool?.field ?? selectedField}
                    activeText={activeText}
                    selectedLayer={selectedLayer}
                    onMoved={onModuleMoved}
                    setInvitation={setInvitation}
                    setSaved={setSaved}
                />,
                layersTarget,
            )}
            {orderMounted && !layersTarget && (
                <ModuleOrder
                    invitation={invitation}
                    selectedSection={selectedSection}
                    onSelect={(type) => onSelectSection(type)}
                    onMoved={onModuleMoved}
                    setInvitation={setInvitation}
                    setSaved={setSaved}
                    getScale={getScale}
                    onUndo={onUndo}
                    canUndo={canUndo}
                    leaving={orderLeaving}
                    side={orderSide}
                    onSideChange={changeOrderSide}
                />
            )}
            {/* Fuera de la tarjeta (que recorta): flota sobre el teléfono. */}
            {tool?.side === 'over' && !fieldBar && (
                <div
                    className={styles.overPanel}
                    data-canvas-popover-trigger
                    style={{ ...FROST, borderRadius: 24, left: tool.rect.x + tool.rect.w / 2, top: tool.rect.y + tool.rect.h / 2, width: (tool.rect.w + OVER_BLEED * 2) * OVER_SCALE }}
                    onMouseDown={stopBoardPan}
                >
                    <DressImages large module={tool.field === 'gallery_images' ? 'gallery' : 'dresscode'} invitation={invitation} setInvitation={setInvitation} setSaved={setSaved} invitationID={invitationID} />
                </div>
            )}
            <div
                ref={cardRef}
                className={styles.card}
                data-tour="preview"
                data-movil={movil || undefined}
                data-dibujo={dibujo ? (pincel ? 'pincel' : 'seleccion') : undefined}
                style={completa && alturaPieza ? { height: alturaPieza } : undefined}
            >
                {/* Canción y color del tema son de la portada: solo con ella a la vista (en PDF, la canción siempre). */}
                {!dibujo && !acercado?.cerca && (enPdf || selectedSection === 'cover') && (
                <div className={styles.chips}>
                    <button
                        ref={songChipRef}
                        type="button"
                        className={styles.chip}
                        data-canvas-popover-trigger
                        onClick={() => {
                            onSelectSection(seccionCancion)
                            // Escritorio: la canción va en su barra arriba de la pieza.
                            if (onFieldBar) setTool((prev) => (prev?.field === 'song' ? null : { field: 'song', section: seccionCancion, rect: { x: 0, y: 0, w: 0, h: 0 }, side: 'left', left: 0 }))
                            else toggleChip('song', songChipRef, SONG_POPOVER_WIDTH)
                        }}
                    >
                        {song?.albumArt
                            ? <img className={styles.chipArt} src={song.albumArt} alt="" />
                            : <span className={styles.chipIcon}><Music size={13} /></span>}
                        <span className={styles.chipLabel}>{song?.name || t('build_editor.chip_song')}</span>
                    </button>
                    {/* Escritorio: el tema está en el riel (Paleta); sin chip. */}
                    {!onFieldBar && (
                        <button type="button" className={`${styles.chip} ${styles.chipRight}`} onClick={() => (onOpenTool ? onOpenTool('design') : onSelectSection('generals'))}>
                            <span className={styles.chipSwatch} style={{ background: themeColor }} />
                            <span className={styles.chipLabel}>{t('build_editor.chip_theme')}</span>
                        </button>
                    )}
                </div>
                )}

                {/* Popovers a la izquierda de su ancla (sin voltear; solo se ajustan
                    en vertical). La "T" y el chip mandan dónde está el ancla. */}
                {chipPop && (
                    <Popover
                        open
                        trigger={[]}
                        placement="leftTop"
                        autoAdjustOverflow={{ adjustX: 0, adjustY: 1 }}
                        arrow={false}
                        rootClassName={styles.frostRoot}
                        styles={{ container: FROST }}
                        content={(
                            <div onMouseDown={stopBoardPan}>{
                            // Misma canción que en General (cover.song) y el mismo
                            // buscador que Pop y Save the Date.
                            <div className={styles.songPanel}>
                                <span className={styles.panelTitle}>{t('build_generals.label_song')}</span>
                                <CancionPop song={song} onChange={setSong} carpeta={invitationID} />
                            </div>
                            }</div>
                        )}
                    >
                        <span className={styles.toolAnchor} style={{ left: chipPop.left, top: chipPop.top, width: chipPop.width, height: chipPop.height }} />
                    </Popover>
                )}

                {tool && tool.side !== 'over' && !isTextTool(tool.field) && !moduleTarget && !separatorTarget && !fieldBar && (
                    <Popover
                        open
                        trigger={[]}
                        placement={tool.side === 'left' ? 'leftTop' : tool.side === 'right' ? 'rightTop' : 'topLeft'}
                        autoAdjustOverflow={{ adjustX: 0, adjustY: 1 }}
                        arrow={false}
                        rootClassName={styles.frostRoot}
                        styles={{ container: FROST }}
                        content={<div onMouseDown={stopBoardPan}>{
                            tool.field.startsWith('dest_image:')
                                ? <MomentImage list={['destinations', 'cards']} invitation={invitation} index={Number(tool.field.split(':')[1])} setInvitation={setInvitation} setSaved={setSaved} invitationID={invitationID} />
                                : tool.field.startsWith('moment_address:')
                                ? <MomentAddress index={Number(tool.field.split(':')[1])} setInvitation={setInvitation} setSaved={setSaved} onDone={() => setTool(null)} />
                                : tool.field.startsWith('moment_image:')
                                ? <MomentImage invitation={invitation} index={Number(tool.field.split(':')[1])} setInvitation={setInvitation} setSaved={setSaved} invitationID={invitationID} />
                                : tool.field === 'cover_media'
                                ? <CoverMedia className={styles.mediaPanel} invitation={invitation} setInvitation={setInvitation} setSaved={setSaved} invitationID={invitationID} />
                                : tool.field === 'title'
                                ? <CoverTitleStyle invitation={invitation} setInvitation={setInvitation} setSaved={setSaved} />
                                : tool.field === 'quote_text'
                                ? <CoverTitleStyle target="quote" invitation={invitation} setInvitation={setInvitation} setSaved={setSaved} />
                                : tool.field === 'date'
                                ? <CoverDateStyle invitation={invitation} setInvitation={setInvitation} setSaved={setSaved} onPickColor={onDateColor} />
                                : (tool.field === 'background' && tool.section === 'quote') || tool.field === 'quote_image'
                                ? <QuoteBackground invitation={invitation} setInvitation={setInvitation} setSaved={setSaved} invitationID={invitationID} />
                                : tool.field === 'background'
                                    ? <ModuleBackground invitation={invitation} label={moduleKey(tool.section)} setInvitation={setInvitation} setSaved={setSaved} invitationID={invitationID} />
                                    : <ModuleSeparator invitation={invitation} label={moduleKey(tool.section)} setInvitation={setInvitation} setSaved={setSaved} invitationID={invitationID} />
                        }</div>}
                    >
                        <span
                            className={styles.toolAnchor}
                            style={tool.side === 'left' || tool.side === 'right'
                                ? { left: tool.left, top: tool.rect.y, width: tool.side === 'right' ? 1 : tool.rect.w, height: tool.rect.h }
                                : { left: tool.rect.x, top: tool.rect.y - 8, width: tool.rect.w, height: tool.rect.h }}
                        />
                    </Popover>
                )}

                <div className={`${styles.screen} scroll-invitation`}>
                    <ReactHost
                        config={invitation}
                        plan={esPdf(invitation) ? plan : null}
                        invitationID={invitationID}
                        editMode
                        editMovil={movil}
                        textBar={Boolean(onTextTool)}
                        selectedSection={selectedSection}
                        onSelectSection={selectFromPiece}
                        onFieldChange={onFieldChange}
                        scrollToSection={scrollToSection}
                        onSectionChange={onSectionChange}
                        textureOverride={textureOverride}
                        fontOverride={fontOverride}
                        activeLang={activeLang}
                        onReady={onHostReady}
                        deselectSignal={deselectSignal}
                        onFieldTool={onFieldTool}
                        onClearField={() => {
                            // Soltar el texto de la cita también cierra su "T".
                            setTool((prev) => (prev?.field === 'quote_text' ? null : prev))
                            onClearField?.()
                        }}
                        onPiecePointerDown={onPiecePointerDown}
                        scrollRequest={scrollRequest}
                        dibujo={dibujo ? (pincel ? 'pincel' : 'seleccion') : null}
                        completa={completa ? ALTO_PANTALLA : null}
                        pantalla={movil ? null : ALTO_PANTALLA}
                        cerca={acercado?.cerca ?? null}
                        onCercaZoom={acercado?.onZoom}
                        onCercaFase={acercado?.onFase}
                        onTablero={acercado?.onFuera}
                        onAltura={completa ? setAlturaPieza : undefined}
                        onDibujo={dibujo?.onDibujo}
                    />
                </div>
                {/* Dibujar con un pincel: esta capa toma el puntero (la pieza es un
                    iframe) y pinta el trazo en curso con el mismo SVG del Pop. */}
                {pincel && (
                    <div
                        ref={capaRef}
                        className={styles.capaDibujo}
                        data-borrador={pincel.brush === 'borrador' || undefined}
                        onPointerDown={empezarTrazo}
                        onPointerMove={moverTrazo}
                        onPointerUp={terminarTrazo}
                        onPointerCancel={() => { trazoRef.current = null; setTrazo(null) }}
                    >
                        {trazo && (
                            <span className={styles.trazoEnCurso} style={{ opacity: pincel.brush === 'borrador' ? 1 : pincel.opacity / 100 }}>
                                <TrazoSvg
                                    s={{ brush: pincel.brush, color: pincel.color, size: pincel.size, points: trazo.pts }}
                                    vbW={trazo.w}
                                    vbH={trazo.h}
                                    preview
                                />
                            </span>
                        )}
                    </div>
                )}
            </div>

            <span className={styles.caption} data-leyenda>{t('build_editor.canvas_caption')}</span>
        </div>
    )
}

// "Ver en vivo": cambia el lienzo por la pieza publicada dentro del teléfono.
export const LivePill = ({ on, onToggle }) => {
    const { t } = useTranslation()
    return (
        <button
            type="button"
            className={`${styles.livePill} ${on ? styles.livePillOn : ''}`}
            aria-pressed={on}
            data-tour="live-toggle"
            onClick={onToggle}
        >
            <span className={styles.liveDot} />
            {t('build_editor.live')}
        </button>
    )
}
