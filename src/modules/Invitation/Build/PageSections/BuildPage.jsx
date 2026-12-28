import { Layout, Modal, message } from 'antd'
import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import './build-invitation.css'
import { supabase } from '../../../../lib/supabase'
import { supabaseAuthHeaders } from '../../../../lib/authHeaders'
import { FooterApp } from '../../../Footer/FooterApp'
import { HeaderDashboard } from '../../../Header/Header'
import { ButtonsMenu } from './ButtonsMenu'
import { BuildMenu } from './BuildMenu'
import { BuildContent } from './BuildContent'
import { EditorWorkspace } from './EditorWorkspace'
import movilStyles from './BuildMovil.module.css'

// Celular (≤ 750 px): el editor nuevo con el diseño del Pop (EditorWorkspace
// `movil` → Editor/EditorMovilShell). En false regresa el de antes
// (ButtonsMenu + BuildMenu + BuildContent). Ver docs/editor-movil-invitacion.md.
const EDITOR_MOVIL_INVITACION = true

// Tour guiado del editor (BuildTour): apagado. Con false no se abre solo, no
// se pinta y no sale su botón "?". En true vuelve todo.
const TOUR_INVITACION_ACTIVO = false
import { BuildTour, BUILD_TOUR_STORAGE_KEY } from './BuildTour'
import { load } from '../../../../helpers/assets/images'
import { useNavigate, useSearchParams } from 'react-router-dom'
import axios from 'axios'
import { ArrowUpFromLine, BookUser, Camera, Feather, Gift, HeartHandshake, MapPinned, MessageSquareHeart, ScanHeart, ScrollText, Settings, Shirt } from 'lucide-react'
import { UpgradeBanner } from '../../../../components/Payment/UpgradeBanner/UpgradeBanner'
import { translateInvitation } from '../../../../helpers/services/translationApi'
import { sha1 } from '../../../../helpers/services/sha1'
import { useLia } from '../../../../context/LiaContext'

// Autoguardado de la invitación (opcional): ver "Autoguardado" en el componente.
const CLAVE_AUTOGUARDADO = 'iattend_autoguardado_invitacion'
const AUTOGUARDADO_MS = 5000
const AUTOGUARDADO_MAX_MS = 30000
const WALLET_MS = 60000

// Mismo mirror dev<->prod que ya usa el resto de este archivo (cover/quote/
// dresscode/gallery), factorizado para poder aplicarlo también al contenido
// traducido (que llega/se guarda siempre en forma "prod", igual que invitations.data).
const withDevMirror = (invitationLike) => ({
    ...invitationLike,
    cover: {
        ...invitationLike?.cover,
        image: { ...invitationLike?.cover?.image, dev: invitationLike?.cover?.image?.prod },
    },
    quote: {
        ...invitationLike?.quote,
        image: { ...invitationLike?.quote?.image, dev: invitationLike?.quote?.image?.prod },
    },
    dresscode: { ...invitationLike?.dresscode, dev: invitationLike?.dresscode?.prod },
    gallery: { ...invitationLike?.gallery, dev: invitationLike?.gallery?.prod },
})

const withProdShape = (invitationLike) => ({
    ...invitationLike,
    cover: {
        ...invitationLike?.cover,
        image: { ...invitationLike?.cover?.image, prod: invitationLike?.cover?.image?.dev, dev: null },
    },
    quote: {
        ...invitationLike?.quote,
        image: { ...invitationLike?.quote?.image, prod: invitationLike?.quote?.image?.dev, dev: null },
    },
    dresscode: { ...invitationLike?.dresscode, prod: invitationLike?.dresscode?.dev, dev: null },
    gallery: { ...invitationLike?.gallery, prod: invitationLike?.gallery?.dev, dev: null },
})

// Extrae únicamente los campos de texto traducibles para comparar si cambiaron
const extractTextFields = (inv) => {
    if (!inv) return ''
    return JSON.stringify({
        ct: inv.cover?.title,
        en: inv.generals?.eventName,
        gt: inv.greeting?.title,
        gd: inv.greeting?.description,
        ft: inv.family?.title,
        fp: inv.family?.personas?.map(p => [p.name, p.relationship]),
        qd: inv.quote?.description,
        it: inv.itinerary?.title,
        ii: inv.itinerary?.items?.map(i => [i.name, i.address, i.subitems?.map(s => s.name)]),
        dt: inv.dresscode?.title,
        dd: inv.dresscode?.description,
        gist: inv.gifts?.title,
        gisd: inv.gifts?.description,
        gisc: inv.gifts?.cards?.map(c => [c.title, c.description]),
        dest: inv.destinations?.title,
        desd: inv.destinations?.description,
        desc: inv.destinations?.cards?.map(c => [c.name, c.description, c.address]),
        nt: inv.notices?.title,
        // Los avisos son textos sueltos; los de antes pueden traer null.
        ni: inv.notices?.notices?.map(n => (n && typeof n === 'object' ? [n.title, n.description] : n ?? null)),
    })
}

// Fusiona una traducción existente con la nueva fuente en español:
// toma la estructura/config/imágenes de newSource y preserva los textos de translationContent.
// Si una sección tiene distinto número de items (personas, itinerario, etc.) no sobreescribe
// el texto para evitar índices desalineados — esa sección necesita retradución manual.
const mergeSourceIntoTranslation = (translationContent, newSource) => {
    if (!translationContent || !newSource) return translationContent
    const result = JSON.parse(JSON.stringify(newSource))
    const t = translationContent

    if (result.cover && t.cover?.title !== undefined) result.cover.title = t.cover.title
    if (result.generals && t.generals?.eventName !== undefined) result.generals.eventName = t.generals.eventName
    if (result.greeting && t.greeting) {
        if (t.greeting.title !== undefined) result.greeting.title = t.greeting.title
        if (t.greeting.description !== undefined) result.greeting.description = t.greeting.description
    }
    if (result.family && t.family) {
        if (t.family.title !== undefined) result.family.title = t.family.title
        if (result.family.personas && result.family.personas.length === t.family.personas?.length) {
            result.family.personas = result.family.personas.map((p, i) => ({
                ...p,
                name: t.family.personas[i]?.name ?? p.name,
                relationship: t.family.personas[i]?.relationship ?? p.relationship,
            }))
        }
    }
    if (result.quote && t.quote?.description !== undefined) result.quote.description = t.quote.description
    if (result.itinerary && t.itinerary) {
        if (t.itinerary.title !== undefined) result.itinerary.title = t.itinerary.title
        if (result.itinerary.items && result.itinerary.items.length === t.itinerary.items?.length) {
            result.itinerary.items = result.itinerary.items.map((item, i) => {
                const ti = t.itinerary.items[i]
                const merged = { ...item }
                if (ti?.name !== undefined) merged.name = ti.name
                if (ti?.address !== undefined) merged.address = ti.address
                if (item.subitems && item.subitems.length === ti?.subitems?.length) {
                    merged.subitems = item.subitems.map((s, j) => ({ ...s, name: ti.subitems[j]?.name ?? s.name }))
                }
                return merged
            })
        }
    }
    if (result.dresscode && t.dresscode) {
        if (t.dresscode.title !== undefined) result.dresscode.title = t.dresscode.title
        if (t.dresscode.description !== undefined) result.dresscode.description = t.dresscode.description
    }
    if (result.gifts && t.gifts) {
        if (t.gifts.title !== undefined) result.gifts.title = t.gifts.title
        if (t.gifts.description !== undefined) result.gifts.description = t.gifts.description
        if (result.gifts.cards && result.gifts.cards.length === t.gifts.cards?.length) {
            result.gifts.cards = result.gifts.cards.map((c, i) => ({
                ...c,
                title: t.gifts.cards[i]?.title ?? c.title,
                description: t.gifts.cards[i]?.description ?? c.description,
            }))
        }
    }
    if (result.destinations && t.destinations) {
        if (t.destinations.title !== undefined) result.destinations.title = t.destinations.title
        if (t.destinations.description !== undefined) result.destinations.description = t.destinations.description
        if (result.destinations.cards && result.destinations.cards.length === t.destinations.cards?.length) {
            result.destinations.cards = result.destinations.cards.map((c, i) => ({
                ...c,
                name: t.destinations.cards[i]?.name ?? c.name,
                description: t.destinations.cards[i]?.description ?? c.description,
                address: t.destinations.cards[i]?.address ?? c.address,
            }))
        }
    }
    if (result.notices && t.notices) {
        if (t.notices.title !== undefined) result.notices.title = t.notices.title
        if (t.notices.guide_label !== undefined) result.notices.guide_label = t.notices.guide_label
        if (result.notices.notices && result.notices.notices.length === t.notices.notices?.length) {
            // Cada aviso es un texto (los de antes, un objeto o null).
            result.notices.notices = result.notices.notices.map((n, i) => {
                const tn = t.notices.notices[i]
                if (n && typeof n === 'object') {
                    return { ...n, title: tn?.title ?? n.title, description: tn?.description ?? n.description }
                }
                return typeof tn === 'string' ? tn : n
            })
        }
    }
    return result
}

export const BuildPage = () => {

    const { t } = useTranslation()
    const { setCreditSending, setCreditSuccess, clearCreditState } = useLia()

    const size = 16
    const buttons = [
        {
            icon: <Settings size={size}  />,
            action: null,
            name: t('buttons_menu.generals'),
            type: 'generals',
            value: 1,
            position: 0,
            index: 0,
        },
        {
            icon: <ScanHeart size={size} />,
            action: null,
            name: t('buttons_menu.cover'),
            type: 'cover',
            value: 2,
            position: 0,
            index: 0,
        },
        {
            icon: <HeartHandshake size={size} />,
            action: null,
            name: t('buttons_menu.greeting'),
            type: 'greeting',
            value: 3,
            position: 950,
            index: 1,
        },
        {
            icon: <BookUser size={size} />,
            action: null,
            name: t('buttons_menu.family'),
            type: 'family',
            value: 4,
            position: 1375,
            index: 2,
        },
        {
            icon: <Feather size={size} />,
            action: null,
            name: t('buttons_menu.quote'),
            type: 'quote',
            value: 5,
            position: 1750,
            index: 3,
        },
        {
            icon: <ScrollText size={size} />,
            action: null,
            name: t('buttons_menu.itinerary'),
            type: 'itinerary',
            value: 6,
            position: 2100,
            index: 4,
        },
        {
            icon: <Shirt size={size} />,
            action: null,
            name: t('buttons_menu.dresscode'),
            type: 'dresscode',
            value: 7,
            position: 2750,
            index: 5,
        },
        {
            icon: <Gift size={size} />,
            action: null,
            name: t('buttons_menu.gifts'),
            type: 'gifts',
            value: 8,
            position: 3050,
            index: 6,
        },
        {
            icon: <MapPinned size={size} />,
            action: null,
            name: t('buttons_menu.destinations'),
            type: 'destinations',
            value: 9,
            position: 2750,
            index: 7,
        },
        {
            icon: <MessageSquareHeart size={size} />,
            action: null,
            name: t('buttons_menu.notices'),
            type: 'notices',
            value: 10,
            position: 3550,
            index: 8,
        },
        {
            icon: <Camera size={size} />,
            action: null,
            name: t('buttons_menu.gallery'),
            type: 'gallery',
            value: 11,
            position: 4500,
            index: 9,
        },
    ]

    const [positionY, setPositionY] = useState('generals')
    const [coverUpdated, setCoverUpdated] = useState(false)
    const [copy, setCopy] = useState(null)
    const [currentSection, setCurrentSection] = useState(1)
    const [espacioElegido, setEspacioElegido] = useState(null)
    const [messageApi, contextHolder] = message.useMessage();
    const [onHide, setOnHide] = useState(() => window.innerWidth <= 750)
    const [device, setDevice] = useState('ios')
    const [settingsModal, setSettingsModal] = useState(false)
    const [invitation, setInvitation] = useState(null)
    const [plan, setPlan] = useState(null)
    const [saved, setSaved] = useState(true);
    // Recargar o cerrar la pestaña con cambios sin guardar: el navegador
    // pregunta antes (sin esto se perdían, p. ej. el color de un título).
    useEffect(() => {
        if (saved) return undefined
        const avisar = (e) => { e.preventDefault(); e.returnValue = '' }
        window.addEventListener('beforeunload', avisar)
        return () => window.removeEventListener('beforeunload', avisar)
    }, [saved])
    // Entorno de edición: false = lienzo editable (EditCanvas); true = la pieza
    // dentro del teléfono, como la ve el invitado. Ver docs/entorno-edicion.md.
    const [live, setLive] = useState(false)
    // Parte de la portada elegida en la pieza (title / date / null) y la señal
    // que suelta lo elegido al tocar el tablero fuera de la pieza.
    const [selectedField, setSelectedField] = useState(null)
    const [deselectSignal, setDeselectSignal] = useState(0)
    // Último texto escrito sobre la pieza: mientras se sigue tecleando el
    // mismo campo no se apila un paso de deshacer por letra.
    const inlineEditRef = useRef({ path: null, at: 0 })
    const [searchParams] = useSearchParams();
    const id = searchParams.get("id");
    // Catálogo de admin: carga en memoria una copia de otra invitación, sin
    // guardarla — el usuario decide con "Guardar cambios". copyContent lista
    // módulos a copiar tal cual (cover, greeting, ...) y copyStyles aspectos
    // de estilo de generals (colors, fonts, texture, separator, positions)
    // más la canción (cover.song). Sin esos params se copia todo.
    const copyFrom = searchParams.get("copyFrom");
    const copyContentParam = searchParams.get("copyContent");
    const copyStylesParam = searchParams.get("copyStyles");
    const copyFromAppliedRef = useRef(false);

    const [translations, setTranslations] = useState({}) // { [lang]: { content, section_hashes } }
    const [activeLang, setActiveLang] = useState(null) // null = idioma original (español)
    const [translating, setTranslating] = useState(false)
    const [staleSections, setStaleSections] = useState(new Set())
    const [translationWarning, setTranslationWarning] = useState(false)

    // Undo/redo de sesión (Ctrl+Z / Ctrl+Shift+Z). Nunca se persiste — vive y
    // muere con la pestaña. Se reinicia al cambiar de idioma activo porque es,
    // en la práctica, otro documento.
    const UNDO_LIMIT = 20
    const [undoStack, setUndoStack] = useState([])
    const [redoStack, setRedoStack] = useState([])

    // Tour del editor (BuildTour): se abre solo la primera vez que el usuario
    // entra a construir y se puede relanzar desde el "?" de la columna de
    // herramientas.
    const [tourOpen, setTourOpen] = useState(false)
    // Solo escritorio: en móvil la máscara de antd mide anclajes que viven en
    // drawers y hojas, y la columna de herramientas —donde está el "?"— no se
    // pinta. Ver docs/rediseno-editor-side-events.md.
    const [tourAvailable, setTourAvailable] = useState(() => !window.matchMedia('(max-width: 750px)').matches)
    // Candado del sync de secciones del preview (ver closeTour). Se levanta en
    // cuanto el usuario vuelve a tocar el teléfono o elige un módulo.
    const previewSyncLocked = useRef(false)
    const unlockPreviewSync = () => { previewSyncLocked.current = false }

    const lastSavedTextsRef = useRef(null)
    const pendingSaveRef = useRef(null) // 'write' | 'save'

    const session = JSON.parse(localStorage.getItem("session"));
    const navigate = useNavigate()
    const menuTimerRef = useRef(null);

    const getActiveInvitation = () => {
        if (activeLang && translations[activeLang]) return translations[activeLang].content
        return copy
    }

    const setActiveField = (updater, { snapshot = true } = {}) => {
        const previous = getActiveInvitation()
        if (previous && snapshot) {
            setUndoStack(prev => {
                const next = [...prev, previous]
                return next.length > UNDO_LIMIT ? next.slice(next.length - UNDO_LIMIT) : next
            })
            setRedoStack([])
        }

        if (!activeLang) {
            setCopy(updater)
            return
        }
        setTranslations(prev => {
            const current = prev[activeLang] ?? { content: {}, section_hashes: {} }
            const nextContent = typeof updater === 'function' ? updater(current.content) : updater
            return { ...prev, [activeLang]: { ...current, content: nextContent } }
        })
        setSaved(false)
    }

    // Texto escrito directo sobre la pieza (modo edición): `path` es la ruta
    // del campo en la invitación, p. ej. "cover.title.text.value".
    const setFieldByPath = (path, value) => {
        const now = Date.now()
        const same = inlineEditRef.current.path === path && now - inlineEditRef.current.at < 1500
        inlineEditRef.current = { path, at: now }
        const keys = path.split('.')
        setActiveField((prev) => {
            // Copia solo el camino hasta el campo; las listas (p. ej.
            // notices.notices.2) se copian como listas, no como objetos.
            const next = { ...prev }
            let cursor = next
            keys.slice(0, -1).forEach((key) => {
                const child = cursor[key]
                cursor[key] = Array.isArray(child) ? [...child] : { ...(child ?? {}) }
                cursor = cursor[key]
            })
            cursor[keys[keys.length - 1]] = value
            return next
        }, { snapshot: !same })
        setSaved(false)
    }

    // Tocar un módulo en la pieza: abre su panel y detiene el seguimiento del
    // scroll hasta que el usuario vuelva a mover la pieza. Con `field` (título,
    // fecha, imagen de la portada…) además lleva al control de ese campo en el
    // panel (`data-build-field="seccion.campo"`) y lo resalta; el de imagen
    // abre el selector de imágenes directo.
    const selectFromCanvas = (type, field = null) => {
        previewSyncLocked.current = true
        selectSection(type)
        // El texto de la Cita también cuenta como campo elegido (abre la barra
        // de texto del editor de escritorio).
        // Un "Cita sin campo" justo después de elegir su texto (el clic que sube
        // a la zona) no suelta el texto: eso lo hace REMOTE_CLEAR_FIELD.
        setSelectedField((prev) => (type === 'quote' && !field && prev === 'quote_text'
            ? prev
            : type === 'cover' || (type === 'quote' && field === 'quote_text') ? field : null))
        // Tocar la pieza no abre el panel: solo marca el módulo (si el panel
        // ya está abierto, cambia a ese módulo). La fecha tiene su popover
        // sobre la pieza (CoverDateStyle); el panel solo se abre para el
        // fondo (selector de imágenes).
        if (field === 'image') setOnHide(false)
        if (!field || field === 'date' || field === 'quote_text') return
        setTimeout(() => {
            const el = document.querySelector(`[data-build-field="${type}.${field}"]`)
            if (!el) return
            el.scrollIntoView({ block: 'center', behavior: 'smooth' })
            el.classList.add('build-field-flash')
            setTimeout(() => el.classList.remove('build-field-flash'), 1400)
            if (field === 'image') el.querySelector('button')?.click()
            if (field === 'date') el.parentElement?.querySelector('.ant-picker input')?.click()
        }, 120)
    }

    // Elementos puestos antes de la posición exacta: la pieza los mide al abrir
    // y aquí cambian su `y` (mismo lugar, otra unidad). No es un cambio del
    // organizador: sin historial ni "sin guardar"; se va con lo que publique.
    useEffect(() => {
        const onExacta = ({ detail: { section, items } }) => {
            const porId = new Map((items ?? []).map((it) => [it.id, it]))
            const convertir = (inv) => {
                const lista = inv?.decorations?.[section]
                if (!lista?.some((it) => it.u !== 'w' && porId.has(it.id))) return inv
                return {
                    ...inv,
                    decorations: { ...inv.decorations, [section]: lista.map((it) => (it.u !== 'w' && porId.has(it.id) ? { ...it, ...porId.get(it.id) } : it)) },
                }
            }
            if (!activeLang) setCopy(convertir)
            else setTranslations((prev) => (prev[activeLang] ? { ...prev, [activeLang]: { ...prev[activeLang], content: convertir(prev[activeLang].content) } } : prev))
        }
        window.addEventListener('iattend-layers-exacta', onExacta)
        return () => window.removeEventListener('iattend-layers-exacta', onExacta)
    }, [activeLang])

    const onCanvasBlur = () => {
        setSelectedField(null)
        setDeselectSignal((n) => n + 1)
    }

    const applyHistoryEntry = (content) => {
        if (!activeLang) {
            setCopy(content)
        } else {
            setTranslations(prev => ({
                ...prev,
                [activeLang]: { ...(prev[activeLang] ?? { content: {}, section_hashes: {} }), content },
            }))
        }
        setSaved(false)
    }

    const onUndo = () => {
        if (undoStack.length === 0) return
        const entry = undoStack[undoStack.length - 1]
        setRedoStack(prev => [...prev, getActiveInvitation()])
        setUndoStack(prev => prev.slice(0, -1))
        applyHistoryEntry(entry)
    }

    const onRedo = () => {
        if (redoStack.length === 0) return
        const entry = redoStack[redoStack.length - 1]
        setUndoStack(prev => [...prev, getActiveInvitation()])
        setRedoStack(prev => prev.slice(0, -1))
        applyHistoryEntry(entry)
    }

    // Cambiar de idioma activo cambia el documento que se está editando — el
    // historial de undo/redo del idioma anterior ya no aplica.
    useEffect(() => {
        setUndoStack([])
        setRedoStack([])
    }, [activeLang])

    // Ctrl+Z / Ctrl+Shift+Z globales, salvo con el foco en un input de texto
    // libre (se respeta el undo nativo del navegador para no pelear con él).
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'z') return
            const target = e.target
            const isTextInput = target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable
            if (isTextInput) return
            e.preventDefault()
            if (e.shiftKey) onRedo()
            else onUndo()
        }
        window.addEventListener('keydown', handleKeyDown)
        return () => window.removeEventListener('keydown', handleKeyDown)
    }, [onUndo, onRedo])

    // generals.languages decide si el invitado ve el botón de idioma en la
    // invitación pública — no puede depender de que alguien se acuerde de
    // volver a la pestaña ES y darle Guardar, así que se persiste de inmediato.
    const persistGenerals = async (nextCopy) => {
        const { error } = await supabase
            .from('invitations')
            .update({ data: withProdShape(nextCopy) })
            .eq('id', id)
        if (error) console.error('Error guardando idiomas de la invitación:', error)
    }

    const addLanguage = async (code) => {
        setTranslating(true)
        // El servidor es quien decide si cobró (a partir del segundo idioma
        // extra) y cuánto — nunca lo adivinamos aquí, así la animación de
        // crédito siempre refleja lo que de verdad pasó en la base de datos.
        setCreditSending(t('guests.language_adding'))
        try {
            const result = await translateInvitation({ invitationId: id, lang: code })
            setTranslations(prev => ({
                ...prev,
                [code]: { content: withDevMirror(result.content), section_hashes: result.section_hashes },
            }))
            const nextCopy = {
                ...copy,
                generals: { ...copy.generals, languages: [...(copy.generals?.languages ?? []), code] }
            }
            setCopy(nextCopy)
            setActiveLang(code)
            await persistGenerals(nextCopy)
            if (result.charged) setCreditSuccess(result.amount)
            else clearCreditState()
        } catch (error) {
            clearCreditState()
            throw error
        } finally {
            setTranslating(false)
        }
    }

    // Un idioma ya instalado (ya se cobraron créditos por él) no se puede
    // borrar — solo deshabilitar/habilitar para el invitado. `languages` es
    // permanente; `disabledLanguages` es el subconjunto oculto al invitado.
    const toggleLanguageEnabled = async (code) => {
        const disabled = copy.generals?.disabledLanguages ?? []
        const nextDisabled = disabled.includes(code)
            ? disabled.filter(l => l !== code)
            : [...disabled, code]
        const nextCopy = {
            ...copy,
            generals: { ...copy.generals, disabledLanguages: nextDisabled }
        }
        setCopy(nextCopy)
        await persistGenerals(nextCopy)
    }

    const retranslate = async (code) => {
        setTranslating(true)
        try {
            const result = await translateInvitation({ invitationId: id, lang: code })
            setTranslations(prev => ({
                ...prev,
                [code]: { content: withDevMirror(result.content), section_hashes: result.section_hashes },
            }))
        } catch (error) {
            console.error('Error al volver a traducir:', error)
            messageApi.error(error?.code === 'NO_CREDITS' ? error.message : 'No se pudo volver a traducir, intenta de nuevo')
        } finally {
            setTranslating(false)
        }
    }

    const onSaveTranslation = async (lang) => {
        const current = translations[lang]
        if (!current) return
        // Postgres valida el NOT NULL de source_hash al construir la fila a
        // insertar incluso cuando el upsert va a terminar en UPDATE por el
        // ON CONFLICT — hay que mandarlo siempre, aunque la fila ya exista.
        const { error } = await supabase
            .from('invitation_translations')
            .upsert({
                invitation_id: id,
                lang,
                source_hash: await sha1(withProdShape(copy)),
                content: withProdShape(current.content),
                section_hashes: current.section_hashes,
            }, { onConflict: 'invitation_id,lang' })

        if (error) {
            console.error('Error guardando traducción:', error)
            throw error
        }
    }

    // Carga perezosa: solo trae de Supabase los idiomas activos que todavía no
    // están en memoria (ej. al abrir el builder de una invitación que ya tenía
    // idiomas agregados en una sesión anterior).
    useEffect(() => {
        const languages = copy?.generals?.languages
        if (!languages || languages.length === 0) return
        const missing = languages.filter(lang => !translations[lang])
        if (missing.length === 0) return

        supabase
            .from('invitation_translations')
            .select('lang, content, section_hashes')
            .eq('invitation_id', id)
            .in('lang', missing)
            .then(({ data, error }) => {
                if (error || !data) return
                setTranslations(prev => {
                    const next = { ...prev }
                    data.forEach(row => {
                        next[row.lang] = { content: withDevMirror(row.content), section_hashes: row.section_hashes ?? {} }
                    })
                    return next
                })
            })
    }, [copy?.generals?.languages, id])

    // Badge de "desactualizado" por módulo: compara el hash del contenido en
    // español contra el section_hashes que quedó guardado la última vez que se
    // tradujo esa sección — no dispara ninguna traducción, solo avisa.
    useEffect(() => {
        if (!activeLang || !copy) {
            setStaleSections(new Set())
            return
        }
        const sectionHashes = translations[activeLang]?.section_hashes ?? {}
        // section_hashes se calculó en el servidor sobre invitations.data (forma
        // "prod"). copy es la copia de trabajo con el mirror dev<->prod ya aplicado
        // (cover/quote/dresscode/gallery tienen un campo "dev" que prod no tiene),
        // así que hay que revertir ese mirror antes de comparar o el hash nunca
        // coincide para esos 4 módulos aunque no se haya editado nada.
        const prodShapedCopy = withProdShape(copy)
        let cancelled = false

        Promise.all(
            Object.keys(sectionHashes).map(async (section) => {
                const currentHash = await sha1(prodShapedCopy[section])
                return currentHash !== sectionHashes[section] ? section : null
            })
        ).then((stale) => {
            if (!cancelled) setStaleSections(new Set(stale.filter(Boolean)))
        })

        return () => { cancelled = true }
    }, [activeLang, copy, translations])

    const hideMenu = useCallback(() => {
        if (menuTimerRef.current) {
            clearTimeout(menuTimerRef.current);
            menuTimerRef.current = null;
        }
        setOnHide(true);
    }, []);

    const handleClick = (item) => {
        unlockPreviewSync()
        setCurrentSection(item.value)
        setPositionY(item.type)
    }

    // El tour se abre solo la PRIMERA vez que se edita la invitación; el
    // resto del tiempo se lanza a mano desde el "?" de la columna de
    // herramientas. "Primera vez" = nunca se ha publicado, o sea que no tiene
    // ninguna fila en invitation_versions (las escribe el RPC publish_invitation).
    useEffect(() => {
        const mq = window.matchMedia('(max-width: 750px)')
        const sync = () => setTourAvailable(!mq.matches)
        mq.addEventListener('change', sync)
        return () => mq.removeEventListener('change', sync)
    }, [])

    useEffect(() => {
        if (!TOUR_INVITACION_ACTIVO || !copy || !id || !tourAvailable) return
        if (localStorage.getItem(BUILD_TOUR_STORAGE_KEY)) return

        let cancelled = false
        let timer = null

        supabase
            .from('invitation_versions')
            .select('id')
            .eq('invitation_id', id)
            .limit(1)
            .then(({ data, error }) => {
                if (cancelled) return
                // Falla cerrado: si la consulta truena, no abrimos nada — el
                // botón "?" sigue estando ahí.
                if (error || (data?.length ?? 0) > 0) return
                // Pequeña espera para que la invitación ya esté pintada cuando
                // el primer paso resuelva su anclaje.
                timer = setTimeout(() => setTourOpen(true), 800)
            })

        return () => {
            cancelled = true
            if (timer) clearTimeout(timer)
        }
    }, [copy, id, tourAvailable])

    const closeTour = () => {
        localStorage.setItem(BUILD_TOUR_STORAGE_KEY, '1')
        setTourOpen(false)
        // El tour deja seleccionado el último módulo que recorrió; el menú
        // regresa a Generales, con el que abre el editor.
        //
        // Solo cambia el módulo, no positionY: "generals" no es una sección real
        // de la invitación, así que mandar el preview ahí deja el teléfono en
        // una posición vacía. El teléfono se queda donde el tour lo dejó.
        //
        // Su scroll, eso sí, sigue corriendo un buen rato después del último
        // paso y va reportando las secciones por las que pasa — cualquiera de
        // esos avisos regresaría el menú a otro módulo. Queda trabado en
        // Generales hasta que el usuario vuelva a tocar el preview o elija otro
        // módulo de la barra.
        previewSyncLocked.current = true
        setCurrentSection(1)
    }

    const selectSection = (type) => {
        // Espacio en blanco (`espacio_<sección>`): no es un módulo del menú;
        // se guarda aparte y el menú se queda en su módulo.
        const esEspacio = typeof type === 'string' && type.startsWith('espacio_')
        setEspacioElegido(esEspacio ? type : null)
        const item = buttons.find((b) => b.type === (esEspacio ? type.slice(8) : type))
        if (!item) return
        setCurrentSection(item.value)
        setPositionY(item.type)
    }

    // El preview avisa qué sección está visible y el menú la sigue.
    const handleSectionChange = (type) => {
        if (previewSyncLocked.current) return
        selectSection(type)
    }

    // Tras guardar el español, propaga los campos no-texto a todas las traducciones
    // en memoria y en Supabase, preservando los textos traducidos de cada idioma.
    const syncTranslationsToNewSource = async (savedInvitation) => {
        const langs = Object.keys(translations)
        if (langs.length === 0) return

        const sourceHash = await sha1(savedInvitation)
        const sourceWithDev = withDevMirror(savedInvitation)
        const upserts = []
        const nextTranslations = {}

        for (const lang of langs) {
            const current = translations[lang]
            if (!current) continue
            const mergedContent = mergeSourceIntoTranslation(current.content, sourceWithDev)
            nextTranslations[lang] = { ...current, content: mergedContent }
            upserts.push({
                invitation_id: id,
                lang,
                source_hash: sourceHash,
                content: withProdShape(mergedContent),
                section_hashes: current.section_hashes,
            })
        }

        setTranslations(prev => ({ ...prev, ...nextTranslations }))
        if (upserts.length > 0) {
            const { error } = await supabase
                .from('invitation_translations')
                .upsert(upserts, { onConflict: 'invitation_id,lang' })
            if (error) console.error('Error sincronizando traducciones:', error)
        }
    }

    // Núcleo compartido del guardado en español (lo llaman onWriteChanges, onSaveChanges y el modal)
    // `silencioso` (autoguardado): sin avisos y sin refrescar los pases de
    // Wallet en cada guardado (se agenda uno después, ver avisarWallet).
    const proceedWithSpanishSave = async (type, { silencioso = false } = {}) => {
        const enviada = copy
        const savedInvitation = withProdShape(copy)
        try {
            if (type === 'write') {
                await axios.patch(
                    `${import.meta.env.VITE_API_URL}/api/invitation/update-data`,
                    { id, data: savedInvitation },
                    { headers: await supabaseAuthHeaders() }
                )
                if (!silencioso) messageApi.info(t('buttons_menu.msg_written'))
            } else {
                const { error } = await supabase.rpc('publish_invitation', {
                    p_invitation_id: id,
                    p_data: savedInvitation,
                })
                if (error) {
                    console.error('Error actualizando:', error)
                    if (silencioso) throw error
                    messageApi.error(t('buttons_menu.msg_save_error'))
                    return
                }
                if (!silencioso) messageApi.success(t('buttons_menu.msg_saved'))
                // Los pases de Apple Wallet que ya tienen los invitados se
                // actualizan (foto, título, direcciones, horario). Sin esperar.
                avisarWallet(silencioso)
            }
            // Si algo cambió mientras se guardaba, sigue pendiente (el
            // autoguardado lo vuelve a guardar).
            if (copyRef.current === enviada) setSaved(true)
            lastSavedTextsRef.current = extractTextFields(copy)
            await syncTranslationsToNewSource(savedInvitation)
        } catch (error) {
            console.error('Error guardando:', error.response?.data || error.message)
            // Sin esto el botón no decía nada: el error solo salía en la consola.
            if (!silencioso) messageApi.error(t('buttons_menu.msg_save_error'))
            throw error
        }
    }

    const onWriteChanges = async () => {
        if (activeLang) {
            try {
                await onSaveTranslation(activeLang)
                messageApi.info(t('buttons_menu.msg_written'))
                setSaved(true)
            } catch (error) {
                console.error('Error actualizando traducción:', error)
            }
            return
        }

        if (lastSavedTextsRef.current !== extractTextFields(copy) && Object.keys(translations).length > 0) {
            pendingSaveRef.current = 'write'
            setTranslationWarning(true)
            return
        }

        await proceedWithSpanishSave('write')
    }

    const onSaveChanges = async () => {
        if (activeLang) {
            try {
                await onSaveTranslation(activeLang)
                messageApi.success(t('buttons_menu.msg_saved'))
                setSaved(true)
            } catch (error) {
                console.error('Error actualizando traducción:', error)
            }
            return
        }

        if (lastSavedTextsRef.current !== extractTextFields(copy) && Object.keys(translations).length > 0) {
            pendingSaveRef.current = 'save'
            setTranslationWarning(true)
            return
        }

        await proceedWithSpanishSave('save')
    }

    // ── Autoguardado (opcional, apagado de entrada) ──
    // En la invitación guardar = publicar (los invitados lo ven y queda una
    // versión en invitation_versions), por eso es opcional: se prende en el
    // menú de Publicar del header y se recuerda en este navegador
    // (CLAVE_AUTOGUARDADO). Como en los Pops: AUTOGUARDADO_MS después del
    // último cambio y, editando sin parar, a lo más AUTOGUARDADO_MAX_MS desde
    // el primero. No toca a los pases de Wallet en cada guardado: los refresca
    // WALLET_MS después del último (y al salir).
    const copyRef = useRef(copy)
    useEffect(() => { copyRef.current = copy }, [copy])
    const [autoguardado, setAutoguardado] = useState(() => localStorage.getItem(CLAVE_AUTOGUARDADO) === '1')
    const cambiarAutoguardado = (on) => {
        setAutoguardado(on)
        localStorage.setItem(CLAVE_AUTOGUARDADO, on ? '1' : '0')
        // Encenderlo con cambios pendientes guarda de inmediato.
        if (on && !saved) setTimeout(() => autoRef.current?.(), 0)
        if (!on) setEstadoAuto('guardado')
    }
    const [estadoAuto, setEstadoAuto] = useState('guardado')
    const walletTimer = useRef(null)
    const avisarWallet = (despues) => {
        clearTimeout(walletTimer.current)
        const enviar = () => { walletTimer.current = null; axios.post(`${import.meta.env.VITE_API_URL}/api/wallet/actualizar`, { kind: 'invitacion', eventoId: id }).catch(() => {}) }
        if (despues) walletTimer.current = setTimeout(enviar, WALLET_MS)
        else enviar()
    }
    // Al salir del editor, el que quedó pendiente se manda ya.
    useEffect(() => () => {
        if (!walletTimer.current) return
        clearTimeout(walletTimer.current)
        axios.post(`${import.meta.env.VITE_API_URL}/api/wallet/actualizar`, { kind: 'invitacion', eventoId: id }).catch(() => {})
    }, [id])
    const autoRef = useRef(null)
    useEffect(() => {
        autoRef.current = async () => {
            if (saved || guardandoRef.current || translationWarning) return
            // Con traducciones y textos cambiados, Publicar pregunta qué hacer
            // con ellas: eso no se decide solo. Queda pendiente.
            if (!activeLang && lastSavedTextsRef.current !== extractTextFields(copy) && Object.keys(translations).length > 0) return
            guardandoRef.current = true
            setEstadoAuto('guardando')
            try {
                if (activeLang) {
                    const enviada = copy
                    await onSaveTranslation(activeLang)
                    if (copyRef.current === enviada) setSaved(true)
                } else {
                    await proceedWithSpanishSave(session?.user?.role === 'Administration' ? 'write' : 'save', { silencioso: true })
                }
                setEstadoAuto('guardado')
            } catch {
                setEstadoAuto('error')
            } finally {
                guardandoRef.current = false
            }
        }
    })
    const primerCambio = useRef(null)
    useEffect(() => {
        // Tras un error no reintenta solo: la píldora dice "Reintentar".
        if (!autoguardado || saved || !copy || estadoAuto === 'error') { primerCambio.current = null; return undefined }
        if (!primerCambio.current) primerCambio.current = Date.now()
        const espera = Math.max(0, Math.min(AUTOGUARDADO_MS, primerCambio.current + AUTOGUARDADO_MAX_MS - Date.now()))
        const timer = setTimeout(() => { primerCambio.current = null; autoRef.current?.() }, espera)
        return () => clearTimeout(timer)
        // estadoAuto: si se editó mientras guardaba, al terminar se vuelve a guardar.
    }, [copy, saved, autoguardado, estadoAuto])

    // ⌘S / Ctrl+S: lo mismo que el botón del header (Publicar, o Escribir para
    // Administración). Sin cambios no hace nada; nunca abre "Guardar página".
    // La pieza avisa con `iattend-guardar` cuando el foco está dentro de ella.
    const guardarRef = useRef(null)
    const guardandoRef = useRef(false)
    useEffect(() => {
        guardarRef.current = async () => {
            if (saved || guardandoRef.current || translationWarning) return
            guardandoRef.current = true
            try {
                await (session?.user?.role === 'Administration' ? onWriteChanges() : onSaveChanges())
            } catch { /* el aviso ya salió */ } finally { guardandoRef.current = false }
        }
    })
    useEffect(() => {
        // Un instante, para que entre lo último que se escribió.
        const guardar = () => setTimeout(() => guardarRef.current?.(), 60)
        const onKey = (e) => {
            if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey || e.key?.toLowerCase() !== 's') return
            e.preventDefault()
            if (!e.repeat) guardar()
        }
        window.addEventListener('keydown', onKey)
        window.addEventListener('iattend-guardar', guardar)
        return () => {
            window.removeEventListener('keydown', onKey)
            window.removeEventListener('iattend-guardar', guardar)
        }
    }, [])

    const getNewInvitations = async () => {

        const {
            data: { session },
            error: sessionError,
        } = await supabase.auth.getSession();

        if (sessionError || !session) {
            console.error("Error al obtener la sesión");
            return;
        }

        const { data, error } = await supabase
            .from("invitations")
            .select("data, id, plan")
            // .eq("user_id", session.user.id)
            .eq("id", id)
            .maybeSingle();


        console.log(data)

        if (error) {
            console.error("Error al obtener invitaciones:", error);
        } else {
            setInvitation(data?.data)
            setPlan(data?.plan ?? null)
            // setInvitationID(data?.id)
        }

    };


    useEffect(() => {
        getNewInvitations()
        setSaved(true)
        setUndoStack([])
        setRedoStack([])
    }, [id])


    useEffect(() => {
        if (invitation) {

            const newCopy = {
                ...invitation,
                cover: {
                    ...invitation?.cover,
                    image: {
                        ...invitation.cover?.image,
                        dev: invitation.cover?.image.prod
                    }
                    // featured_dev: invitation.cover.featured_prod
                },
                quote: {
                    ...invitation?.quote,
                    image: {
                        ...invitation.quote?.image,
                        dev: invitation.quote.image?.prod
                    }
                },

                dresscode: {
                    ...invitation?.dresscode,
                    dev: invitation.dresscode?.prod
                },
                gallery: {
                    ...invitation?.gallery,
                    dev: invitation.gallery?.prod
                }

            }


            setCopy(newCopy)
            lastSavedTextsRef.current = extractTextFields(newCopy)
        }
    }, [invitation])

    // ?copyFrom={id}: al terminar de cargar la invitación destino, trae el
    // data de la origen y arma la copia de trabajo en memoria según la
    // selección (módulos de contenido tal cual + aspectos de estilo).
    // generals.event nunca se copia: es la identidad/URL pública del destino
    // y copiarla dejaría el data inconsistente con las columnas label/name.
    // No se persiste nada aquí — queda como cambio sin guardar.
    useEffect(() => {
        if (!copyFrom || !copy || copyFromAppliedRef.current) return
        copyFromAppliedRef.current = true

        supabase
            .from('invitations')
            .select('data')
            .eq('id', copyFrom)
            .maybeSingle()
            .then(({ data, error }) => {
                if (error || !data?.data) {
                    messageApi.error('No se pudo cargar la invitación origen')
                    return
                }

                const contentKeys = copyContentParam?.split(',').filter(Boolean)
                const styleKeys = copyStylesParam?.split(',').filter(Boolean)

                setCopy((prev) => {
                    const src = withDevMirror(data.data)

                    // Sin selección explícita → copia completa (compat)
                    if (!contentKeys && !styleKeys) {
                        return {
                            ...src,
                            generals: {
                                ...src.generals,
                                event: prev?.generals?.event ?? src.generals?.event,
                            },
                        }
                    }

                    const next = { ...prev };
                    (contentKeys ?? []).forEach((key) => {
                        if (src[key] !== undefined) next[key] = src[key]
                    })

                    const sk = styleKeys ?? []
                    const sourceGenerals = data.data.generals ?? {}
                    const generals = { ...prev.generals }
                    if (sk.includes('colors') && sourceGenerals.colors) generals.colors = sourceGenerals.colors
                    if (sk.includes('fonts') && sourceGenerals.fonts) generals.fonts = sourceGenerals.fonts
                    if (sk.includes('texture') && sourceGenerals.texture !== undefined) generals.texture = sourceGenerals.texture
                    if (sk.includes('separator') && sourceGenerals.separator !== undefined) {
                        generals.separator = sourceGenerals.separator
                        generals.module_gap = sourceGenerals.module_gap ?? null
                    }
                    if (sk.includes('positions') && sourceGenerals.positions) generals.positions = sourceGenerals.positions
                    next.generals = generals

                    // La canción vive en cover.song; si no se llevó la portada
                    // completa, se transplanta solo la canción
                    if (sk.includes('song') && data.data.cover?.song !== undefined && !(contentKeys ?? []).includes('cover')) {
                        next.cover = { ...next.cover, song: data.data.cover.song }
                    }

                    return next
                })
                setSaved(false)
                messageApi.info('Copia cargada sin guardar — usa "Guardar cambios" si quieres conservarla', 8)
            })
    }, [copyFrom, copy])


    useEffect(() => {
        if (coverUpdated) {

            handleClick(buttons[0])

            setTimeout(() => {
                // setLoader(true)
                // getInvitationbyID(operation, invitationID)
                setCoverUpdated(false)
                handleClick(buttons[1])

            }, 500);
        }
    }, [coverUpdated])

    useEffect(() => {
        const handleTexture = () => {
            setCopy(prevInvitation => ({
                ...prevInvitation,
                generals: {
                    ...prevInvitation.generals,
                    texture: prevInvitation.generals.texture
                }
            }));
        }

        if (copy) {
            handleTexture()
        }

    }, [saved])


    return (

        <>
            {contextHolder}

            <Modal
                open={translationWarning}
                title="Textos modificados"
                okText="Guardar de todas formas"
                cancelText="Cancelar"
                onOk={async () => {
                    setTranslationWarning(false)
                    await proceedWithSpanishSave(pendingSaveRef.current)
                    pendingSaveRef.current = null
                }}
                onCancel={() => {
                    setTranslationWarning(false)
                    pendingSaveRef.current = null
                }}
            >
                <p style={{ margin: 0 }}>
                    Modificaste textos en la versión en español. Revisa tus traducciones después de guardar para que estén al día.
                </p>
            </Modal>

            {
                copy ?
                    <Layout className='main-build-layout' style={{ minHeight: '100vh', overflow: 'clip' }}>

                        {/* El editor nuevo del celular trae su propio header (EditorMovilShell). */}
                        {!(EDITOR_MOVIL_INVITACION && !tourAvailable) && (
                        <HeaderDashboard
                            saved={saved} mode={'edit'} onSaveChanges={onSaveChanges} session={session} onWriteChanges={onWriteChanges}
                            autoguardado={{ activo: autoguardado, onCambiar: cambiarAutoguardado, estado: estadoAuto, onReintentar: () => autoRef.current?.() }}
                        />
                        )}

                        {/* Escritorio: área de trabajo del handoff "Editor Workspace"
                            (riel, lienzo, Secciones y dock). El celular sigue con
                            la barra de módulos y el panel de formularios. */}
                        {tourAvailable ? (
                            <EditorWorkspace
                                invitation={getActiveInvitation()}
                                invitationID={id}
                                plan={plan}
                                positionY={positionY}
                                onSectionChange={handleSectionChange}
                                activeLang={activeLang}
                                live={live}
                                setLive={setLive}
                                device={device}
                                setDevice={setDevice}
                                onUndo={onUndo}
                                onRedo={onRedo}
                                canUndo={undoStack.length > 0}
                                canRedo={redoStack.length > 0}
                                onReplayTour={TOUR_INVITACION_ACTIVO ? () => { setLive(false); setTourOpen(true) } : undefined}
                                selectedSection={espacioElegido ?? buttons[currentSection - 1]?.type ?? null}
                                onSelectSection={selectFromCanvas}
                                onFieldChange={setFieldByPath}
                                selectedField={selectedField}
                                onClearField={() => setSelectedField(null)}
                                onCanvasBlur={onCanvasBlur}
                                deselectSignal={deselectSignal}
                                setInvitation={setActiveField}
                                setSaved={setSaved}
                            />
                        ) : EDITOR_MOVIL_INVITACION ? (
                            <EditorWorkspace
                                movil
                                invitation={getActiveInvitation()}
                                invitationID={id}
                                plan={plan}
                                positionY={positionY}
                                onSectionChange={handleSectionChange}
                                activeLang={activeLang}
                                live={false}
                                setLive={setLive}
                                device={device}
                                setDevice={setDevice}
                                onUndo={onUndo}
                                onRedo={onRedo}
                                canUndo={undoStack.length > 0}
                                canRedo={redoStack.length > 0}
                                selectedSection={espacioElegido ?? buttons[currentSection - 1]?.type ?? null}
                                onSelectSection={selectFromCanvas}
                                onFieldChange={setFieldByPath}
                                selectedField={selectedField}
                                onClearField={() => setSelectedField(null)}
                                onCanvasBlur={onCanvasBlur}
                                deselectSignal={deselectSignal}
                                setInvitation={setActiveField}
                                setSaved={setSaved}
                                // Salir: con cambios sin publicar pregunta antes (como el header de escritorio).
                                onBack={() => { if (saved || window.confirm(t('dashboard_header.unsaved_desc_short'))) navigate(-1) }}
                                // Publicar crea una versión (docs/historial-versiones.md): va a la
                                // derecha del header. El autoguardado, si está prendido (se elige en
                                // escritorio), también corre aquí.
                                headerDerecha={(
                                    <button
                                        type="button"
                                        className={movilStyles.publicar}
                                        data-pendiente={!saved || undefined}
                                        onClick={session?.user?.role === 'Administration' ? onWriteChanges : onSaveChanges}
                                    >
                                        <ArrowUpFromLine size={16} strokeWidth={2.2} />
                                        {t('build_save.save')}
                                        {!saved && <span className={movilStyles.punto} aria-hidden />}
                                    </button>
                                )}
                            />
                        ) : (


                        <div className='build-componentes-container' style={{ margin: '0px', position: 'relative', justifyContent: 'flex-start' }}>


                            <div className='buld-interacting-tools-cont' style={{zIndex:999}}>

                                <ButtonsMenu invitation={copy} setOnHide={setOnHide} menuTimerRef={menuTimerRef} buttons={buttons} currentSection={currentSection} handleClick={handleClick} staleSections={activeLang ? staleSections : null} />

                                <BuildMenu
                                    invitationID={id}
                                    setSettingsModal={setSettingsModal} settingsModal={settingsModal} setSaved={setSaved} saved={saved} onHide={onHide} setOnHide={setOnHide} hideMenu={hideMenu}
                                    buttons={buttons} currentSection={currentSection} setPositionY={setPositionY} positionY={positionY} invitation={getActiveInvitation()} setInvitation={setActiveField} activeLang={activeLang} />

                            </div>

                            <div
                                style={{ display: 'contents' }}
                                onWheelCapture={unlockPreviewSync}
                                onTouchMoveCapture={unlockPreviewSync}
                                onMouseDownCapture={unlockPreviewSync}
                            >
                            <BuildContent invitationID={id} onHide={onHide} setOnHide={setOnHide}
                                setDevice={setDevice} currentDevice={device} coverUpdated={coverUpdated} positionY={positionY} setPositionY={setPositionY} invitation={getActiveInvitation()} onSectionChange={handleSectionChange}
                                languages={copy?.generals?.languages ?? []} disabledLanguages={copy?.generals?.disabledLanguages ?? []} activeLang={activeLang} onActiveLangChange={setActiveLang}
                                onAddLanguage={addLanguage} onToggleLanguageEnabled={toggleLanguageEnabled} onRetranslate={retranslate} translating={translating}
                                onUndo={onUndo} onRedo={onRedo} canUndo={undoStack.length > 0} canRedo={redoStack.length > 0}
                                onReplayTour={TOUR_INVITACION_ACTIVO && tourAvailable ? () => setTourOpen(true) : undefined} tourOpen={tourOpen}
                                live={live} onToggleLive={() => setLive((v) => !v)}
                                selectedSection={espacioElegido ?? buttons[currentSection - 1]?.type ?? null}
                                onSelectSection={selectFromCanvas} onFieldChange={setFieldByPath}
                                selectedField={selectedField} onClearField={() => setSelectedField(null)} onCanvasBlur={onCanvasBlur} deselectSignal={deselectSignal}
                                setInvitation={setActiveField} setSaved={setSaved} />
                            </div>

                        </div>
                        )}


                        <UpgradeBanner plan={plan} invitationId={id} floating={false} hideOnMobile />

                        {/* Tour del editor: recorre la barra de módulos explicando
                            qué vive en cada uno (Generales, Portada, Bienvenida...). */}
                        <BuildTour open={TOUR_INVITACION_ACTIVO && tourOpen && tourAvailable} onClose={closeTour} onSelectSection={selectSection} />
                    </Layout >
                    : <div className='build-loading-container'>
                        <img alt='' src={load} style={{
                            width: '200px'
                        }} />
                    </div>
            }



        </>

    )
}
