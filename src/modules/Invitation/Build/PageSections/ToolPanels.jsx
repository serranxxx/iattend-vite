import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Modal, Popover } from 'antd'
import { Ban, Check, ChevronDown, ChevronRight, Lightbulb, RotateCcw, Search } from 'lucide-react'
import { useTextures } from '../../../../context/TexturesContext'
import { colorCollection } from '../../../../helpers/services/colorPalette'
import { useAppSetting } from '../../../../hooks/useAppSetting'
import { ColoresIOS } from '../../../Editor/ColoresIOS'
import { Deslizador } from '../../../Editor/Deslizador'
import { EstiloAvanzado } from '../../Pdf/EstiloAvanzado'
import { esPdf } from '../../Pdf/pdfInvitacion'
import { congelarPaleta, seguirPaleta, tieneAvanzado, tienePaletaPropia } from '../../Pdf/estiloPdf'
import styles from './ToolPanels.module.css'

// Paneles de herramienta del editor de escritorio (EditorWorkspace, etapa 2):
// Paleta, Texturas e Ideas. Todos escriben en `generals` con
// `setInvitation` (= setActiveField de BuildPage), así que cada clic entra al
// historial de deshacer y marca la invitación sin guardar.

const same = (a, b) => (a ?? '').toLowerCase() === (b ?? '').toLowerCase()

// `opts.snapshot = false`: no abre otro paso de deshacer (arrastres del selector).
const patchGenerals = (setInvitation, setSaved, patch, opts) => {
    setInvitation((prev) => ({ ...prev, generals: { ...prev.generals, ...patch(prev.generals) } }), opts)
    setSaved(false)
}

// Cambiar un solo color de la paleta. Textos (`accent`) también es el color de
// los títulos al aplicar una paleta: si los títulos lo seguían, lo siguen.
const colorPatch = (key, value) => (g) => {
    const patch = { colors: { ...g.colors, [key]: value } }
    if (key === 'accent' && g.fonts?.titles && same(g.fonts.titles.color, g.colors?.accent)) {
        patch.fonts = { ...g.fonts, titles: { ...g.fonts.titles, color: value } }
    }
    return patch
}

// Los 4 cuadros de la paleta (Fondo · Contrastes · Textos · Acentos). Cada uno
// abre el selector estilo iOS (ColoresIOS). En escritorio va en un Popover
// anclado a la fila de cuadros (a la derecha del panel, sin tapar los demás
// cuadros: tocar otro cambia de color sin cerrarlo; clic fuera —también en
// la pieza— o Esc lo cierran). En el celular (`movil`, dentro del drawer) va debajo de los cuadros.
// `antesDeAbrir(abrir)`: algo que pasa antes de abrir un color (DesignPanel
// pregunta si el cambio afecta la Personalización avanzada).
const PaletteSwatches = ({ colors, roles, setInvitation, setSaved, movil, antesDeAbrir }) => {
    const [open, setOpen] = useState(null)
    const rowRef = useRef(null)
    const popRef = useRef(null)
    const pick = (key) => (hex, o) => patchGenerals(setInvitation, setSaved, colorPatch(key, hex), { snapshot: o?.snapshot !== false })

    useEffect(() => {
        if (movil || !open) return undefined
        const fuera = (e) => {
            if (rowRef.current?.contains(e.target) || popRef.current?.contains(e.target)) return
            setOpen(null)
        }
        const esc = (e) => { if (e.key === 'Escape') setOpen(null) }
        // Un clic en la pieza (iframe) no llega a este documento: le quita el foco a la ventana.
        const blur = () => setTimeout(() => { if (document.activeElement?.tagName === 'IFRAME') setOpen(null) }, 0)
        document.addEventListener('pointerdown', fuera, true)
        window.addEventListener('keydown', esc)
        window.addEventListener('blur', blur)
        return () => {
            document.removeEventListener('pointerdown', fuera, true)
            window.removeEventListener('keydown', esc)
            window.removeEventListener('blur', blur)
        }
    }, [movil, open])

    const grid = (
        <div ref={rowRef} className={styles.swatches}>
            {roles.map((role) => (
                <button key={role.key} type="button" className={styles.swatch} data-open={open === role.key || undefined} aria-expanded={open === role.key} onClick={() => {
                    if (open === role.key) { setOpen(null); return }
                    if (!open && antesDeAbrir) { antesDeAbrir(() => setOpen(role.key)); return }
                    setOpen(role.key)
                }}>
                    <span className={styles.swatchColor} style={{ background: colors[role.key] }} />
                    <span className={styles.swatchLabel}>{role.label}</span>
                </button>
            ))}
        </div>
    )

    if (movil) return (
        <>
            {grid}
            {open && <ColoresIOS value={colors[open]} onChange={pick(open)} className={styles.coloresMovil} cabeza={false} conGuardados={false} />}
        </>
    )

    return (
        <Popover
            trigger={[]}
            placement="rightTop"
            arrow={false}
            open={Boolean(open)}
            content={open && (
                <div ref={popRef} data-text-bar>
                    <ColoresIOS key={open} value={colors[open]} onChange={pick(open)} />
                </div>
            )}
        >
            {grid}
        </Popover>
    )
}

// Aplicar una paleta completa: los 4 colores y el color de los títulos (como
// "Colección de colores" en Ajustes generales).
const palettePatch = (c) => (g) => ({
    colors: { ...g.colors, primary: c.primary, secondary: c.secondary, accent: c.accent, actions: c.actions },
    fonts: { ...g.fonts, titles: { ...g.fonts?.titles, color: c.accent } },
})

const isActivePalette = (colors, c) =>
    same(colors?.primary, c.primary) && same(colors?.secondary, c.secondary) && same(colors?.accent, c.accent) && same(colors?.actions, c.actions)

const Strip = ({ c, size = 'md' }) => (
    <div className={styles.strip} data-size={size}>
        {[c.primary, c.secondary, c.accent, c.actions].map((color, i) => (
            <span key={i} style={{ background: color }} />
        ))}
    </div>
)

/* ── Paleta ── */
export const PalettePanel = ({ invitation, setInvitation, setSaved }) => {
    const { t } = useTranslation()
    const [query, setQuery] = useState('')
    const colors = invitation?.generals?.colors ?? {}

    const roles = [
        { key: 'primary', label: t('build_generals.label_bg') },
        { key: 'secondary', label: t('build_generals.label_contrast') },
        { key: 'accent', label: t('build_generals.label_texts') },
        { key: 'actions', label: t('build_generals.label_accents') },
    ]

    const list = useMemo(() => {
        const q = query.trim().toLowerCase()
        if (!q) return colorCollection
        return colorCollection.filter((c) => c.name.toLowerCase().includes(q) || c.keywords?.some((k) => k.includes(q)))
    }, [query])

    return (
        <>
            <div className={styles.group}>
                <span className={styles.groupLabel}>{t('build_editor.palette_current')}</span>
                <PaletteSwatches colors={colors} roles={roles} setInvitation={setInvitation} setSaved={setSaved} />
            </div>

            <div className={styles.group}>
                <span className={styles.groupLabel}>{t('build_editor.palette_suggested')}</span>
                <label className={styles.search}>
                    <Search size={15} />
                    <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('build_generals.collection_search')} />
                </label>
                <div className={styles.paletteList}>
                    {list.map((c) => {
                        const active = isActivePalette(colors, c)
                        return (
                            <button
                                key={c.name}
                                type="button"
                                className={styles.paletteCard}
                                data-active={active || undefined}
                                onClick={() => patchGenerals(setInvitation, setSaved, palettePatch(c))}
                            >
                                <Strip c={c} />
                                <span className={styles.paletteName}>
                                    {c.name}
                                    {active && <Check size={14} />}
                                </span>
                            </button>
                        )
                    })}
                    {list.length === 0 && <span className={styles.empty}>{t('build_editor.palette_none')}</span>}
                </div>
            </div>
        </>
    )
}

/* ── Texturas ── */
export const TexturesPanel = ({ invitation, setInvitation, setSaved }) => {
    const { t } = useTranslation()
    const { textures, loading } = useTextures()
    const current = invitation?.generals?.texture ?? null
    const pick = (id) => patchGenerals(setInvitation, setSaved, () => ({ texture: id }))

    return (
        <div className={styles.group}>
            <span className={styles.groupLabel}>{t('build_editor.textures_label')}</span>
            <div className={styles.textureGrid}>
                <button type="button" className={styles.texture} data-active={current == null || undefined} onClick={() => pick(null)}>
                    <span className={styles.textureThumb} data-none>
                        <Ban size={22} />
                    </span>
                    <span className={styles.textureName}>{t('build_editor.texture_none')}</span>
                </button>
                {textures.map((tex, i) => (
                    <button key={tex.id} type="button" className={styles.texture} data-active={current === tex.id || undefined} onClick={() => pick(tex.id)}>
                        <span className={styles.textureThumb}>
                            <img alt="" src={tex.image} loading="lazy" />
                        </span>
                        <span className={styles.textureName}>{tex.name || t('build_editor.texture_n', { n: i + 1 })}</span>
                    </button>
                ))}
                {loading && Array.from({ length: 5 }).map((_, i) => (
                    <span key={`s${i}`} className={styles.texture}>
                        <span className={styles.textureThumb} data-loading />
                    </span>
                ))}
            </div>
        </div>
    )
}

/* ── Ideas ── */
// Combinaciones de paleta + tipografías. "Probar" las aplica como un cambio
// más (se deshace con el dock); la textura y el resto no se tocan.
const IDEAS = [
    { id: 'classic', palette: 'Champagne Clásico', titles: 'Playfair Display', body: 'Libre Baskerville' },
    { id: 'romantic', palette: 'Jardín Rosé', titles: 'Dancing Script', body: 'Quicksand' },
    { id: 'modern', palette: 'Arena & Cielo', titles: 'Outfit', body: 'Work Sans' },
    { id: 'night', palette: 'Noche Clásica', titles: 'DM Serif Display', body: 'Open Sans' },
    { id: 'beach', palette: 'Brisa Marina', titles: 'Tangerine', body: 'Comfortaa' },
    { id: 'forest', palette: 'Bosque Blush', titles: 'Monsieur La Doulaise', body: 'Mulish' },
    { id: 'boho', palette: 'Atardecer Terracota', titles: 'Sedan', body: 'Outfit' },
    { id: 'editorial', palette: 'Gris Editorial', titles: 'Anton SC', body: 'Libre Franklin' },
]
    .map((idea) => ({ ...idea, colors: colorCollection.find((c) => c.name === idea.palette) }))
    .filter((idea) => idea.colors)

export const IdeasPanel = ({ invitation, setInvitation, setSaved }) => {
    const { t } = useTranslation()
    const generals = invitation?.generals ?? {}

    const isActive = (idea) =>
        isActivePalette(generals.colors, idea.colors) &&
        generals.fonts?.titles?.typeFace === idea.titles &&
        generals.fonts?.body?.typeFace === idea.body

    const apply = (idea) => patchGenerals(setInvitation, setSaved, (g) => {
        const base = palettePatch(idea.colors)(g)
        return {
            ...base,
            fonts: {
                ...base.fonts,
                titles: { ...base.fonts.titles, typeFace: idea.titles },
                body: { ...g.fonts?.body, typeFace: idea.body },
            },
        }
    })

    return (
        <div className={styles.ideaList}>
            {IDEAS.map((idea) => {
                const c = idea.colors
                const active = isActive(idea)
                return (
                    <div key={idea.id} className={styles.idea} data-active={active || undefined}>
                        <div className={styles.ideaPreview} style={{ background: c.primary }}>
                            <span className={styles.ideaTag}>{c.name}</span>
                            <span className={styles.ideaTitle} style={{ fontFamily: `"${idea.titles}"`, color: c.accent }}>
                                {t('build_editor.idea_sample_title')}
                            </span>
                            <span className={styles.ideaBody} style={{ fontFamily: `"${idea.body}"`, color: c.accent }}>
                                {t('build_editor.idea_sample_body')}
                            </span>
                            <span className={styles.ideaButton} style={{ background: c.actions, color: c.primary, fontFamily: `"${idea.body}"` }}>
                                {t('build_editor.idea_sample_button')}
                            </span>
                        </div>
                        <div className={styles.ideaFoot}>
                            <div className={styles.ideaText}>
                                <span className={styles.ideaName}>{t(`build_editor.idea_${idea.id}`)}</span>
                                <span className={styles.ideaDesc}>{idea.titles} · {idea.body}</span>
                            </div>
                            <button type="button" className={styles.tryButton} data-active={active || undefined} onClick={() => !active && apply(idea)}>
                                {active ? <><Check size={14} /> {t('build_editor.idea_applied')}</> : <><Lightbulb size={14} /> {t('build_editor.idea_try')}</>}
                            </button>
                        </div>
                    </div>
                )
            })}
        </div>
    )
}

/* ── Diseño (handoff "Panel lateral" 4.1) ── */
// Lo que define toda la invitación, en orden de decisión y en un solo
// scroll: Estilos completos (paleta + tipografías de un golpe), Paleta (los
// 4 colores y sugeridas) y Papel de fondo (textura general). Reúne lo que
// antes eran los paneles Ideas, Paleta y Texturas.
const SUGGESTED = 6
// Texturas a la vista: 2 filas de 4 ("Sin textura" + 7), handoff "Panel Diseño organizado".
const PAPERS = 7

// Espacio entre módulos (generals.module_gap, px de la pieza). Sin valor, los 44
// de siempre. Un arrastre = un paso de deshacer.
const ESPACIO_BASE = 44
const ESPACIO_MAX = 160
const EspacioModulos = ({ valor, setInvitation, setSaved }) => {
    const { t } = useTranslation()
    const arrastrando = useRef(false)
    const poner = (v, opts) => patchGenerals(setInvitation, setSaved, () => ({ module_gap: v }), opts)
    const actual = valor ?? ESPACIO_BASE
    return (
        <div className={styles.dpBloque}>
            <div className={styles.dpCabeza}>
                <span className={styles.dpTitulo}>4 · {t('build_editor.design_gap')}</span>
                <span className={styles.dpDato}>{actual === ESPACIO_BASE ? t('build_editor.design_gap_default') : `${actual} px`}</span>
            </div>
            <div className={styles.dpEspacio}>
                <Deslizador
                    aria-label={t('build_editor.design_gap')}
                    min={0}
                    max={ESPACIO_MAX}
                    step={2}
                    value={actual}
                    onChange={(v) => {
                        poner(v, { snapshot: !arrastrando.current })
                        arrastrando.current = true
                    }}
                    onChangeComplete={() => { arrastrando.current = false }}
                />
                <button type="button" className={styles.dpEspacioReset} disabled={actual === ESPACIO_BASE} title={t('build_editor.design_gap_reset')} aria-label={t('build_editor.design_gap_reset')} onClick={() => poner(null)}>
                    <RotateCcw size={17} />
                </button>
            </div>
        </div>
    )
}

export const DesignPanel = ({ invitation, setInvitation, setSaved, movil, plan, onPickColor, colorAbierto, estiloAbierto, onEstiloAbierto, estiloTab, onEstiloTab, estiloFila, onEstiloFila }) => {
    const { t } = useTranslation()
    const { textures, loading } = useTextures()
    const generals = invitation?.generals ?? {}
    const colors = generals.colors ?? {}
    const [allStyles, setAllStyles] = useState(false)
    const stylesOn = Boolean(useAppSetting('editor_design_styles', { enabled: false })?.enabled)
    const [allPalettes, setAllPalettes] = useState(false)
    const [allPapers, setAllPapers] = useState(false)
    const [query, setQuery] = useState('')

    // ── Estilos completos ──
    const styleActive = (idea) =>
        isActivePalette(colors, idea.colors) &&
        generals.fonts?.titles?.typeFace === idea.titles &&
        generals.fonts?.body?.typeFace === idea.body
    const applyStyle = (idea) => patchGenerals(setInvitation, setSaved, (g) => {
        const base = palettePatch(idea.colors)(g)
        return {
            ...base,
            fonts: { ...base.fonts, titles: { ...base.fonts.titles, typeFace: idea.titles }, body: { ...g.fonts?.body, typeFace: idea.body } },
        }
    })

    // ── Paleta ──
    const roles = [
        { key: 'primary', label: t('build_generals.label_bg') },
        { key: 'secondary', label: t('build_generals.label_contrast') },
        { key: 'accent', label: t('build_generals.label_texts') },
        { key: 'actions', label: t('build_generals.label_accents') },
    ]
    const palettes = useMemo(() => {
        const q = query.trim().toLowerCase()
        if (!q) return colorCollection
        return colorCollection.filter((c) => c.name.toLowerCase().includes(q) || c.keywords?.some((k) => k.includes(q)))
    }, [query])

    // ── Papel ──
    const paper = generals.texture ?? null
    const pickPaper = (id) => patchGenerals(setInvitation, setSaved, () => ({ texture: id }))
    // La elegida siempre se ve: si no está entre las primeras, toma el lugar
    // de la última (siguen siendo 3 filas).
    const papers = allPapers ? textures : (() => {
        const first = textures.slice(0, PAPERS)
        const chosen = textures.find((x) => x.id === paper)
        return chosen && !first.includes(chosen) ? [...first.slice(0, PAPERS - 1), chosen] : first
    })()

    // Invitación en PDF con Personalización avanzada: cambiar la paleta de
    // Diseño pregunta si también la afecta. "Sí" = la personalización usa la
    // paleta de Diseño (seguirPaleta); "No" = la suya se queda como se ve
    // (congelarPaleta). Sus cambios por sección, forma y botones no se tocan.
    // Abrir uno de los 4 colores pregunta una vez mientras el panel esté
    // abierto; elegir una paleta sugerida pregunta siempre.
    const decidido = useRef(false)
    const preguntarAvanzado = (aplicar, { siempre = false } = {}) => {
        if (!esPdf(invitation) || !tieneAvanzado(invitation) || (!siempre && decidido.current)) { aplicar(null); return }
        const propia = tienePaletaPropia(invitation)
        Modal.confirm({
            title: t('pdf_estilo.pregunta_titulo'),
            content: t(propia ? 'pdf_estilo.pregunta_propia' : 'pdf_estilo.pregunta_sigue'),
            okText: t('pdf_estilo.pregunta_si'),
            cancelText: t('pdf_estilo.pregunta_no'),
            centered: true,
            maskClosable: false,
            onOk: () => { decidido.current = true; aplicar(true) },
            onCancel: () => { decidido.current = true; aplicar(false) },
        })
    }
    const ajusteAvanzado = (afecta) => (prev) => (afecta == null ? prev : afecta ? seguirPaleta(prev) : congelarPaleta(prev))
    const elegirPaleta = (c) => preguntarAvanzado((afecta) => {
        // Un solo paso de deshacer: la decisión y la paleta nueva juntas.
        setInvitation((prev) => {
            const n = ajusteAvanzado(afecta)(prev)
            return { ...n, generals: { ...n.generals, ...palettePatch(c)(n.generals) } }
        })
        setSaved(false)
    }, { siempre: true })
    const antesDeAbrirColor = (abrir) => preguntarAvanzado((afecta) => {
        if (afecta != null) {
            setInvitation(ajusteAvanzado(afecta))
            setSaved(false)
        }
        abrir()
    })
    // La paleta sugerida que coincide con la actual (o null = personalizada).
    const paletaActiva = colorCollection.find((c) => isActivePalette(colors, c)) ?? null
    // "Ver todas" / "Ver menos" en el mismo lugar, con el chevron que gira.
    const verTodas = (open, setOpen) => (
        <button type="button" className={styles.dpVerTodas} onClick={() => setOpen(!open)} aria-expanded={open}>
            {open ? t('build_editor.design_less') : t('build_editor.design_see_all_f')}
            <ChevronDown size={16} data-open={open || undefined} />
        </button>
    )
    const more = (open, setOpen, label) => (
        <button type="button" className={styles.more} onClick={() => setOpen(!open)}>
            {open ? t('build_editor.design_less') : label} <ChevronRight size={14} data-open={open || undefined} />
        </button>
    )

    // Modo avanzado (invitación en PDF): el panel enseña solo la Edición
    // avanzada; paletas y texturas regresan al salir.
    const estiloPdf = esPdf(invitation) && !movil && onPickColor
        ? (
            <EstiloAvanzado
                invitation={invitation}
                setInvitation={setInvitation}
                setSaved={setSaved}
                plan={plan}
                onPickColor={onPickColor}
                colorAbierto={colorAbierto}
                abierto={estiloAbierto}
                onAbierto={onEstiloAbierto}
                tab={estiloTab}
                onTab={onEstiloTab}
                fila={estiloFila}
                onFila={onEstiloFila}
            />
        )
        : null
    if (estiloPdf && estiloAbierto) return estiloPdf

    return (
        <>
            {/* 1 · Estilos completos: oculto hasta prenderlo en el admin
                (app_settings.editor_design_styles; ahí se subirán los diseños). */}
            {stylesOn && <div className={styles.designBlock}>
                <div className={styles.blockHead}>
                    <span className={styles.blockTitle}>{t('build_editor.design_styles')}</span>
                    {more(allStyles, setAllStyles, t('build_editor.design_see_all'))}
                </div>
                <div className={`${allStyles ? styles.styleGrid : styles.styleRow} scroll-invitation`}>
                    {IDEAS.map((idea) => {
                        const c = idea.colors
                        const active = styleActive(idea)
                        return (
                            <button key={idea.id} type="button" className={styles.styleCard} data-active={active || undefined} onClick={() => !active && applyStyle(idea)} title={t(`build_editor.idea_${idea.id}`)}>
                                <span className={styles.stylePreview} style={{ background: c.primary }}>
                                    <span style={{ fontFamily: `"${idea.titles}"`, color: c.accent }} className={styles.styleAa}>Aa</span>
                                    <span className={styles.styleAccent} style={{ background: c.actions }} />
                                </span>
                                <span className={styles.styleName}>{t(`build_editor.idea_${idea.id}`)}</span>
                            </button>
                        )
                    })}
                </div>
            </div>}

            {/* Handoff "Panel Diseño organizado": bloques numerados, más cortos. */}
            {/* 1 · Paleta actual */}
            <div className={styles.dpBloque}>
                <div className={styles.dpCabeza}>
                    <span className={styles.dpTitulo}>1 · {t('build_editor.design_current_palette')}</span>
                    <span className={styles.dpDato}>{paletaActiva?.name ?? t('build_editor.design_custom_palette')}</span>
                </div>
                <div className={styles.dpPaletaActual}>
                    <PaletteSwatches colors={colors} roles={roles} setInvitation={setInvitation} setSaved={setSaved} movil={movil} antesDeAbrir={antesDeAbrirColor} />
                </div>
            </div>

            {/* 2 · Paletas sugeridas (una barra de 4 por paleta; 6 y "Ver todas" en el mismo lugar) */}
            <div className={styles.dpBloque}>
                <div className={styles.dpCabeza}>
                    <span className={styles.dpTitulo}>2 · {t('build_editor.design_suggested')}</span>
                    <span className={styles.dpDato}>{t('build_editor.design_palettes_count', { n: colorCollection.length })}</span>
                </div>
                {allPalettes && (
                    <label className={styles.search}>
                        <Search size={15} />
                        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('build_generals.collection_search')} />
                    </label>
                )}
                <div className={styles.dpPaletas}>
                    {(allPalettes ? palettes : colorCollection.slice(0, SUGGESTED)).map((c) => {
                        const active = isActivePalette(colors, c)
                        return (
                            <button key={c.name} type="button" className={styles.dpPaleta} data-active={active || undefined} aria-pressed={active} onClick={() => elegirPaleta(c)}>
                                <span className={styles.dpBarra}>
                                    {[c.primary, c.secondary, c.accent, c.actions].map((color, i) => <span key={i} style={{ background: color }} />)}
                                </span>
                                <span className={styles.dpNombre}>{c.name}</span>
                            </button>
                        )
                    })}
                </div>
                {allPalettes && palettes.length === 0 && <span className={styles.empty}>{t('build_editor.palette_none')}</span>}
                {verTodas(allPalettes, (v) => { setAllPalettes(v); setQuery('') })}
            </div>

            {/* 3 · Textura (cuadros 1:1; 8 y "Ver todas" en el mismo lugar) */}
            <div className={styles.dpBloque}>
                <div className={styles.dpCabeza}>
                    <span className={styles.dpTitulo}>3 · {t('build_editor.design_texture')}</span>
                    <span className={styles.dpDato}>{paper == null ? t('build_editor.texture_none') : textures.find((x) => x.id === paper)?.name ?? ''}</span>
                </div>
                <div className={styles.dpTexturas}>
                    <button type="button" className={styles.dpTextura} data-active={paper == null || undefined} data-none onClick={() => pickPaper(null)} title={t('build_editor.texture_none')}>
                        <Ban size={22} />
                    </button>
                    {papers.map((tex) => (
                        <button key={tex.id} type="button" className={styles.dpTextura} data-active={paper === tex.id || undefined} onClick={() => pickPaper(tex.id)} title={tex.name}>
                            <img alt="" src={tex.image} loading="lazy" />
                        </button>
                    ))}
                    {loading && Array.from({ length: PAPERS }).map((_, i) => <span key={`s${i}`} className={styles.dpTextura} data-loading />)}
                </div>
                {textures.length > PAPERS && verTodas(allPapers, setAllPapers)}
            </div>

            {/* 4 · Espacio entre módulos (un PDF no tiene módulos) */}
            {!esPdf(invitation) && <EspacioModulos valor={generals.module_gap} setInvitation={setInvitation} setSaved={setSaved} />}

            {/* 4 · Dock y secciones: la Personalización avanzada (solo PDF,
                escritorio) en un bloque propio. */}
            {estiloPdf && (
                <div className={styles.dpBloque}>
                    <div className={styles.dpCabeza}>
                        <span className={styles.dpTitulo}>4 · {t('build_editor.design_dock')}</span>
                    </div>
                    <button type="button" className={styles.dpAvanzada} onClick={() => onEstiloAbierto?.(true)}>
                        <span className={styles.dpAvanzadaTextos}>
                            <span className={styles.dpAvanzadaTitulo}>{t('pdf_estilo.titulo')}</span>
                            <span className={styles.dpAvanzadaSub}>{t('pdf_estilo.sub_auto')}</span>
                        </span>
                        <ChevronRight size={18} />
                    </button>
                </div>
            )}
        </>
    )
}
