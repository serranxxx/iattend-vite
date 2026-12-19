import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { message } from 'antd'
import { ClipboardList, CloudUpload, FileText, Images, Link2, MousePointerClick, Palette, PenLine, Shapes, SlidersHorizontal, Ticket, WandSparkles } from 'lucide-react'
import ReactHost from '../../../../components/Host/ReactHost'
import { EditCanvas } from './EditCanvas'
import { EditorShell } from '../../../Editor/EditorShell'
import { EditorMovilShell } from '../../../Editor/EditorMovilShell'
import { useColorPopover } from '../../../Editor/useColorPopover'
import { ColorPopover } from '../../../Editor/ColorPopover'
import { usePanelColor } from '../../../Editor/usePanelColor'
import { copiaDeElemento, useElementClipboard } from '../../../Editor/useElementClipboard'
import { DesignPanel } from './ToolPanels'
import { PhotosPanel } from './PhotosPanel'
import { UploadsPanel } from './UploadsPanel'
import { ElementsPanel } from './LayerPanels'
import { SUGERIDOS, SUGERIDOS_PAPEL, ajustesDe } from '../../../Editor/figuras'
import { AiTextPanel } from './AiTextPanel'
import { WalletPanelInvitacion } from './WalletPanelInvitacion'
import { LinkPanelInvitacion } from './LinkPanelInvitacion'
import { InfoEventoPdf } from '../../Pdf/InfoEventoPdf'
import { PdfToolPanel } from '../../Pdf/PdfToolPanel'
import { BotonesPanel } from '../../Pdf/BotonesPanel'
import { PdfBar } from '../../Pdf/PdfBar'
import { ModoAvanzadoBar } from '../../Pdf/ModoAvanzadoBar'
import { esPdf, SECCION_PDF } from '../../Pdf/pdfInvitacion'
import { objetivoColor as objetivoEstiloPdf, tamMuestrario } from '../../Pdf/estiloPdf'
import { EscenaEstilo, MuestrarioCanvas } from '../../Pdf/MuestrarioCanvas'
import { PaletaDibujo } from '../../../SideEvents/Workspace/PaletaDibujo'
import { DibujoBar } from '../../../SideEvents/Workspace/SideBars'
import { invitationPalette } from './colorUtils'
import { ElementBar } from './ElementBar'
import { RecorteBar } from './RecorteBar'
import { EncuadreBar } from './EncuadreBar'
import { conEncuadre, leerRuta } from '../../../Editor/encuadre'
import { moverCapa } from '../../../Editor/moverCapa'
import { TextBar } from './TextBar'
import { ModuleBar } from './ModuleBar'
import { SeparatorBar } from './SeparatorBar'
import { EspacioBar } from './EspacioBar'
import { MomentBar } from './MomentBar'
import { PaletteBar } from './PaletteBar'
import { ImagesBar } from './ImagesBar'
import { LinkBar } from './LinkBar'
import { GiftCardBar } from './GiftCardBar'
import { DateBar } from './DateBar'
import { CoverMediaBar } from './CoverMediaBar'
import { SongBar } from './SongBar'
import { textStyleFor } from './textStyle'
import { addLayerItem, countStickers, MAX_STICKERS, stickerItem, uploadStickers } from './layerItems'

// Área de trabajo del editor en escritorio (handoff "Editor Workspace"):
// tablero de puntos con el riel de herramientas y su panel a la izquierda, la
// invitación editable al centro (EditCanvas) o dentro del teléfono en "Ver en
// vivo", el panel Secciones a la derecha y el dock abajo. En celular sigue el
// editor de antes (BuildMenu + BuildContent). Ver docs/editor-workspace.md.
// Con `movil` (celular, BuildPage): la misma lógica (herramientas, paneles,
// barras, color, Ver en vivo) en el cascarón del celular, EditorMovilShell,
// con el diseño del editor del Pop. Ver docs/editor-movil-invitacion.md.

// Herramientas del riel. Las que traen `Panel` ya funcionan; las demás llegan en las
// siguientes etapas (drag & drop de elementos y stickers, Lia, etc.).
// Riel de 4 (handoff "Panel lateral"): el panel lateral es para AGREGAR; lo
// que modifica lo elegido va en las barras de arriba de la pieza.
// `hidden`: paneles sin botón en el riel que abren las barras (Color, el
// o Elementos → Texto (Lia); los pickers de imagen abren Subidos en modo
// "elegir" (mediaRequest); `parent` es el
// botón del riel que se ve encendido mientras están abiertos.
// `grupo`: el riel los agrupa con su etiqueta (EditorShell): Diseño (cómo se
// ve), Recursos (lo que se agrega) y Gestión (cómo llega y el pase).
const TOOLS = [
    { id: 'design', icon: Palette, Panel: DesignPanel, grupo: 'diseno', enVivo: true },
    // Dibujar a mano sobre la pieza, igual que en un Pop (solo escritorio):
    // abre el modo dibujo a pantalla completa; cada trazo es un elemento
    // "Dibujo" de la sección donde empieza (decorations.<sección>).
    { id: 'draw', icon: PenLine, Panel: null, grupo: 'diseno' },
    // Solo con la invitación en PDF: botones con link encima del PDF, como
    // stickers (decorations.pdf, kind 'boton'). Pdf/BotonesPanel.jsx.
    { id: 'buttons', icon: MousePointerClick, Panel: BotonesPanel, soloPdf: true, grupo: 'diseno' },
    { id: 'elements', icon: Shapes, Panel: ElementsPanel, grupo: 'recursos' },
    { id: 'photos', icon: Images, Panel: PhotosPanel, grupo: 'recursos' },
    { id: 'uploads', icon: CloudUpload, Panel: UploadsPanel, grupo: 'recursos' },
    // Cómo llega por WhatsApp y qué imagen lleva el link (como en los Pops);
    // en PDF, también el nombre y la fecha del evento. LinkPanelInvitacion.jsx.
    // Solo PDF: todo lo del evento como texto (itinerario, familia, vestimenta,
    // regalos, hospedaje, avisos…) para Lia, el pase y el calendario. Pdf/InfoEventoPdf.jsx.
    { id: 'info', icon: ClipboardList, Panel: InfoEventoPdf, soloPdf: true, grupo: 'gestion' },
    { id: 'link', icon: Link2, Panel: LinkPanelInvitacion, grupo: 'gestion' },
    // Simulador del pase de Apple Wallet de los invitados (foto, título, lugar principal).
    { id: 'wallet', icon: Ticket, Panel: WalletPanelInvitacion, grupo: 'gestion' },
    // Invitación en PDF (docs/invitacion-pdf.md). No es una herramienta más del
    // diseño: lo reemplaza. Va al final, aparte ("¿Ya tienes diseño?"); con la
    // invitación ya en PDF es su base y pasa al principio (`herramientas`).
    { id: 'pdf', icon: FileText, Panel: PdfToolPanel, grupo: 'pdf' },
    { id: 'ai', icon: WandSparkles, Panel: AiTextPanel, hidden: true, parent: 'elements' },
]

// Bloques (no portada ni generales): al elegirlos sale su barra de fondo.
const BLOCKS = new Set(['greeting', 'family', 'quote', 'itinerary', 'dresscode', 'gifts', 'destinations', 'notices', 'gallery'])

export const EditorWorkspace = ({
    invitation, invitationID,
    // Plan de la invitación: "Ver en vivo" la enseña como la ve el invitado
    // (dock Pro, barra Lite…), también ya confirmada.
    plan,
    positionY, onSectionChange, activeLang, textureOverride, fontOverride, onHostReady,
    live, setLive, device, setDevice, onUndo, onRedo, canUndo, canRedo, onReplayTour,
    selectedSection, onSelectSection, onFieldChange, selectedField, onClearField, onCanvasBlur, deselectSignal,
    setInvitation, setSaved,
    // Celular: cascarón EditorMovilShell. `onBack` (salir), `headerDerecha`
    // (lo de la derecha del header: Publicar) y `estado` (debajo del header).
    movil = false, onBack, headerDerecha, estado,
}) => {
    const { t } = useTranslation()

    const [activeTool, setActiveTool] = useState('elements')
    // "Ver en vivo" → Sin confirmar / Confirmado (como en side events / Pop).
    const [vistaConfirmada, setVistaConfirmada] = useState(false)
    const [toolOpen, setToolOpen] = useState(false)
    const pickTool = (id) => {
        if (id === activeTool) { setToolOpen((o) => !o); return }
        setActiveTool(id)
        setToolOpen(true)
    }

    // Elemento suelto elegido en la pieza (REMOTE_LAYER_SELECT vía ReactHost):
    // su barra de propiedades va arriba del teléfono y su color se elige en el
    // panel "Color". Se cambia directo en invitation.decorations.
    const [selectedLayer, setSelectedLayer] = useState(null)
    const { colorField, colorPop, pickColor, closeColor } = useColorPopover()
    useEffect(() => {
        const onSel = (e) => setSelectedLayer(e.detail ?? null)
        window.addEventListener('iattend-layer-selection', onSel)
        return () => window.removeEventListener('iattend-layer-selection', onSel)
    }, [])
    // Entrar o salir de "Ver en vivo" cierra el color que estaba abierto.
    useEffect(() => { closeColor() }, [live])
    const selectedItem = selectedLayer && !live
        ? (invitation?.decorations?.[selectedLayer.section] ?? []).find((it) => it.id === selectedLayer.id) ?? null
        : null
    // `opts` ({ snapshot }) llega de los sliders: cambios en vivo sin llenar el deshacer.
    const patchItem = (patch, opts) => {
        if (!selectedLayer) return
        const { section, id } = selectedLayer
        setInvitation((prev) => ({
            ...prev,
            decorations: {
                ...(prev.decorations ?? {}),
                [section]: (prev.decorations?.[section] ?? []).map((it) => (it.id === id ? { ...it, ...patch } : it)),
            },
        }), opts)
        setSaved(false)
    }
    // Foto de una figura: se guarda con su proporción (`fotoAr`), que hace
    // exacto el encuadre; el recorte es el mismo de las demás fotos
    // (EncuadreBar + gestos en la pieza) en `decorations.<sección>.<i>.frames`.
    const proporcionDe = (url) => new Promise((ok) => {
        const im = new Image()
        im.onload = () => ok(im.naturalWidth ? Math.round((im.naturalHeight / im.naturalWidth) * 10000) / 10000 : null)
        im.onerror = () => ok(null)
        im.src = url
    })
    const patchElemento = (section, id, patch, opts) => {
        setInvitation((prev) => ({
            ...prev,
            decorations: { ...(prev.decorations ?? {}), [section]: (prev.decorations?.[section] ?? []).map((it) => (it.id === id ? { ...it, ...patch } : it)) },
        }), opts)
        setSaved(false)
    }
    const ponerFotoFigura = async (url) => {
        if (!selectedLayer) return
        const { section, id } = selectedLayer
        patchElemento(section, id, { foto: url, frame: null, fotoAr: null })
        const ar = await proporcionDe(url)
        if (ar) setInvitation((prev) => ({
            ...prev,
            decorations: { ...(prev.decorations ?? {}), [section]: (prev.decorations?.[section] ?? []).map((it) => (it.id === id && it.foto === url ? { ...it, fotoAr: ar } : it)) },
        }), { snapshot: false })
    }
    const encuadrarFigura = async () => {
        if (!selectedLayer || !selectedItem?.foto) return
        const { section, id } = selectedLayer
        const i = (invitation?.decorations?.[section] ?? []).findIndex((it) => it.id === id)
        if (i < 0) return
        const src = selectedItem.foto
        if (!selectedItem.fotoAr) {
            const ar = await proporcionDe(src)
            if (ar) patchElemento(section, id, { fotoAr: ar }, { snapshot: false })
        }
        encuadrar({ path: `decorations.${section}.${i}.frames`, src })
    }
    // Capas del elemento elegido (al frente, subir, bajar, detrás).
    const listaElegida = invitation?.decorations?.[selectedLayer?.section] ?? []
    const puedeCapa = (a) => moverCapa(listaElegida, selectedLayer?.id, a) !== listaElegida
    const cambiarCapa = (a) => {
        if (!selectedLayer || !puedeCapa(a)) return
        const { section, id } = selectedLayer
        setInvitation((prev) => ({ ...prev, decorations: { ...(prev.decorations ?? {}), [section]: moverCapa(prev.decorations?.[section] ?? [], id, a) } }))
        setSaved(false)
    }
    // Recortar la foto elegida: se entra con el botón de su barra o con doble
    // clic en la pieza (REMOTE_RECORTE); elegir otra cosa termina.
    const [recorteId, setRecorteId] = useState(null)
    const recortando = Boolean(selectedItem?.kind === 'sticker' && !selectedItem.locked && recorteId === selectedItem.id)
    const recortar = (id) => {
        setRecorteId(id)
        window.dispatchEvent(new CustomEvent('iattend-host-recorte', { detail: { id } }))
    }
    useEffect(() => {
        const onPieza = (e) => setRecorteId(e.detail?.id ?? null)
        window.addEventListener('iattend-layer-recorte', onPieza)
        return () => window.removeEventListener('iattend-layer-recorte', onPieza)
    }, [])
    useEffect(() => {
        if (!recortando) return
        const onKey = (e) => {
            if (e.key !== 'Escape' && e.key !== 'Enter') return
            e.preventDefault()
            recortar(null)
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [recortando])
    // Recortar una foto de la invitación que no cambia de forma (separador,
    // Cita, fondo, dresscode, galería, momento, destino, portada): { path, src }.
    // La pieza pone los gestos (EncuadreActivo de events) y manda cada cambio;
    // aquí se guarda en `frames` (Editor/encuadre.js). Listo, Enter o tocar
    // fuera guardan; Esc cancela (regresa el encuadre con que se abrió).
    const [encuadre, setEncuadre] = useState(null)
    const encuadreInicial = useRef(null)
    const encuadrar = (obj) => {
        if (obj) encuadreInicial.current = { ...obj, e: leerRuta(invitation, obj.path)?.[obj.src] ?? null }
        setEncuadre(obj)
        window.dispatchEvent(new CustomEvent('iattend-host-encuadre', { detail: obj }))
    }
    const cancelarEncuadre = () => {
        const ini = encuadreInicial.current
        if (ini) {
            const e = ini.e && { z: ini.e.z ?? 1, x: ini.e.x ?? 50, y: ini.e.y ?? 50 }
            setInvitation((prev) => (JSON.stringify(leerRuta(prev, ini.path)?.[ini.src] ?? null) === JSON.stringify(ini.e) ? prev : conEncuadre(prev, ini.path, ini.src, e)), { snapshot: true })
        }
        encuadrar(null)
    }
    const cancelarRef = useRef(cancelarEncuadre)
    useEffect(() => { cancelarRef.current = cancelarEncuadre })
    const cambiarEncuadre = (e, inicio) => {
        if (!encuadre) return
        setInvitation((prev) => conEncuadre(prev, encuadre.path, encuadre.src, e), { snapshot: inicio !== false })
        setSaved(false)
    }
    useEffect(() => {
        const onCambio = (ev) => {
            const d = ev.detail
            if (!d?.path || !d?.src) return
            setInvitation((prev) => conEncuadre(prev, d.path, d.src, d.e), { snapshot: Boolean(d.inicio) })
            setSaved(false)
        }
        const onFin = (ev) => (ev.detail?.cancelar ? cancelarRef.current() : encuadrar(null))
        window.addEventListener('iattend-encuadre', onCambio)
        window.addEventListener('iattend-encuadre-fin', onFin)
        return () => {
            window.removeEventListener('iattend-encuadre', onCambio)
            window.removeEventListener('iattend-encuadre-fin', onFin)
        }
    }, [])
    // Ver en vivo, elegir otra cosa o soltar la selección terminan.
    useEffect(() => { if (encuadre) encuadrar(null) }, [live, selectedSection, selectedField, deselectSignal])
    useEffect(() => {
        if (!encuadre) return
        const onKey = (e) => {
            if (e.key !== 'Escape' && e.key !== 'Enter') return
            e.preventDefault()
            if (e.key === 'Escape') cancelarEncuadre()
            else encuadrar(null)
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [encuadre])
    // ⌘C / ⌘X / ⌘V del elemento elegido (useElementClipboard, el de todos los
    // editores): se pega en el módulo elegido ahora (en la pieza o en Capas).
    const quitarElegido = () => {
        const { section, id } = selectedLayer
        setInvitation((prev) => ({ ...prev, decorations: { ...(prev.decorations ?? {}), [section]: (prev.decorations?.[section] ?? []).filter((it) => it.id !== id) } }))
        setSaved(false)
        setSelectedLayer(null)
    }
    const pegarEn = (destino, copias) => {
        setInvitation((prev) => ({ ...prev, decorations: { ...(prev.decorations ?? {}), [destino]: [...(prev.decorations?.[destino] ?? []), ...copias] } }))
        setSaved(false)
        // Se elige en la pieza cuando ya llegó con la invitación nueva.
        setTimeout(() => window.dispatchEvent(new CustomEvent('iattend-host-layer-select', { detail: { section: destino, id: copias[0].id } })), 250)
    }
    // Bloquear, duplicar y eliminar, al final de la barra del elemento.
    const accionesElemento = selectedItem ? {
        onCandado: () => patchItem({ locked: !selectedItem.locked }),
        onDuplicar: () => pegarEn(selectedLayer.section, [{ ...copiaDeElemento(selectedItem, true), locked: false }]),
        onEliminar: () => { quitarElegido(); onCanvasBlur?.() },
    } : null
    useElementClipboard({
        enabled: !live,
        copy: () => (selectedItem ? { items: [selectedItem], section: selectedLayer.section } : null),
        cut: quitarElegido,
        paste: (clip) => {
            const destino = selectedSection === 'cover' || BLOCKS.has(selectedSection) ? selectedSection : clip.section
            if (!destino) return
            // Un PNG de un Pop no trae `kind`: en la invitación es un sticker.
            const copias = clip.items.map((it, i) => ({ kind: 'sticker', ...copiaDeElemento(it, destino === clip.section, i) }))
            pegarEn(destino, copias)
        },
    })

    // Ícono de un momento (tocar su ícono en la pieza): { index }.
    // Abre Elementos en la categoría Íconos (ahí están también los del itinerario).
    const [iconRequest, setIconRequest] = useState(null)
    const openIconPanel = (index) => {
        setIconRequest({ index, n: Date.now() })
        setActiveTool('elements')
        setToolOpen(true)
    }
    // Al cerrar el panel o cambiar de herramienta, se suelta.
    useEffect(() => {
        if (!toolOpen || activeTool !== 'elements') setIconRequest(null)
    }, [toolOpen, activeTool])

    // Lia en la barra de texto: lee el texto elegido y lo reemplaza con
    // onFieldChange (el mismo camino que escribir encima, con su idioma).
    const liaFor = () => {
        const path = activeText === 'cover' ? 'cover.title.text.value'
            : activeText === 'quote' ? 'quote.text.font.value'
            : activeText === 'field' ? textField?.path : null
        if (!path || !onFieldChange) return null
        const current = path.split('.').reduce((o, k) => o?.[k], invitation)
        return {
            invitationID,
            lang: activeLang,
            current: typeof current === 'string' ? current : '',
            kind: activeText === 'cover' || textField?.kind === 'title' ? 'title' : 'body',
            onApply: (text) => onFieldChange(path, text),
        }
    }

    // Color (handoff 5.1): popover anclado al botón de la barra que lo pidió.
    // Las barras llaman pickColor(campo) sin evento, así que el ancla es el
    // último botón que se presionó (se guarda en pointerdown).

    // Texto elegido (título de la portada / texto de la Cita): barra de texto
    // arriba de la pieza en vez del popover (EditCanvas → onTextTool).
    const [textTarget, setTextTarget] = useState(null)
    // Texto de un bloque elegido en la pieza ({ path, kind } por REMOTE_TEXT_FIELD).
    const [textField, setTextField] = useState(null)
    useEffect(() => {
        const onField = (e) => setTextField(e.detail ?? null)
        window.addEventListener('iattend-text-field', onField)
        return () => window.removeEventListener('iattend-text-field', onField)
    }, [])
    // Candado: cerrado = los cambios van a todos los títulos / cuerpos.
    const [textLocked, setTextLocked] = useState(() => localStorage.getItem('iattend_text_lock') !== 'open')
    const toggleTextLock = () => setTextLocked((v) => {
        localStorage.setItem('iattend_text_lock', v ? 'open' : 'closed')
        return !v
    })
    const activeText = textTarget ?? (textField && !live ? 'field' : null)
    // Texto suelto (`kind: 'text'`): la misma barra de texto, con su estilo en
    // el elemento: `font`, `color`, `fs` (letra en % del ancho de la pieza; en
    // la barra, px a 390), `tx` (negrita, cursiva… y alineación); la
    // transparencia es la del elemento (ElementBar).
    const tsElemento = selectedItem?.kind === 'text' ? (() => {
        const it = selectedItem
        const factor = { title: 0.16, subtitle: 0.1, body: 0.06 }[it.variant ?? 'body'] ?? 0.06
        const fs = it.fs ?? it.w * factor
        const fuentes = invitation?.generals?.fonts
        const tx = it.tx ?? {}
        return {
            font: {
                ...tx,
                typeFace: it.font ?? (it.variant === 'title' ? fuentes?.titles?.typeFace ?? fuentes?.body?.typeFace : fuentes?.body?.typeFace),
                size: Math.round(fs * 3.9),
                color: it.color || invitation?.generals?.colors?.accent,
                weight: tx.weight ?? (it.variant === 'title' ? 600 : it.variant === 'subtitle' ? 500 : 400),
            },
            setFont: (patch, opts) => {
                const { typeFace, size, color, ...resto } = patch
                patchItem({
                    ...(typeFace !== undefined ? { font: typeFace } : {}),
                    ...(size !== undefined ? { fs: size / 3.9 } : {}),
                    ...(color !== undefined ? { color } : {}),
                    ...(Object.keys(resto).length ? { tx: { ...(it.tx ?? {}), ...resto } } : {}),
                }, opts)
            },
            align: tx.align ?? 'center',
            setAlign: (align) => patchItem({ tx: { ...(it.tx ?? {}), align } }),
            maxSize: 120,
            minSize: 8,
            showSize: true,
            showColor: true,
            sinOpacidad: true,
        }
    })() : null
    // Textos que siempre llevan su propio estilo (sin candado): el nombre de
    // la Mesa de regalos (sobre, caja, cartera, lluvia), que no es ni título
    // ni cuerpo de un bloque.
    const textoPropio = activeText === 'field' && ['gifts.names'].includes(textField?.path)
    const ts = textStyleFor({ target: activeText, field: textField, locked: textLocked && !textoPropio, invitation, setInvitation, setSaved })

    // Fondo de un bloque: la barra de fondo sale al elegir el bloque en la
    // pieza (o con su brocha / "Cambiar fondo"); se va al tocar el tablero.
    const [toolModule, setToolModule] = useState(null)
    const [pieceModule, setPieceModule] = useState(null)
    const moduleTarget = toolModule ?? pieceModule
    // Invitación en PDF: la pieza es el PDF y su única capa es "PDF"; elegirla
    // enseña su barra (PdfBar). El riel sigue igual. Ver docs/invitacion-pdf.md.
    const enPdf = esPdf(invitation)
    const [pdfElegido, setPdfElegido] = useState(false)
    // Al cambiar a PDF (Mi PDF) queda elegido, con su barra a la vista.
    useEffect(() => { setPdfElegido(enPdf) }, [enPdf])
    // Herramientas del riel: Botones solo con la invitación en PDF; Pase
    // digital no va en Paperless (ese plan no tiene pases para los invitados).
    const sinPase = plan === 'paperless'
    const disponibles = TOOLS.filter((x) => (!x.soloPdf || enPdf) && !(sinPase && x.id === 'wallet'))
    const herramientas = enPdf
        ? [{ ...disponibles.find((x) => x.id === 'pdf'), grupo: 'diseno', nombre: 'pdf_activo' }, ...disponibles.filter((x) => x.id !== 'pdf')]
        : disponibles
    useEffect(() => { if (!enPdf && activeTool === 'buttons') setActiveTool('elements') }, [enPdf, activeTool])
    useEffect(() => { if (sinPase && activeTool === 'wallet') setActiveTool('elements') }, [sinPase, activeTool])
    const seccionPieza = enPdf ? (pdfElegido ? SECCION_PDF : null) : selectedSection
    const selectFromPiece = (type, field) => {
        // Invitación en PDF: tocar CONFIRMAR / el dock en la pieza abre la
        // Personalización avanzada (Diseño), en la sección del dock.
        if (type === 'estilo-pdf') {
            if (movil) return
            setActiveTool('design')
            setToolOpen(true)
            abrirEstilo(true)
            setTabEstilo('dock')
            setFilaEstilo(null)
            return
        }
        setPdfElegido(type === SECCION_PDF)
        setPieceModule(BLOCKS.has(type) ? type : null)
        onSelectSection?.(type, field)
    }

    /* ── Dibujar (la misma herramienta de un Pop, SideWorkspace) ──
       El pincel se recuerda en la sesión del editor. Siempre a pantalla
       completa (EditorShell `inmersivo`): la pieza a todo su largo, la paleta a
       la derecha (PaletaDibujo) y la barra arriba (DibujoBar). Los trazos los
       ancla la pieza a su sección (EditCanvas `dibujo` → REMOTE_DIBUJO).
       `trazos`: lo dibujado (o borrado) en esta sesión, para "Borrar todo". */
    const [pincel, setPincel] = useState({ brush: 'pluma', color: '#FFFFFF', size: 8, opacity: 100 })
    const [trazos, setTrazos] = useState([])
    const modoDibujo = !movil && !live && toolOpen && activeTool === 'draw'
    // Diseño → Edición avanzada (PDF): siempre empieza cerrada; al abrirla y
    // mientras se ve (panel Diseño o su selector de color), el centro enseña
    // el muestrario (el dock para usarlo) en lugar de la pieza.
    const [estiloAbierto, setEstiloAbierto] = useState(false)
    // Abrirlo no cambia nada de la invitación: sin configurar, todo se ve como siempre.
    const abrirEstilo = (v) => setEstiloAbierto(v)
    // Pestaña (sección) y fila abiertas del panel: tocar la vista previa las cambia.
    const [tabEstilo, setTabEstilo] = useState('dock')
    const [filaEstilo, setFilaEstilo] = useState(null)
    const elegirTabEstilo = (sec) => { setTabEstilo(sec); setFilaEstilo(null) }
    // Lo que se está editando (botón, dock, pases, lia, confirmar): el dock
    // del centro abre esa página. Con el selector de color abierto, la de su campo.
    const paginaMuestra = colorPop && colorField?.startsWith('pdf:') && !colorField.startsWith('pdf:palette.') ? colorField.slice(4).split('.')[0] : tabEstilo
    // El dock se monta la primera vez que se entra y se queda (así la salida y
    // las siguientes entradas se animan sin recargarlo).
    const [muestrarioMontado, setMuestrarioMontado] = useState(false)
    const muestrario = enPdf && !movil && !live && estiloAbierto
        && ((toolOpen && activeTool === 'design') || (Boolean(colorPop) && Boolean(colorField?.startsWith('pdf:'))))
    useEffect(() => { if (muestrario) setMuestrarioMontado(true) }, [muestrario])
    // La escena animada (pieza ↔ dock) solo en el PDF de escritorio, una vez
    // que se entró, y sin dibujar (dibujando, la pieza crece a todo su largo).
    const escenaEstilo = enPdf && !movil && !live && !modoDibujo && muestrarioMontado
    const [pincelActivo, setPincelActivo] = useState(true)
    const [seleccionando, setSeleccionando] = useState(false)
    // Elegido en Capas (un trazo): abre Dibujar con la pluma de selección.
    const selAlEntrar = useRef(null)
    // { section, id } del trazo que llega elegido (va con las propiedades de
    // la pieza: al entrar, la pieza se vuelve a cargar en el tablero inmersivo).
    const [selDibujo, setSelDibujo] = useState(null)
    useEffect(() => {
        if (!modoDibujo) {
            // Al salir, ningún trazo queda elegido.
            setSelDibujo(null)
            if (selectedLayer) { setSelectedLayer(null); onCanvasBlur?.() }
            return
        }
        setPincelActivo(true)
        setSeleccionando(Boolean(selAlEntrar.current))
        setSelDibujo(selAlEntrar.current)
        selAlEntrar.current = null
        setPieceModule(null)
        setTextField(null)
        setPdfElegido(false)
    }, [modoDibujo])
    useEffect(() => {
        const abrir = (e) => {
            if (movil || live) return
            selAlEntrar.current = e.detail ?? null
            setActiveTool('draw')
            setToolOpen(true)
        }
        window.addEventListener('iattend-abrir-dibujo', abrir)
        return () => window.removeEventListener('iattend-abrir-dibujo', abrir)
    }, [movil, live])
    const tomarPincel = () => { setPincelActivo(true); setSeleccionando(false) }
    // Un trazo guardado por la pieza: sus secciones cambiadas, un paso de deshacer.
    const onDibujo = ({ cambios, tipo, id, section }) => {
        setInvitation((prev) => ({ ...prev, decorations: { ...(prev.decorations ?? {}), ...cambios } }))
        setSaved(false)
        setTrazos((x) => [...x, { tipo, id, section }])
    }
    const deshacerTrazo = () => { onUndo?.(); setTrazos((x) => x.slice(0, -1)) }
    const borrarTodo = () => {
        const mios = trazos.filter((x) => x.id && x.section)
        if (mios.length) {
            setInvitation((prev) => {
                const decor = { ...(prev.decorations ?? {}) }
                for (const { id, section } of mios) decor[section] = (decor[section] ?? []).filter((it) => it.id !== id)
                return { ...prev, decorations: decor }
            })
            setSaved(false)
        }
        setTrazos([])
    }
    // Atajos del modo dibujo: P pluma, E borrador, V selección, Esc = Listo
    // (con un trazo elegido, lo suelta). ⌘/Ctrl Z ya deshace en todo el editor.
    useEffect(() => {
        if (!modoDibujo) return
        const onKey = (e) => {
            const el = e.target
            if (el?.tagName === 'INPUT' || el?.tagName === 'TEXTAREA' || el?.isContentEditable) return
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) setTrazos((x) => x.slice(0, -1))
            else if (e.metaKey || e.ctrlKey || e.altKey) return
            else if (e.key.toLowerCase() === 'p') { setPincel((x) => ({ ...x, brush: 'pluma' })); tomarPincel() }
            else if (e.key.toLowerCase() === 'e') { setPincel((x) => ({ ...x, brush: 'borrador' })); tomarPincel() }
            else if (e.key.toLowerCase() === 'v') { setSeleccionando(true); setPincelActivo(true) }
            else if (e.key === 'Escape') {
                if (selectedLayer) onCanvasBlur?.()
                else setToolOpen(false)
            }
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [modoDibujo, selectedLayer])
    // Trazo elegido con la pluma de selección: la paleta enseña Eliminar.
    const trazoElegido = modoDibujo && seleccionando && selectedItem?.kind === 'dibujo' ? selectedLayer : null
    const eliminarTrazo = trazoElegido ? () => {
        setInvitation((prev) => ({
            ...prev,
            decorations: { ...(prev.decorations ?? {}), [trazoElegido.section]: (prev.decorations?.[trazoElegido.section] ?? []).filter((it) => it.id !== trazoElegido.id) },
        }))
        setSaved(false)
        setSelectedLayer(null)
    } : undefined
    const dibujoPieza = modoDibujo ? {
        pincel: pincelActivo && !seleccionando ? pincel : null,
        completa: true,
        sel: selDibujo,
        onDibujo,
    } : null
    const moduleLabel = moduleTarget === 'family' ? 'people' : moduleTarget
    const moduleBg = moduleTarget ? invitation?.[moduleLabel]?.dynamic_background : null
    const quoteImageOn = moduleTarget === 'quote' && Boolean(invitation?.quote?.image?.active)
    const setModuleColor = (c, o) => {
        setInvitation((prev) => {
            const cur = prev[moduleLabel]
            const none = c === 'transparent'
            return {
                ...prev,
                [moduleLabel]: {
                    ...cur,
                    dynamic_background: { ...cur.dynamic_background, active: !none, ...(none ? {} : { custom_color: c }) },
                    // Cita: color o imagen, no los dos.
                    ...(moduleLabel === 'quote' && !none ? { image: { ...cur.image, active: false } } : {}),
                },
            }
        }, o)
        setSaved(false)
    }

    // Separador de un bloque: barra del separador.
    const [separatorTarget, setSeparatorTarget] = useState(null)
    // Barra de un campo: imagen / dirección de un momento, imagen de un
    // destino ("moment_address:2") o la paleta del dresscode ("dress_colors").
    const [fieldBar, setFieldBar] = useState(null)
    // Donde EditCanvas pinta el panel Capas (a la derecha del área de trabajo).
    const [layersEl, setLayersEl] = useState(null)
    // Paleta del dresscode: el color elegido en su barra (se pinta en "Color").
    const [dressIndex, setDressIndex] = useState(null)
    const dressColors = invitation?.dresscode?.colors ?? []
    const setDressColors = (next, o) => {
        setInvitation((prev) => ({ ...prev, dresscode: { ...prev.dresscode, colors: next } }), o)
        setSaved(false)
    }
    useEffect(() => { if (fieldBar !== 'dress_colors') setDressIndex(null) }, [fieldBar])
    const sepLabel = separatorTarget === 'family' ? 'people' : separatorTarget
    const setSeparatorColor = (c, o) => {
        setInvitation((prev) => ({
            ...prev,
            [sepLabel]: { ...prev[sepLabel], dynamic_separator: { ...prev[sepLabel].dynamic_separator, color: c === 'transparent' ? null : c } },
        }), o)
        setSaved(false)
    }

    // A qué se le pone color en el panel "Color": el texto (si su barra está
    // abierta y se pidió ahí), el fondo del bloque o el elemento elegido.
    const colorTarget = modoDibujo && colorField === 'draw'
        ? {
            // Color del pincel: selector estilo iOS con opacidad, hacia el
            // centro (la paleta está a la derecha), como en un Pop.
            ios: true,
            value: pincel.color,
            allowNone: false,
            onPick: (c) => setPincel((x) => ({ ...x, color: c })),
            opacity: pincel.opacity,
            onOpacity: (v) => setPincel((x) => ({ ...x, opacity: v })),
            opacidadMin: 10,
            placement: 'left',
            anclarA: '[data-paleta-dibujo]',
        }
        // Diseño → Edición avanzada de la invitación en PDF (`pdf:<grupo>.<campo>`).
        : enPdf && colorField?.startsWith('pdf:')
        ? objetivoEstiloPdf({
            ruta: colorField.slice(4),
            invitation,
            plan,
            setInvitation,
            setSaved,
            cerrar: closeColor,
            label: colorField.startsWith('pdf:palette.')
                ? `${t('pdf_estilo.paleta')} · ${t(`pdf_estilo.rol_${colorField.slice(12)}`)}`
                : `${t(`pdf_estilo.sec_${colorField.slice(4).split('.')[0]}`)} · ${t(`pdf_estilo.slot_${colorField.slice(4).replace('.', '_')}`)}`,
        })
        : fieldBar === 'dress_colors' && colorField === 'dress' && dressIndex != null && dressColors[dressIndex]
        ? {
            label: t('build_editor.dress_color'),
            value: dressColors[dressIndex],
            allowNone: false,
            onPick: (c, o) => setDressColors(dressColors.map((x, i) => (i === dressIndex ? c : x)), o),
        }
        : fieldBar === 'cover_media' && colorField === 'cover_shadow'
        ? {
            label: t('build_cover.fx_color'),
            value: invitation?.cover?.image?.shadow_settings?.color,
            allowNone: false,
            onPick: (c, o) => {
                setInvitation((prev) => ({
                    ...prev,
                    cover: { ...prev.cover, image: { ...prev.cover.image, shadow_settings: { ...(prev.cover.image?.shadow_settings ?? {}), color: c } } },
                }), o)
                setSaved(false)
            },
        }
        : colorField === 'date'
        ? {
            label: t('build_cover.section_date'),
            value: invitation?.cover?.date?.color ?? invitation?.cover?.title?.text?.color,
            allowNone: false,
            onPick: (c, o) => {
                setInvitation((prev) => ({ ...prev, cover: { ...prev.cover, date: { ...prev.cover.date, color: c } } }), o)
                setSaved(false)
            },
        }
        : moduleTarget === 'quote' && colorField === 'shadow'
        ? {
            label: t('build_cover.fx_color'),
            value: invitation?.quote?.image?.shadow_settings?.color,
            allowNone: false,
            onPick: (c, o) => {
                setInvitation((prev) => ({
                    ...prev,
                    quote: { ...prev.quote, image: { ...prev.quote.image, shadow_settings: { ...(prev.quote.image?.shadow_settings ?? {}), color: c } } },
                }), o)
                setSaved(false)
            },
        }
        : separatorTarget && colorField === 'separator'
        ? {
            label: t('build_editor.sep_color'),
            value: invitation?.[sepLabel]?.dynamic_separator?.color || invitation?.generals?.colors?.accent,
            // "Sin color" = el de textos del tema.
            allowNone: true,
            onPick: setSeparatorColor,
        }
        : moduleTarget && colorField === 'module'
        ? {
            label: t('build_editor.bg_color_label'),
            value: moduleBg?.active && !quoteImageOn ? (moduleBg.custom_color || invitation?.generals?.colors?.secondary) : 'transparent',
            allowNone: true,
            onPick: setModuleColor,
        }
        : ts && colorField === 'text'
        ? { label: t('build_editor.tb_text_color'), value: ts.font?.color, allowNone: false, onPick: (c, o) => ts.setFont({ color: c }, o) }
        : selectedItem
            ? (() => {
                // Botón (PDF): fondo, texto y borde, cada uno con su color.
                const boton = selectedItem.kind === 'boton'
                const figura = selectedItem.kind === 'figura'
                const field = colorField === 'stroke' && (selectedItem.kind === 'shape' || boton) ? 'stroke'
                    : colorField === 'bg' && boton ? 'bg'
                    : figura && (colorField === 'line' || colorField === 'colorSello') ? colorField : 'color'
                if (figura) {
                    const aj = ajustesDe(selectedItem)
                    return {
                        label: t(field === 'line' ? 'figuras.linea' : field === 'colorSello' ? 'figuras.color_sello' : 'build_menu.color'),
                        value: aj[field],
                        allowNone: false,
                        paleta: field === 'color' ? (aj.f.papel ? SUGERIDOS_PAPEL : SUGERIDOS) : undefined,
                        onPick: (c, o) => patchItem({ [field]: c }, o),
                    }
                }
                return {
                    label: t(field === 'stroke' ? (boton ? 'build_editor.btn_border_color' : 'build_editor.eb_stroke_color')
                        : field === 'bg' ? 'build_editor.btn_bg_color'
                        : boton ? 'build_editor.btn_text_color'
                        : selectedItem.kind === 'shape' ? 'build_editor.eb_fill' : 'build_menu.color'),
                    value: selectedItem[field],
                    allowNone: (field === 'color' && selectedItem.kind === 'shape') || (boton && field === 'stroke'),
                    onPick: (c, o) => patchItem(field === 'stroke'
                        ? (boton && (!c || c === 'transparent')
                            ? { stroke: null, strokeWidth: 0 }
                            : { stroke: c, strokeWidth: (selectedItem.strokeWidth ?? 0) > 0 ? selectedItem.strokeWidth : 2 })
                        : { [field]: c }, o),
                }
            })()
            : null

    // Banco de imágenes y videos: los pickers de la pieza (StorageImages)
    // abren el panel "Imágenes" con su pedido en vez de su dropdown. El pedido
    // se suelta al cerrar el panel o cambiar de herramienta.
    const [mediaRequest, setMediaRequest] = useState(null)
    const mediaSider = useMemo(() => ({
        open: (request) => {
            setMediaRequest({ ...request, n: Date.now() })
            window.dispatchEvent(new Event('iattend-close-popovers'))
            setActiveTool('uploads')
            setToolOpen(true)
        },
    }), [])
    useEffect(() => {
        if (!toolOpen || activeTool !== 'uploads') setMediaRequest(null)
    }, [toolOpen, activeTool])
    // La foto de una figura se sigue eligiendo hasta cambiar de elemento o de ajuste.
    const soltarPersistente = () => setMediaRequest((r) => (r?.persistente ? null : r))
    useEffect(() => { soltarPersistente() }, [selectedLayer?.id, fieldBar])

    // ⌘V con una imagen (en el editor o dentro de la pieza, que manda el
    // archivo): se sube y entra como sticker a la sección que se ve.
    const invitationRef = useRef(invitation)
    useEffect(() => { invitationRef.current = invitation }, [invitation])
    useEffect(() => {
        if (live) return
        const pasteSticker = async (file, section = null) => {
            if (countStickers(invitationRef.current) >= MAX_STICKERS) {
                message.warning(t('build_editor.st_full'))
                return
            }
            const key = 'paste-sticker'
            message.loading({ content: t('build_editor.st_uploading'), key, duration: 0 })
            try {
                const [url] = await uploadStickers([file], invitationID)
                if (url) addLayerItem(stickerItem(url), section)
                message.destroy(key)
            } catch (err) {
                console.error(err)
                message.error({ content: t('build_editor.st_error'), key })
            }
        }
        const onPaste = (e) => {
            const target = e.target
            if (target?.isContentEditable || target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA') return
            const file = Array.from(e.clipboardData?.files ?? []).find((f) => f.type.startsWith('image/'))
            if (!file) return
            e.preventDefault()
            pasteSticker(file)
        }
        const onPiecePaste = (e) => pasteSticker(e.detail.file, e.detail.section ?? null)
        document.addEventListener('paste', onPaste)
        window.addEventListener('iattend-layer-paste', onPiecePaste)
        return () => {
            document.removeEventListener('paste', onPaste)
            window.removeEventListener('iattend-layer-paste', onPiecePaste)
        }
    }, [live, invitationID])

    // Barra contextual de lo elegido (una a la vez). Prioridad: elemento >
    // texto > campo (momento, paleta, fecha…) > separador > fondo del bloque.
    // Un trazo (Dibujar) solo se edita dentro de Dibujar: fuera, sin su barra.
    // Espacio en blanco elegido (zona `espacio_<sección>` de la pieza): su alto.
    const espacioTarget = !enPdf && typeof selectedSection === 'string' && selectedSection.startsWith('espacio_') ? selectedSection.slice(8) : null
    const elementoConBarra = selectedItem && !(selectedItem.kind === 'dibujo' && !modoDibujo) ? selectedItem : null
    // En PDF: un elemento elegido lleva su barra (ElementBar); si no, la del PDF.
    // (y la canción, que se elige con el chip de la pieza, lleva la suya).
    const barraPdf = enPdf && !elementoConBarra && fieldBar !== 'song'
    const bar = live ? null
        // Edición avanzada del PDF: el centro es el dock; arriba, "Modo avanzado" y Salir.
        : muestrario ? <ModoAvanzadoBar onSalir={() => abrirEstilo(false)} />
        : modoDibujo ? <DibujoBar trazos={trazos.length} onBorrarTodo={borrarTodo} onListo={() => setToolOpen(false)} />
        : barraPdf ? (pdfElegido ? <PdfBar invitation={invitation} invitationID={invitationID} setInvitation={setInvitation} setSaved={setSaved} /> : null)
        : encuadre ? <EncuadreBar invitation={invitation} objetivo={encuadre} onCambio={cambiarEncuadre} onListo={() => encuadrar(null)} />
        : recortando && !modoDibujo ? <RecorteBar item={selectedItem} onPatch={patchItem} onListo={() => recortar(null)} />
        : elementoConBarra ? (
        <ElementBar
            item={elementoConBarra}
            accent={invitation?.generals?.colors?.accent ?? '#29262D'}
            onPatch={patchItem}
            onPickColor={pickColor}
            colorOpen={colorPop ? colorField : null}
            onCapa={cambiarCapa}
            puedeCapa={puedeCapa}
            acciones={accionesElemento}
            onRecortar={elementoConBarra.kind === 'sticker' ? () => recortar(elementoConBarra.id) : null}
            conFundir={elementoConBarra.kind === 'sticker' || elementoConBarra.kind === 'text' || elementoConBarra.kind === 'figura' || (elementoConBarra.kind === 'icon' && Boolean(elementoConBarra.vector))}
            onFotoFigura={elementoConBarra.kind === 'figura' ? () => mediaSider.open({ invitationID, persistente: true, handleImage: (url) => url && ponerFotoFigura(url) }) : null}
            onEncuadrarFigura={elementoConBarra.kind === 'figura' ? encuadrarFigura : null}
            onAjuste={soltarPersistente}
            prefijo={tsElemento && elementoConBarra.id === selectedItem?.id ? (
                <TextBar
                    embebida
                    target="element"
                    ts={tsElemento}
                    invitation={invitation}
                    setInvitation={setInvitation}
                    setSaved={setSaved}
                    onPickColor={() => pickColor('color')}
                    colorOpen={Boolean(colorPop) && colorField === 'color'}
                />
            ) : null}
        />
        ) : ts ? (
        <TextBar
            target={activeText}
            ts={ts}
            lock={activeText === 'field' && !textoPropio ? { locked: textLocked, kind: textField?.kind, onToggle: toggleTextLock } : null}
            lia={liaFor()}
            invitation={invitation}
            setInvitation={setInvitation}
            setSaved={setSaved}
            onPickColor={() => pickColor('text')}
            colorOpen={Boolean(colorPop) && colorField === 'text'}
        />
        ) : fieldBar ? (<>
        {fieldBar === 'cover_media' ? (
            <CoverMediaBar
                invitation={invitation}
                setInvitation={setInvitation}
                setSaved={setSaved}
                onPickMedia={(req, handleImage) => mediaSider.open({ ...req, invitationID, handleImage })}
                onPickShadowColor={() => pickColor('cover_shadow')}
                onEncuadrar={encuadrar}
            />
        ) : fieldBar === 'date' ? (
            <DateBar
                invitation={invitation}
                setInvitation={setInvitation}
                setSaved={setSaved}
                onPickColor={() => pickColor('date')}
                colorOpen={Boolean(colorPop) && colorField === 'date'}
            />
        ) : fieldBar === 'song' ? (
            <SongBar invitation={invitation} invitationID={invitationID} setInvitation={setInvitation} setSaved={setSaved} />
        ) : fieldBar.startsWith('gift_card:') ? (
            <GiftCardBar
                key={fieldBar}
                index={Number(fieldBar.split(':')[1])}
                invitation={invitation}
                setInvitation={setInvitation}
                setSaved={setSaved}
            />
        ) : fieldBar.startsWith('dress_link:') ? (
            <LinkBar
                key={fieldBar}
                index={Number(fieldBar.split(':')[1])}
                invitation={invitation}
                setInvitation={setInvitation}
                setSaved={setSaved}
            />
        ) : fieldBar === 'dress_images' || fieldBar === 'gallery_images' ? (
            <ImagesBar
                module={fieldBar === 'gallery_images' ? 'gallery' : 'dresscode'}
                invitation={invitation}
                setInvitation={setInvitation}
                setSaved={setSaved}
                // Cada clic en Subidos agrega otra, hasta cerrar el aviso o cambiar de barra.
                onPickImage={(type, handleImage) => mediaSider.open({ type, invitationID, handleImage, persistente: true })}
                onEncuadrar={encuadrar}
            />
        ) : fieldBar === 'dress_colors' ? (
            <PaletteBar
                colors={dressColors}
                selected={dressIndex}
                onSelect={(i) => { setDressIndex(i); pickColor('dress') }}
                onAdd={() => {
                    setDressColors([...dressColors, dressColors[dressColors.length - 1] ?? '#C9B79C'])
                    setDressIndex(dressColors.length)
                    pickColor('dress')
                }}
                onRemove={(i) => {
                    // El nombre se va con su color (color_names va en el mismo orden).
                    setInvitation((prev) => ({
                        ...prev,
                        dresscode: {
                            ...prev.dresscode,
                            colors: (prev.dresscode?.colors ?? []).filter((_, j) => j !== i),
                            ...(prev.dresscode?.color_names ? { color_names: prev.dresscode.color_names.filter((_, j) => j !== i) } : {}),
                        },
                    }))
                    setSaved(false)
                    setDressIndex(null)
                }}
                invitation={invitation}
                setInvitation={setInvitation}
                setSaved={setSaved}
            />
        ) : (
            <MomentBar
                key={fieldBar}
                field={fieldBar}
                invitation={invitation}
                setInvitation={setInvitation}
                setSaved={setSaved}
                onPickImage={(handleImage) => mediaSider.open({ invitationID, handleImage })}
                onEncuadrar={encuadrar}
            />
        )}
        </>
        ) : espacioTarget ? (
        <EspacioBar section={espacioTarget} invitation={invitation} setInvitation={setInvitation} setSaved={setSaved} onListo={() => onSelectSection?.(null)} onPickImage={(handleImage) => mediaSider.open({ invitationID, handleImage })} onEncuadrar={encuadrar} />
        ) : separatorTarget ? (
        <SeparatorBar
            section={separatorTarget}
            invitation={invitation}
            setInvitation={setInvitation}
            setSaved={setSaved}
            onPickColor={() => pickColor('separator')}
            colorOpen={Boolean(colorPop) && colorField === 'separator'}
            onPickImage={(handleImage) => mediaSider.open({ invitationID, handleImage })}
            onEncuadrar={encuadrar}
        />
        ) : moduleTarget ? (
        <ModuleBar
            section={moduleTarget}
            invitation={invitation}
            setInvitation={setInvitation}
            setSaved={setSaved}
            onPickColor={() => pickColor('module')}
            colorOpen={Boolean(colorPop) && colorField === 'module'}
            onPickImage={(handleImage) => mediaSider.open({ type: moduleTarget === 'quote' ? 'quote' : undefined, invitationID, handleImage })}
            onPickShadowColor={() => pickColor('shadow')}
            onEncuadrar={encuadrar}
        />
        ) : null

    // Celular: tocar un elemento / PNG lo agrega (sin arrastrar a la pieza,
    // que queda tapada por el panel) y se cierra el panel; la pieza elige la
    // sección (addLayerItem).
    const elegirMovil = movil ? (item) => { addLayerItem(item, null); setToolOpen(false) } : undefined

    const renderTool = (id) => {
        const item = TOOLS.find((x) => x.id === id)
        return item?.Panel
            ? <item.Panel onElegir={elegirMovil} movil={movil || undefined} {...(movil && id === 'uploads' ? { draggable: false } : {})} invitation={invitation} invitationID={invitationID} setInvitation={setInvitation} setSaved={setSaved} onSelectSection={onSelectSection} selectedSection={selectedSection} onOpenTool={(next) => { setActiveTool(next); setToolOpen(true) }} activeLang={activeLang} conFiguras mediaRequest={mediaRequest} clearMedia={() => setMediaRequest(null)} colorTarget={colorTarget} iconRequest={iconRequest}
                plan={plan} onPickColor={movil ? undefined : pickColor} colorAbierto={colorPop ? colorField : null}
                estiloAbierto={estiloAbierto} onEstiloAbierto={abrirEstilo}
                estiloTab={tabEstilo} onEstiloTab={elegirTabEstilo} estiloFila={filaEstilo} onEstiloFila={setFilaEstilo} clearIconRequest={() => setIconRequest(null)}
                // Elegir foto desde un panel: abre Subidos y, al elegir, regresa al panel.
                onPickImage={(handleImage) => mediaSider.open({ invitationID, handleImage: (url, ...rest) => { handleImage(url, ...rest); setActiveTool(id); setToolOpen(true) } })} />
            : null
    }

    // El color de las barras se abre en el panel lateral (el del pincel, flotando).
    const panelColor = usePanelColor({ colorPop: (live && activeTool !== 'design') || movil ? null : colorPop, closeColor, target: colorTarget, palette: invitationPalette(invitation) })

    if (movil) {
        return (
            <EditorMovilShell
                tools={herramientas.filter((x) => x.id !== 'draw').map((x) => ({ ...x, title: t(`build_editor.tool_${x.nombre ?? x.id}`) }))}
                // Diseño a media pantalla (la pieza se ve arriba); Elementos,
                // Fotos, Subidos y Lia a pantalla completa; el pase en modal.
                modos={{ design: 0.5, elements: 1, photos: 1, uploads: 1, ai: 1, wallet: 'modal', link: 'modal', info: 1, pdf: 'modal', buttons: 0.5 }}
                activeTool={activeTool}
                toolOpen={toolOpen}
                onPickTool={pickTool}
                onCloseTool={() => setToolOpen(false)}
                renderTool={renderTool}
                card={{ w: 390, h: 780 }}
                canvas={(
                    <EditCanvas
                        movil
                        invitation={invitation}
                        invitationID={invitationID}
                        plan={plan}
                        selectedSection={seccionPieza}
                        onSelectSection={selectFromPiece}
                        onFieldChange={onFieldChange}
                        scrollToSection={positionY}
                        onSectionChange={onSectionChange}
                        textureOverride={textureOverride}
                        fontOverride={fontOverride}
                        activeLang={activeLang}
                        onHostReady={onHostReady}
                        deselectSignal={deselectSignal}
                        selectedField={selectedField}
                        onClearField={onClearField}
                        setInvitation={setInvitation}
                        setSaved={setSaved}
                        onOpenTool={(id) => { setActiveTool(id); setToolOpen(true) }}
                        onTextTool={setTextTarget}
                        onModuleTool={setToolModule}
                        onSeparatorTool={setSeparatorTarget}
                        onFieldBar={setFieldBar} retener={Boolean(encuadre)}
                        onDateColor={() => pickColor('date')}
                        onIconTool={openIconPanel}
                        activeText={textField?.path ?? null}
                        selectedLayer={selectedLayer}
                    />
                )}
                liveContent={<ReactHost config={invitation} scrollToSection={positionY} onSectionChange={onSectionChange} textureOverride={textureOverride} fontOverride={fontOverride} activeLang={activeLang} onReady={onHostReady} vistaConfirmada={vistaConfirmada} plan={plan} />}
                vistaConfirmada={vistaConfirmada}
                onVistaConfirmada={setVistaConfirmada}
                bar={bar}
                colorPop={Boolean(colorPop)}
                colorTarget={colorTarget}
                closeColor={closeColor}
                onBack={onBack}
                onUndo={onUndo}
                onRedo={onRedo}
                canUndo={canUndo}
                canRedo={canRedo}
                headerDerecha={headerDerecha}
                estado={estado}
                onBlur={() => { setPieceModule(null); setTextField(null); setPdfElegido(false); onCanvasBlur?.() }}
            />
        )
    }

    return (
        <EditorShell
            tools={herramientas.map((x) => (
                // Con los Controles del invitado abiertos, el panel Diseño se llama así.
                x.id === 'design' && enPdf && estiloAbierto
                    ? { ...x, icon: SlidersHorizontal, title: t('pdf_estilo.titulo'), hint: t('pdf_estilo.sub_auto'), grupoTitulo: t('build_editor.grupo_diseno') }
                    : { ...x, title: t(`build_editor.tool_${x.nombre ?? x.id}`), hint: t(`build_editor.tool_${x.nombre ?? x.id}_hint`), grupoTitulo: x.grupo ? t(`build_editor.grupo_${x.grupo}`) : undefined }
            ))}
            activeTool={activeTool}
            toolOpen={toolOpen}
            panelColor={panelColor}
            onPickTool={pickTool}
            onCloseTool={() => setToolOpen(false)}
            renderTool={renderTool}
            card={muestrario ? tamMuestrario() : { w: 390, h: 780 }}
            ajustar={muestrario}
            acercable
            sinHeader
            live={live}
            setLive={setLive}
            device={device}
            setDevice={setDevice}
            onLeaveEdit={onCanvasBlur}
            // Tocar el tablero fuera de la pieza suelta lo elegido dentro:
            // módulos, textos y elementos sueltos.
            onBlur={() => { setPieceModule(null); setTextField(null); setPdfElegido(false); onCanvasBlur?.() }}
            canvas={(
                <>
                {/* Personalización avanzada del PDF: el dock (o el CONFIRMAR de
                    Lite) para usarlo, en lugar de la pieza. EscenaEstilo pone las
                    dos capas una sobre otra y anima el cambio; la pieza se queda
                    montada (no se recarga ni se pierde Capas) y el dock también,
                    después de la primera vez. Fuera de eso (o dibujando, que la
                    pieza crece a todo su largo) la pieza va como siempre. */}
                <EscenaEstilo
                    activa={escenaEstilo}
                    modoDock={muestrario}
                    card={muestrario ? tamMuestrario() : { w: 390, h: 780 }}
                    dock={muestrarioMontado && (
                        <MuestrarioCanvas
                            invitation={invitation}
                            plan={plan}
                            pagina={paginaMuestra}
                            // Tocar una pieza del dock elige su sección y su fila en el panel.
                            onEstiloSlot={(sec, slot) => { setTabEstilo(sec); setFilaEstilo(slot) }}
                            textureOverride={textureOverride}
                            fontOverride={fontOverride}
                            activeLang={activeLang}
                        />
                    )}
                >
                <EditCanvas
                    invitation={invitation}
                    invitationID={invitationID}
                    plan={plan}
                    selectedSection={seccionPieza}
                    onSelectSection={selectFromPiece}
                    onFieldChange={onFieldChange}
                    scrollToSection={positionY}
                    onSectionChange={onSectionChange}
                    textureOverride={textureOverride}
                    fontOverride={fontOverride}
                    activeLang={activeLang}
                    onHostReady={onHostReady}
                    deselectSignal={deselectSignal}
                    selectedField={selectedField}
                    onClearField={onClearField}
                    setInvitation={setInvitation}
                    setSaved={setSaved}
                    onOpenTool={(id) => { setActiveTool(id); setToolOpen(true) }}
                    onTextTool={setTextTarget}
                    onModuleTool={setToolModule}
                    onSeparatorTool={setSeparatorTarget}
                    onFieldBar={setFieldBar} retener={Boolean(encuadre)}
                    layersTarget={layersEl}
                    onDateColor={() => pickColor('date')}
                    onIconTool={openIconPanel}
                    activeText={textField?.path ?? null}
                    selectedLayer={selectedLayer}
                    dibujo={dibujoPieza}
                />
                </EscenaEstilo>
                </>
            )}
            liveContent={<ReactHost config={invitation} scrollToSection={positionY} onSectionChange={onSectionChange} textureOverride={textureOverride} fontOverride={fontOverride} activeLang={activeLang} onReady={onHostReady} vistaConfirmada={vistaConfirmada} plan={plan} />}
                vistaConfirmada={vistaConfirmada}
                onVistaConfirmada={setVistaConfirmada}
            bar={bar}
            // Capas: EditCanvas pinta aquí el orden de los módulos (portal).
            layersRef={setLayersEl}
            hasLayers
            onUndo={onUndo}
            onRedo={onRedo}
            canUndo={canUndo}
            canRedo={canRedo}
            onReplayTour={onReplayTour}
            mediaSider={mediaSider}
            inmersivo={modoDibujo}
            inmersivoGestos={{ sinHerramienta: !pincelActivo, onTapFuera: () => setPincelActivo(false) }}
            lateral={modoDibujo ? (
                <PaletaDibujo
                    pincel={pincel}
                    setPincel={setPincel}
                    activo={pincelActivo}
                    onActivar={tomarPincel}
                    seleccionando={pincelActivo && seleccionando}
                    onSeleccionar={() => { setSeleccionando(true); setPincelActivo(true) }}
                    onEliminar={eliminarTrazo}
                    temaColor={invitation?.generals?.colors?.accent}
                    onDeshacer={deshacerTrazo}
                    puedeDeshacer={Boolean(canUndo)}
                    onRehacer={() => { onRedo?.(); setTrazos((x) => [...x, { tipo: 'rehacer' }]) }}
                    puedeRehacer={Boolean(canRedo)}
                    onOtroColor={() => pickColor('draw')}
                />
            ) : null}
        >
            {/* ── Popover de color (lo abren los botones de color de las barras) ── */}
            {!live && <ColorPopover colorPop={colorPop} closeColor={closeColor} target={colorTarget} />}
        </EditorShell>
    )
}
