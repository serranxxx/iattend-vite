import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Input, Popover, Segmented, Select, Switch } from 'antd'
import { AlignJustify, ArrowDown, ImageIcon, SlidersHorizontal, Stamp, ChevronLeft, ChevronRight, Contrast, Droplet, Grip, PencilOff, Square, SquareDashed, SquareSquare, SquareStack, ArrowUp, Ban, Blend, BringToFront, CircleAlert, Copy, Link2, RectangleHorizontal, CopyPlus, Crop, Eye, EyeOff, FlipHorizontal2, FlipVertical2, Group, Layers, Lock, LockOpen, Pin, PinOff, RotateCw, Scaling, Sparkle, SendToBack, SquareRoundCorner, Trash2, Ungroup } from 'lucide-react'
import { useFonts } from '../../../../context/FontsContext'
import { useTextures } from '../../../../context/TexturesContext'
import { fonts as fallbackFonts } from '../../../../helpers/assets/fonts'
import { LiveSlider } from './barControls'
import { grosorVisible, parcheCandado, parcheGrosor, useVector } from '../../../Editor/vector'
import styles from './ElementBar.module.css'
import { AquiEstas, Btn, Desliza, Esquina, Flecha, Mini, Punto } from './barraAjustes'
import { useAnchoSuave } from './useAnchoSuave'
import { ajustesDe } from '../../../Editor/figuras'
import pincel from '../../../SideEvents/Workspace/AjustesPincel.module.css'
import { BarraOpacidad, Garabato } from '../../../SideEvents/Workspace/AjustesPincel'
import { AR_TRANSPARENTE, ESTILOS_BOTON, GROSORES_BORDE, destinoBoton, esCopiar, esTransparente, estiloBoton, estiloMuestra, linkDeBoton } from '../../Pdf/botonesPdf'

// Barra de propiedades del elemento suelto elegido en la pieza (arriba del
// teléfono, como en Canva): color, borde, esquinas, voltear y transparencia;
// en los textos, además, la tipografía; las capas (`onCapa`) y, al
// final, bloquear, duplicar y eliminar (`acciones`). El color se elige en el
// panel lateral (ColorPanel).

const BOX_SHAPES = new Set(['square', 'rect'])
const STROKE_STYLES = [
    { id: 'none', sample: null },
    { id: 'solid', sample: 'solid' },
    { id: 'dashed', sample: 'dashed' },
    { id: 'dotted', sample: 'dotted' },
]

// Es la barra del elemento elegido de todos los editores (EditorShell). En
// la invitación pasa `acciones` ({ onCandado, onDuplicar, onEliminar }); un
// side event / Pop pasa `group` y suma en la barra tamaño,
// giro, ocultar, duplicar y quitar (con varios elegidos, `group.count`, solo
// van esos y la transparencia):
//   { count, onScale(w, o), onRotate(rot, o), hidden, onToggleHidden,
//     fijo, onToggleFijo (Pop: pin = anclado a la página, sube con el scroll sin zoom),
//     canDuplicate, onDuplicate, onRemove }
// `pieceWidth`: ancho de la pieza en px (vectores: grosor fijo sin brincos).
// Grosor del trazo + transparencia en una sola hoja (como la del pincel,
// AjustesPincel): cinco grosores ya hechos y la barra de opacidad del color.
const VECTOR_GROSORES = [1, 2, 3.5, 6, 10]
const SHAPE_GROSORES = [1, 2, 4, 7, 12]
// Orden del elemento en su sección (Editor/moverCapa.js).
const CAPAS = [
    { id: 'front', Icon: BringToFront },
    { id: 'up', Icon: ArrowUp },
    { id: 'down', Icon: ArrowDown },
    { id: 'back', Icon: SendToBack },
]
const cercanoA = (lista, v) => lista.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a), lista[0])
const TrazoYOpacidad = ({ grosores, grosor, onGrosor, color, opacity, onOpacity, t }) => {
    const actual = grosor > 0 ? cercanoA(grosores, grosor) : null
    return (
        <div className={pincel.ajustes}>
            <span className={styles.popLabel}>{t('build_editor.eb_stroke_width')}</span>
            <div className={pincel.grosores} role="radiogroup" aria-label={t('build_editor.eb_stroke_width')}>
                {grosores.map((g) => (
                    <button
                        key={g}
                        type="button"
                        role="radio"
                        aria-checked={actual === g}
                        aria-label={`${g} px`}
                        className={pincel.grosor}
                        data-on={actual === g || undefined}
                        onClick={() => onGrosor(g)}
                    >
                        <Garabato ancho={Math.max(1.4, g * (8 / grosores[grosores.length - 1]))} />
                    </button>
                ))}
            </div>
            {/* Sin onOpacity (vectores): la transparencia va en su botón de la barra. */}
            {onOpacity && (
                <>
                    <span className={styles.popLabel}>{t('build_editor.eb_opacity')}</span>
                    <BarraOpacidad color={color} value={opacity} label={t('build_editor.eb_opacity')} onChange={onOpacity} />
                </>
            )}
        </div>
    )
}

// Botón (invitación en PDF): su texto y qué hace al tocarlo, abrir un link o
// copiar un texto (`accion: 'copiar'`). Se escriben aquí y se guardan al
// salir del campo o con Enter (un solo paso de deshacer).
const TextoYLink = ({ item, onPatch, t }) => {
    const [texto, setTexto] = useState(item.text ?? '')
    const [url, setUrl] = useState(item.url ?? '')
    const [copiar, setCopiar] = useState(item.copiar ?? '')
    useEffect(() => { setTexto(item.text ?? ''); setUrl(item.url ?? ''); setCopiar(item.copiar ?? '') }, [item.id])
    const copia = esCopiar(item)
    const guardar = () => {
        const cambios = {}
        if (texto !== (item.text ?? '')) cambios.text = texto
        if (!copia && url.trim() !== (item.url ?? '')) cambios.url = url.trim()
        if (copia && copiar.trim() !== (item.copiar ?? '')) cambios.copiar = copiar.trim()
        if (Object.keys(cambios).length) onPatch(cambios)
    }
    const link = linkDeBoton(url)
    return (
        <div className={styles.botonForm}>
            <Segmented
                block
                size="small"
                value={copia ? 'copiar' : 'link'}
                onChange={(v) => onPatch(v === 'copiar' ? { accion: 'copiar', copiar: copiar.trim() } : { accion: null })}
                options={[
                    { value: 'link', label: <span className={styles.botonAccion}><Link2 size={13} /> {t('build_editor.btn_action_link')}</span> },
                    { value: 'copiar', label: <span className={styles.botonAccion}><Copy size={13} /> {t('build_editor.btn_action_copy')}</span> },
                ]}
            />
            <label className={styles.botonCampo}>
                {/* Transparente: el texto no se ve, solo lo lee el lector de pantalla y Capas. */}
                <span className={styles.popLabel}>{t(esTransparente(item) ? 'build_editor.btn_text_hidden' : 'build_editor.btn_text')}</span>
                <Input value={texto} maxLength={40} placeholder={t('build_editor.btn_default_text')} onChange={(e) => setTexto(e.target.value)} onBlur={guardar} onPressEnter={guardar} />
            </label>
            {copia ? (
            <label className={styles.botonCampo}>
                <span className={styles.popLabel}>{t('build_editor.btn_copy_text')}</span>
                <Input.TextArea
                    value={copiar}
                    autoSize={{ minRows: 1, maxRows: 4 }}
                    maxLength={500}
                    placeholder={t('build_editor.btn_copy_placeholder')}
                    onChange={(e) => setCopiar(e.target.value)}
                    onBlur={guardar}
                />
                <span className={styles.botonAyuda}>{t('build_editor.btn_copy_hint')}</span>
            </label>
            ) : (
            <label className={styles.botonCampo}>
                <span className={styles.popLabel}>{t('build_editor.btn_link')}</span>
                <Input
                    value={url}
                    placeholder="https://…"
                    prefix={<Link2 size={14} />}
                    status={url.trim() && !link ? 'warning' : undefined}
                    onChange={(e) => setUrl(e.target.value)}
                    onBlur={guardar}
                    onPressEnter={guardar}
                />
                <span className={styles.botonAyuda} data-aviso={(url.trim() && !link) || undefined}>
                    {url.trim() && !link ? t('build_editor.btn_link_invalid') : t('build_editor.btn_link_hint')}
                </span>
            </label>
            )}
            {!copia && link && /^https?:/i.test(link) && (
                <a className={styles.botonProbar} href={link} target="_blank" rel="noopener noreferrer">{t('build_editor.btn_try')}</a>
            )}
        </div>
    )
}

// `soloAcciones` (texto suelto de un Pop): solo las acciones del grupo (giro,
// agrupar, anclar, ocultar, duplicar, quitar), para ir al final de la barra
// de texto (TextBar `extra`), que ya trae tamaño, color y transparencia.
// Nivel de arriba de cada nivel de la barra de una figura (‹ y Esc regresan a él).
const PADRE = { lineas: 'figura', textura: 'figura', selloTextura: 'sello' }

// Cuadro punteado (líneas en puntos).
const CuadroPuntos = () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="0.1 4.2" aria-hidden><rect x="4" y="4" width="16" height="16" rx="3" /></svg>
)

export const ElementBar = ({ item, accent, onPatch, onPickColor, colorOpen, onCapa = null, puedeCapa = null, acciones: deLaPieza = null, onRecortar = null, conFundir = false, onFotoFigura = null, onEncuadrarFigura = null, onAjuste = null, group = null, pieceWidth = 390, soloAcciones = false, popExterno = null, openExterno = null, prefijo = null }) => {
    const { t } = useTranslation()
    const { fonts: activeFonts } = useFonts()
    const fontOptions = activeFonts.length ? activeFonts : fallbackFonts
    const [open, setOpen] = useState(null)
    // Ajuste que transforma la barra hasta "Listo" (o Esc): null | 'esquinas' | 'capas'.
    const [modo, setModo] = useState(null)
    // Texto que también es elemento: qué herramientas enseña la fila (se
    // recuerda mientras siga elegido el mismo elemento).
    const [modoBarra, setModoBarra] = useState('texto')
    useEffect(() => { setOpen(null); setModo(null); setModoBarra('texto') }, [item.id])
    // Abrir otro ajuste de la barra (avisa, p. ej., para dejar de elegir la foto).
    useEffect(() => { if (open || modo) onAjuste?.() }, [open, modo])
    useEffect(() => {
        if (!modo) return
        const onKey = (e) => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); setModo(e.key === 'Escape' ? (PADRE[modo] ?? null) : null); setOpen(null) } }
        window.addEventListener('keydown', onKey, true)
        return () => window.removeEventListener('keydown', onKey, true)
    }, [modo])
    const barraRef = useAnchoSuave(modo)

    const multi = (group?.count ?? 1) > 1
    const isShape = item.kind === 'shape' && !multi
    const isVector = item.kind === 'icon' && item.vector && !multi
    const isBoton = item.kind === 'boton' && !multi
    // Figura (Editor/figuras.js): color, línea, y en "Ajustes" tono, sombra,
    // líneas grabadas y textura; con hueco, su foto; el sobre abierto, su sello.
    const isFigura = item.kind === 'figura' && !multi
    const fig = isFigura ? ajustesDe(item) : null
    const { textures: texturas = [] } = useTextures()
    const vector = useVector(isVector ? item.src : null)
    const sw = item.strokeWidth ?? 0
    const radioMax = Math.max(10, Math.round((item.w ?? 40) * 1.95))
    const fill = item.color === 'transparent' ? null : item.color || accent

    // `off`: el ajuste no aplica todavía (botón apagado, sin desplegable).
    const pop = (id, content, trigger, off = false) => (off ? trigger : (
        <Popover
            open={open === id}
            onOpenChange={(v) => setOpen(v ? id : null)}
            trigger="click"
            placement="bottom"
            arrow={false}
            // data-text-bar: 32 px de redondeo (escritorio) y tarjeta flotante a lo ancho (celular).
            content={<div className={styles.pop} data-text-bar onMouseDown={(e) => e.stopPropagation()}>{content}</div>}
        >
            {trigger}
        </Popover>
    ))

    // Popovers de la barra que la contiene (TextBar) cuando va embebida.
    const popUsado = popExterno ?? pop
    const abierto = popExterno ? openExterno : open
    const acciones = group && (
                <>
                    {!soloAcciones && popUsado('size', (
                        <LiveSlider label={t('side_events.stickers_size')} value={Math.round(item.w)} min={5} max={200} format={(v) => `${v}%`} onChange={group.onScale} />
                    ), (
                        <button type="button" className={styles.iconBtn} data-on={abierto === 'size' || undefined} title={t('side_events.stickers_size')}>
                            <Scaling size={18} />
                        </button>
                    ))}
                    {popUsado('rot', (
                        <LiveSlider label={t('side_events.stickers_rotation')} value={Math.round(item.rot ?? 0)} min={-180} max={180} format={(v) => `${v}°`} onChange={group.onRotate} />
                    ), (
                        <button type="button" className={styles.iconBtn} data-on={abierto === 'rot' || undefined} title={t('side_events.stickers_rotation')}>
                            <RotateCw size={18} />
                        </button>
                    ))}
                    {/* Grupos de capas (Pop): con varios elegidos, Agrupar; con un
                        grupo elegido, Desagrupar. */}
                    {(group.onAgrupar || group.onDesagrupar) && (
                        <>
                            <span className={styles.divider} />
                            <button type="button" className={styles.textBtn} title={group.onDesagrupar ? '⇧⌘G' : '⌘G'} onClick={group.onDesagrupar ?? group.onAgrupar}>
                                {group.onDesagrupar ? <Ungroup size={17} /> : <Group size={17} />}
                                {t(group.onDesagrupar ? 'side_events.layers_ungroup' : 'side_events.layers_group')}
                            </button>
                        </>
                    )}
                    <span className={styles.divider} />
                    {group.onToggleFijo && (
                        <button
                            type="button"
                            className={styles.iconBtn}
                            data-on={group.fijo || undefined}
                            aria-pressed={!!group.fijo}
                            title={t(group.fijo ? 'side_events.stickers_unpin' : 'side_events.stickers_pin')}
                            onClick={group.onToggleFijo}
                        >
                            {group.fijo ? <PinOff size={18} /> : <Pin size={18} />}
                        </button>
                    )}
                    <button type="button" className={styles.iconBtn} data-on={group.hidden || undefined} title={t(group.hidden ? 'side_events.stickers_show' : 'side_events.stickers_hide')} onClick={group.onToggleHidden}>
                        {group.hidden ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                    <button
                        type="button"
                        className={styles.iconBtn}
                        title={t('side_events.stickers_duplicate')}
                        aria-disabled={!group.canDuplicate || undefined}
                        data-off={!group.canDuplicate || undefined}
                        onClick={() => group.canDuplicate && group.onDuplicate()}
                    >
                        <CopyPlus size={18} />
                    </button>
                    <button type="button" className={styles.iconBtn} title={t('side_events.stickers_remove')} onClick={group.onRemove}>
                        <Trash2 size={18} />
                    </button>
                </>
            )

    if (soloAcciones) return acciones

    const salir = () => { setModo(null); setOpen(null) }
    const listo = <button type="button" className={styles.recorteListo} onClick={salir}>{t('build_editor.crop_done')}</button>

    // ── Esquinas: tres atajos y el radio exacto (hasta la mitad del ancho: con 1:1, círculo). ──
    if (modo === 'esquinas') {
        const radio = Math.min(item.radius ?? 0, radioMax)
        const atajos = [['rectas', 0], ['suaves', Math.min(20, radioMax)], ['redondas', radioMax]]
        return (
            <div ref={barraRef} className={styles.bar} data-edit-keep data-text-bar>
                <AquiEstas><Esquina r="suaves" /></AquiEstas>
                {atajos.map(([id, v]) => (
                    <Btn key={id} tip={t(`build_editor.sep_esquinas_${id}`)} data-on={radio === v || undefined} onClick={() => onPatch({ radius: v || undefined })}>
                        <Esquina r={id} />
                    </Btn>
                ))}
                <span className={styles.divider} />
                {pop('radius', (
                    <div className={styles.mini}><Mini etiqueta={t('build_editor.sep_radio')} valor={`${radio} px`} value={radio} min={0} max={radioMax} onChange={(v, o) => onPatch({ radius: v }, o)} /></div>
                ), (
                    <button type="button" className={styles.textBtn} data-on={open === 'radius' || undefined}>
                        <Esquina r="suaves" /> {radio} px <Flecha abierto={open === 'radius'} />
                    </button>
                ))}
                {listo}
            </div>
        )
    }

    // ── Figuras: los ajustes son niveles de la barra (handoff "Relieve, sombra y
    // textura sin tapar la invitación"). Figura / Sello: Relieve ▾ · Sombra ▾ ·
    // Líneas › · Textura › · Listo. ‹ regresa un nivel; Listo cierra todo.
    if (isFigura && (modo === 'figura' || modo === 'sello')) {
        const sel = modo === 'sello'
        const tono = sel ? fig.selloTono : fig.tono
        const sombra = sel ? fig.selloSombra : fig.sombra
        const pTex = sel ? 'selloTextura' : 'textura'
        return (
            <div ref={barraRef} className={styles.bar} data-edit-keep data-text-bar>
                <Btn tip={t('build_editor.sep_volver')} variante={styles.volverBtn} onClick={salir}>
                    <ChevronLeft size={15} />{sel ? <Stamp size={18} /> : <SlidersHorizontal size={18} />}
                </Btn>
                <span className={styles.divider} />
                {sel && (
                    <>
                        <Btn tip={t('figuras.sello')} data-on={fig.sello || undefined} onClick={() => onPatch({ sello: !fig.sello })}>
                            <Stamp size={18} />
                        </Btn>
                        <Btn tip={t('figuras.color_sello')} variante={styles.swatchBtn} data-on={colorOpen === 'colorSello' || undefined} onClick={() => onPickColor('colorSello')}>
                            <span className={styles.swatch} style={{ background: fig.colorSello }} />
                        </Btn>
                        <span className={styles.divider} />
                    </>
                )}
                {pop('tono', (
                    <div className={styles.mini}><Mini etiqueta={t('figuras.tono')} valor={`${tono}%`} value={tono} min={0} max={100} onChange={(v, o) => onPatch({ [sel ? 'selloTono' : 'tono']: v }, o)} /></div>
                ), (
                    <Btn tip={t('figuras.tono')} variante={styles.textBtn} data-on={open === 'tono' || undefined}>
                        <SquareSquare size={18} /><Flecha abierto={open === 'tono'} />{tono !== 60 && <Punto />}
                    </Btn>
                ))}
                {pop('sombra', (
                    <div className={styles.mini}><Mini etiqueta={t('figuras.sombra')} valor={`${sombra}%`} value={sombra} min={0} max={100} onChange={(v, o) => onPatch({ [sel ? 'selloSombra' : 'sombra']: v }, o)} /></div>
                ), (
                    <Btn tip={t('figuras.sombra')} variante={styles.textBtn} data-on={open === 'sombra' || undefined}>
                        <SquareStack size={18} /><Flecha abierto={open === 'sombra'} />{sombra !== 45 && <Punto />}
                    </Btn>
                ))}
                <span className={styles.divider} />
                {!sel && !fig.f.sinLinea && (
                    <Btn tip={t('figuras.lineas')} variante={styles.textBtn} onClick={() => { setOpen(null); setModo('lineas') }}>
                        <SquareDashed size={18} /><ChevronRight size={14} />{(!fig.lineas || fig.lineaEstilo || fig.lineaOp !== 90) && <Punto />}
                    </Btn>
                )}
                <Btn tip={t('figuras.textura')} variante={styles.textBtn} onClick={() => { setOpen(null); setModo(pTex) }}>
                    <Grip size={18} /><ChevronRight size={14} />{(fig[`${pTex}Img`] || !fig[pTex] || fig[`${pTex}Op`] !== 30) && <Punto />}
                </Btn>
                {listo}
            </div>
        )
    }

    // ── Líneas grabadas: sin líneas · los cuatro estilos · Opacidad ▾. ──
    if (isFigura && modo === 'lineas') {
        const estilo = fig.lineaEstilo ?? 'auto'
        const ESTILOS = [['auto', <SquareSquare key="a" size={18} />], ['solida', <Square key="s" size={18} />], ['guiones', <SquareDashed key="g" size={18} />], ['puntos', <CuadroPuntos key="p" />]]
        return (
            <div ref={barraRef} className={styles.bar} data-edit-keep data-text-bar>
                <Btn tip={t('build_editor.sep_volver')} variante={styles.volverBtn} onClick={() => { setOpen(null); setModo('figura') }}>
                    <ChevronLeft size={15} /><SquareDashed size={18} />
                </Btn>
                <span className={styles.divider} />
                <Btn tip={t('figuras.sin_lineas')} data-on={!fig.lineas || undefined} onClick={() => onPatch({ lineas: !fig.lineas })}>
                    <PencilOff size={18} />
                </Btn>
                <span className={styles.divider} />
                {ESTILOS.map(([id, icono]) => (
                    <Btn key={id} tip={t(`figuras.linea_${id}`)} data-on={(fig.lineas && estilo === id) || undefined} data-off={!fig.lineas || undefined} onClick={() => onPatch({ lineas: true, lineaEstilo: id === 'auto' ? null : id })}>
                        {icono}
                    </Btn>
                ))}
                <span className={styles.divider} />
                {pop('lineaOp', (
                    <div className={styles.mini}><Mini etiqueta={t('figuras.linea_opacidad')} valor={`${fig.lineaOp}%`} value={fig.lineaOp} min={0} max={100} step={5} onChange={(v, o) => onPatch({ lineas: true, lineaOp: v }, o)} /></div>
                ), (
                    <Btn tip={t('figuras.linea_opacidad')} variante={styles.textBtn} data-on={open === 'lineaOp' || undefined}>
                        <Droplet size={18} /><Flecha abierto={open === 'lineaOp'} />{fig.lineaOp !== 90 && <Punto />}
                    </Btn>
                ))}
                {listo}
            </div>
        )
    }

    // ── Textura (de la figura o del sello): ninguna · grano · las del menú de texturas, en fila. ──
    if (isFigura && (modo === 'textura' || modo === 'selloTextura')) {
        const p = modo
        const on = fig[p]
        const img = fig[`${p}Img`]
        return (
            <div ref={barraRef} className={styles.bar} data-edit-keep data-text-bar>
                <Btn tip={t('build_editor.sep_volver')} variante={styles.volverBtn} onClick={() => { setOpen(null); setModo(PADRE[p]) }}>
                    <ChevronLeft size={15} /><Grip size={18} />
                </Btn>
                <span className={styles.divider} />
                <div className={styles.texFila}>
                    <Desliza>
                        <Btn tip={t('build_editor.texture_none')} variante={styles.texMini} data-on={!on || undefined} onClick={() => onPatch({ [p]: false, [`${p}Img`]: null, [`${p}Id`]: null })}>
                            <Ban size={16} />
                        </Btn>
                        <Btn tip={t('figuras.grano')} variante={styles.texMini} data-on={(on && !img) || undefined} onClick={() => onPatch({ [p]: true, [`${p}Img`]: null, [`${p}Id`]: null })}>
                            <span className={styles.texGrano} />
                        </Btn>
                        {texturas.map((tex, i) => (
                            <Btn key={tex.id} tip={tex.name || t('build_editor.texture_n', { n: i + 1 })} variante={styles.texMini} data-on={(on && img && item[`${p}Id`] === tex.id) || undefined} onClick={() => onPatch({ [p]: true, [`${p}Id`]: tex.id, [`${p}Img`]: tex.image, [`${p}Blend`]: tex.blend || 'multiply' })}>
                                <img src={tex.image} alt="" loading="lazy" />
                            </Btn>
                        ))}
                    </Desliza>
                </div>
                <span className={styles.divider} />
                {pop('texOp', (
                    <div className={styles.mini}><Mini etiqueta={t('build_editor.texture_intensity')} valor={`${fig[`${p}Op`]}%`} value={fig[`${p}Op`]} min={5} max={100} step={5} onChange={(v, o) => onPatch({ [p]: true, [`${p}Op`]: v }, o)} /></div>
                ), (
                    <Btn tip={t('build_editor.texture_intensity')} variante={styles.textBtn} data-on={open === 'texOp' || undefined} aria-disabled={!on || undefined} data-off={!on || undefined}>
                        <Contrast size={18} /><Flecha abierto={open === 'texOp'} />
                    </Btn>
                ), !on)}
                {listo}
            </div>
        )
    }

    // ── Capas: las cuatro acciones a la vista, para subir o bajar varias veces. ──
    if (modo === 'capas') {
        return (
            <div ref={barraRef} className={styles.bar} data-edit-keep data-text-bar>
                <AquiEstas><Layers size={18} /></AquiEstas>
                {CAPAS.map((capa) => {
                    const off = puedeCapa ? !puedeCapa(capa.id) : false
                    return (
                        <Btn key={capa.id} tip={t(`build_editor.eb_layer_${capa.id}`)} aria-disabled={off || undefined} data-off={off || undefined} onClick={() => !off && onCapa(capa.id)}>
                            <capa.Icon size={18} />
                        </Btn>
                    )
                })}
                <span className={styles.divider} />
                {listo}
            </div>
        )
    }

    const opacidad = Math.round((item.opacity ?? 1) * 100)

    return (
        <div ref={barraRef} className={styles.bar} data-edit-keep data-text-bar>
            {multi && <span className={styles.barCount}>{t('side_events.stickers_selected', { n: group.count })}</span>}
            {/* Texto suelto (texto que también es elemento): selector Texto | Objeto
                que cambia toda la fila entre la barra de texto (prefijo) y las
                herramientas del elemento. */}
            {prefijo && (
                <>
                    <span className={styles.modoBarra} role="tablist" data-tema-propio>
                        {['texto', 'objeto'].map((m) => (
                            <button key={m} type="button" role="tab" aria-selected={modoBarra === m} className={styles.modoBarraBtn} data-on={modoBarra === m || undefined} onClick={() => { setOpen(null); setModoBarra(m) }}>
                                {t(`build_editor.eb_modo_${m}`)}
                            </button>
                        ))}
                    </span>
                    <span className={styles.divider} />
                </>
            )}
            {prefijo && modoBarra === 'texto' ? prefijo : (<>
            {/* Botón con link (PDF): texto y link, fondo, texto, borde y estilo. */}
            {isBoton && (
                <>
                    {pop('link', <TextoYLink item={item} onPatch={onPatch} t={t} />, (
                        <button type="button" className={styles.textBtn} data-on={open === 'link' || undefined} title={t('build_editor.btn_link')}>
                            {esCopiar(item) ? <Copy size={17} /> : <Link2 size={17} />}
                            <span className={styles.botonEtiqueta}>{item.text?.trim() || t(esTransparente(item) ? 'build_editor.btn_style_transparente' : 'build_editor.lp_el_boton')}</span>
                            {!destinoBoton(item) && <CircleAlert size={14} className={styles.botonFalta} aria-label={t(esCopiar(item) ? 'build_editor.btn_no_copy' : 'build_editor.btn_no_link')} />}
                        </button>
                    ))}
                    <span className={styles.divider} />
                    {/* Transparente: sin colores ni borde (no se ve). */}
                    {!esTransparente(item) && (<>
                    <button type="button" className={styles.swatchBtn} data-on={colorOpen === 'bg' || undefined} title={t('build_editor.btn_bg_color')} onClick={() => onPickColor('bg')}>
                        <span className={styles.swatch} style={{ background: item.bg || accent }} />
                    </button>
                    <button type="button" className={styles.swatchBtn} data-on={colorOpen === 'color' || undefined} title={t('build_editor.btn_text_color')} onClick={() => onPickColor('color')}>
                        <span className={styles.swatchTexto} style={{ color: item.color || '#FFFFFF', background: item.bg || accent }}>A</span>
                    </button>
                    <button type="button" className={styles.swatchBtn} data-on={colorOpen === 'stroke' || undefined} title={t('build_editor.btn_border_color')} onClick={() => onPickColor('stroke')}>
                        <span className={styles.ring} style={{ borderColor: (item.strokeWidth ?? 0) > 0 ? item.stroke || accent : '#D9D6D0' }} />
                    </button>
                    </>)}
                    {pop('btnstyle', (
                        <>
                            <span className={styles.popLabel}>{t('build_editor.btn_style')}</span>
                            <div className={styles.botonEstilos}>
                                {ESTILOS_BOTON.map((estilo) => (
                                    <button
                                        key={estilo}
                                        type="button"
                                        className={styles.botonEstilo}
                                        data-on={estiloBoton(item) === estilo || undefined}
                                        // A transparente: alto libre (ar). De transparente a otro: el alto vuelve a ser el del texto.
                                        onClick={() => onPatch(estilo === 'transparente'
                                            ? { variant: estilo, ar: item.ar ?? AR_TRANSPARENTE }
                                            : { variant: estilo })}
                                    >
                                        <span className={styles.botonMuestra} style={estiloMuestra({ ...item, variant: estilo })}>Aa</span>
                                        <span>{t(`build_editor.btn_style_${estilo}`)}</span>
                                    </button>
                                ))}
                            </div>
                            {!esTransparente(item) && <span className={styles.popLabel}>{t('build_editor.btn_border')}</span>}
                            {!esTransparente(item) && <div className={styles.styleRow}>
                                {GROSORES_BORDE.map((g) => (
                                    <button
                                        key={g}
                                        type="button"
                                        className={styles.styleBtn}
                                        data-on={(item.strokeWidth ?? 0) === g || undefined}
                                        aria-label={g ? `${g} px` : t('build_editor.btn_no_border')}
                                        onClick={() => onPatch(g ? { strokeWidth: g, stroke: item.stroke || '#FFFFFF' } : { strokeWidth: 0 })}
                                    >
                                        {g ? <span className={styles.styleSample} style={{ borderTopWidth: g, borderTopStyle: 'solid' }} /> : <Ban size={18} />}
                                    </button>
                                ))}
                            </div>}
                        </>
                    ), (
                        <button type="button" className={styles.iconBtn} data-on={open === 'btnstyle' || undefined} title={t('build_editor.btn_style')}>
                            <RectangleHorizontal size={18} />
                        </button>
                    ))}
                </>
            )}

            {item.kind && item.kind !== 'sticker' && !isBoton && !multi && !(prefijo && item.kind === 'text') && (
                <button
                    type="button"
                    className={styles.swatchBtn}
                    data-on={colorOpen === 'color' || undefined}
                    title={isShape ? t('build_editor.eb_fill') : t('build_menu.color')}
                    onClick={() => onPickColor('color')}
                >
                    <span className={styles.swatch} data-empty={!fill || undefined} style={{ background: fill ?? undefined }} />
                </button>
            )}

            {isFigura && !fig.f.sinLinea && (
                <Btn tip={t('figuras.linea')} variante={styles.swatchBtn} data-on={colorOpen === 'line' || undefined} onClick={() => onPickColor('line')}>
                    <span className={styles.ring} style={{ borderColor: fig.line }} />
                </Btn>
            )}
            {isFigura && (
                <Btn tip={t('figuras.ajustes')} onClick={() => { setOpen(null); setModo('figura') }}>
                    <SlidersHorizontal size={18} />
                    {(fig.tono !== 60 || fig.sombra !== 45 || !fig.lineas || fig.lineaEstilo || fig.lineaOp !== 90 || fig.texturaImg || !fig.textura || fig.texturaOp !== 30) && <Punto />}
                </Btn>
            )}
            {isFigura && fig.f.id === 'sobreAbierto' && (
                <Btn tip={t('figuras.sello')} onClick={() => { setOpen(null); setModo('sello') }}>
                    <Stamp size={18} />
                </Btn>
            )}
            {isFigura && fig.f.foto && (
                <>
                    <span className={styles.divider} />
                    <Btn tip={t(item.foto ? 'figuras.cambiar_foto' : 'figuras.poner_foto')} variante={styles.miniatura} onClick={() => onFotoFigura?.()}>
                        {item.foto ? <img className={styles.miniaturaFoto} src={item.foto} alt="" /> : <ImageIcon size={18} />}
                    </Btn>
                    {item.foto && onEncuadrarFigura && (
                        <Btn tip={t('build_editor.frame_crop')} onClick={() => { setOpen(null); onEncuadrarFigura() }}>
                            <Crop size={18} />
                        </Btn>
                    )}
                </>
            )}

            {isShape && (
                <button
                    type="button"
                    className={styles.swatchBtn}
                    data-on={colorOpen === 'stroke' || undefined}
                    title={t('build_editor.eb_stroke_color')}
                    onClick={() => onPickColor('stroke')}
                >
                    <span className={styles.ring} style={{ borderColor: sw > 0 ? item.stroke || accent : '#D9D6D0' }} />
                </button>
            )}

            {isShape && pop('stroke', (
                <>
                    <div className={styles.styleRow}>
                        {STROKE_STYLES.map((st) => {
                            const on = st.id === 'none' ? sw === 0 : sw > 0 && (item.strokeStyle || 'solid') === st.id
                            return (
                                <button
                                    key={st.id}
                                    type="button"
                                    className={styles.styleBtn}
                                    data-on={on || undefined}
                                    onClick={() => onPatch(st.id === 'none' ? { strokeWidth: 0 } : { strokeStyle: st.id, strokeWidth: sw || 2 })}
                                >
                                    {st.sample ? <span className={styles.styleSample} style={{ borderTopStyle: st.sample }} /> : <Ban size={18} />}
                                </button>
                            )
                        })}
                    </div>
                    <TrazoYOpacidad
                        grosores={SHAPE_GROSORES}
                        grosor={sw}
                        onGrosor={(v) => onPatch({ strokeWidth: v, strokeStyle: item.strokeStyle || 'solid' })}
                        color={item.stroke || accent}
                        opacity={Math.max(10, Math.round((item.opacity ?? 1) * 100))}
                        onOpacity={(v) => onPatch({ opacity: v / 100 })}
                        t={t}
                    />
                </>
            ), (
                <button type="button" className={styles.iconBtn} data-on={open === 'stroke' || undefined} title={t('build_editor.eb_stroke')}>
                    <AlignJustify size={18} />
                </button>
            ))}

            {isVector && pop('vstroke', (
                <>
                    <TrazoYOpacidad
                        grosores={VECTOR_GROSORES}
                        grosor={grosorVisible(item, vector, pieceWidth)}
                        onGrosor={(v) => onPatch(parcheGrosor(item, v, pieceWidth))}
                        t={t}
                    />
                    <label className={styles.switchRow}>
                        <span>
                            <span className={styles.switchLabel}>{t('build_editor.eb_stroke_fixed')}</span>
                            <span className={styles.switchHint}>{t('build_editor.eb_stroke_fixed_hint')}</span>
                        </span>
                        <Switch size="small" checked={Boolean(item.strokeFixed)} onChange={(on) => onPatch(parcheCandado(item, vector, on, pieceWidth))} />
                    </label>
                </>
            ), (
                <button type="button" className={styles.iconBtn} data-on={open === 'vstroke' || undefined} title={t('build_editor.eb_stroke_width')}>
                    <AlignJustify size={18} />
                    {item.strokeFixed && <Lock size={10} className={styles.lockBadge} />}
                </button>
            ))}

            {isShape && BOX_SHAPES.has(item.variant ?? 'square') && pop('radius', (
                <LiveSlider label={t('build_editor.eb_radius')} value={Math.min(item.radius ?? 0, 200)} min={0} max={200} onChange={(v, o) => onPatch({ radius: v }, o)} />
            ), (
                <button type="button" className={styles.iconBtn} data-on={open === 'radius' || undefined} title={t('build_editor.eb_radius')}>
                    <SquareRoundCorner size={18} />
                </button>
            ))}

            {item.kind === 'text' && !multi && !prefijo && (
                <Select
                    className={styles.font}
                    size="small"
                    variant="borderless"
                    value={item.font ?? '__theme'}
                    popupMatchSelectWidth={220}
                    onChange={(v) => onPatch({ font: v === '__theme' ? null : v })}
                    options={[
                        { value: '__theme', label: t('build_editor.eb_font_theme') },
                        ...fontOptions.map((f) => ({ value: f, label: <span style={{ fontFamily: `"${f}"` }}>{f}</span> })),
                    ]}
                />
            )}

            {item.kind && item.kind !== 'sticker' && !multi && !prefijo && <span className={styles.divider} />}

            {onRecortar && !item.locked && (
                <>
                    <Btn tip={t('build_editor.crop')} onClick={onRecortar}>
                        <Crop size={18} />{item.crop && <Punto />}
                    </Btn>
                    <Btn tip={t('build_editor.sep_esquinas')} onClick={() => setModo('esquinas')}>
                        <Esquina r="suaves" />{item.radius > 0 && <Punto />}
                    </Btn>
                    <span className={styles.divider} />
                </>
            )}

            {/* Voltear: los dos espejos directo en la barra (sin menú). Un botón no se voltea. */}
            {!multi && !isBoton && (
                <>
                    <Btn tip={t('build_editor.eb_flip_h')} data-on={item.flipX || undefined} aria-pressed={Boolean(item.flipX)} onClick={() => onPatch({ flipX: !item.flipX })}>
                        <FlipHorizontal2 size={18} />
                    </Btn>
                    <Btn tip={t('build_editor.eb_flip_v')} data-on={item.flipY || undefined} aria-pressed={Boolean(item.flipY)} onClick={() => onPatch({ flipY: !item.flipY })}>
                        <FlipVertical2 size={18} />
                    </Btn>
                </>
            )}

            {/* Vectores y formas llevan la transparencia en la hoja del trazo. */}
            {/* Fotos / stickers: además, "Combinar con el fondo" (siempre multiplicar, `blend`). */}
            {/* Fotos / stickers y vectores: Fundir (prender y apagar, siempre
                multiplicar, `blend`; solo la invitación la pinta: conFundir) y
                Transparencia ▾. Las formas la llevan en la hoja del trazo. */}
            {!isShape && (
                <>
                    {!multi && !isBoton && <span className={styles.divider} />}
                    {conFundir && !multi && (
                        <Btn tip={t('build_editor.blend_label')} data-on={item.blend || undefined} aria-pressed={Boolean(item.blend)} onClick={() => onPatch({ blend: item.blend ? undefined : true })}>
                            <Blend size={18} />
                        </Btn>
                    )}
                    {pop('opacity', (
                        <div className={styles.mini}><Mini etiqueta={t('build_editor.eb_opacity')} valor={`${opacidad}%`} value={opacidad} min={0} max={100} onChange={(v, o) => onPatch({ opacity: v / 100 }, o)} /></div>
                    ), (
                        <Btn tip={t('build_editor.eb_opacity')} data-on={open === 'opacity' || undefined}>
                            <Cuadros />
                            {open === 'opacity' ? <span className={styles.valorAbierto}>{opacidad}%</span> : opacidad < 100 && <Punto />}
                            <Flecha abierto={open === 'opacity'} />
                        </Btn>
                    ))}
                </>
            )}

            {/* Texto suelto: Efecto (Grabado = relieve en el texto, `efecto` +
                `efectoFuerza` 0–100; lo pinta efectoTexto en events). */}
            {prefijo && !multi && (() => {
                const fuerza = item.efectoFuerza ?? 50
                return pop('efecto', (
                    <div className={styles.mini}>
                        <div className={styles.efectos}>
                            {[null, 'embossed'].map((ef) => (
                                <button key={ef ?? 'none'} type="button" className={styles.efectoBtn} data-on={(item.efecto ?? null) === ef || undefined} onClick={() => onPatch({ efecto: ef })}>
                                    <span className={styles.efectoMuestra} data-efecto={ef ?? undefined}>Aa</span>
                                    <span>{t(ef ? 'build_editor.eb_efecto_embossed' : 'build_editor.eb_efecto_none')}</span>
                                </button>
                            ))}
                        </div>
                        {item.efecto && <Mini etiqueta={t('build_editor.eb_efecto_fuerza')} valor={`${fuerza}%`} value={fuerza} min={10} max={100} onChange={(v, o) => onPatch({ efectoFuerza: v }, o)} />}
                    </div>
                ), (
                    <Btn tip={t('build_editor.eb_efecto')} data-on={open === 'efecto' || undefined}>
                        <Sparkle size={18} />
                        {item.efecto && open !== 'efecto' && <Punto />}
                        <Flecha abierto={open === 'efecto'} />
                    </Btn>
                ))
            })()}

            {/* Capas: transforma la barra (subir o bajar varias veces sin reabrir). */}
            {onCapa && !multi && (
                <>
                    <span className={styles.divider} />
                    <Btn tip={t('build_editor.eb_layers')} onClick={() => setModo('capas')}>
                        <Layers size={18} />
                    </Btn>
                </>
            )}

            {deLaPieza && !multi && (
                <>
                    <span className={styles.divider} />
                    <Btn tip={t(`build_editor.eb_${item.locked ? 'unlock' : 'lock'}`)} data-on={item.locked || undefined} onClick={deLaPieza.onCandado}>
                        {item.locked ? <Lock size={18} /> : <LockOpen size={18} />}
                    </Btn>
                    <Btn tip={t('build_editor.eb_duplicate')} onClick={deLaPieza.onDuplicar}>
                        <CopyPlus size={18} />
                    </Btn>
                    {/* Eliminar, aparte: lejos de Duplicar. */}
                    <span className={styles.divider} />
                    <Btn tip={t('build_editor.eb_delete')} onClick={deLaPieza.onEliminar}>
                        <Trash2 size={18} />
                    </Btn>
                </>
            )}

            {acciones}
            </>)}
        </div>
    )
}

// Transparencia: cuadrícula de transparencia.
const Cuadros = () => (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
        <rect x="1.5" y="1.5" width="15" height="15" rx="3.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
        <path d="M2 2h5v5H2zM7 7h4v4H7zM11 2h5v5h-5zM2 11h5v5H2zM11 11h5v5h-5z" fill="currentColor" />
    </svg>
)
