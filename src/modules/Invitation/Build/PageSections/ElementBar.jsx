import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Input, Popover, Segmented, Select, Switch } from 'antd'
import { AlignJustify, ArrowDown, ArrowUp, Ban, Blend, BringToFront, CircleAlert, Copy, Link2, RectangleHorizontal, CopyPlus, Crop, Eye, EyeOff, FlipHorizontal2, FlipVertical2, Group, Layers, Lock, LockOpen, Pin, PinOff, RotateCw, Scaling, SendToBack, SquareRoundCorner, Trash2, Ungroup } from 'lucide-react'
import { useFonts } from '../../../../context/FontsContext'
import { fonts as fallbackFonts } from '../../../../helpers/assets/fonts'
import { LiveSlider } from './barControls'
import { grosorVisible, parcheCandado, parcheGrosor, useVector } from '../../../Editor/vector'
import styles from './ElementBar.module.css'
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
            <span className={styles.popLabel}>{t('build_editor.eb_opacity')}</span>
            <BarraOpacidad color={color} value={opacity} label={t('build_editor.eb_opacity')} onChange={onOpacity} />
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
export const ElementBar = ({ item, accent, onPatch, onPickColor, colorOpen, onCapa = null, puedeCapa = null, acciones: deLaPieza = null, onRecortar = null, group = null, pieceWidth = 390, soloAcciones = false, popExterno = null, openExterno = null }) => {
    const { t } = useTranslation()
    const { fonts: activeFonts } = useFonts()
    const fontOptions = activeFonts.length ? activeFonts : fallbackFonts
    const [open, setOpen] = useState(null)
    useEffect(() => { setOpen(null) }, [item.id])

    const multi = (group?.count ?? 1) > 1
    const isShape = item.kind === 'shape' && !multi
    const isVector = item.kind === 'icon' && item.vector && !multi
    const isBoton = item.kind === 'boton' && !multi
    const vector = useVector(isVector ? item.src : null)
    const sw = item.strokeWidth ?? 0
    const radioMax = Math.max(10, Math.round((item.w ?? 40) * 1.95))
    const fill = item.color === 'transparent' ? null : item.color || accent

    const pop = (id, content, trigger) => (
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
    )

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

    return (
        <div className={styles.bar} data-edit-keep data-text-bar>
            {multi && <span className={styles.barCount}>{t('side_events.stickers_selected', { n: group.count })}</span>}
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

            {item.kind && item.kind !== 'sticker' && !isBoton && !multi && (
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
                        color={fill || '#29262D'}
                        opacity={Math.max(10, Math.round((item.opacity ?? 1) * 100))}
                        onOpacity={(v) => onPatch({ opacity: v / 100 })}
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

            {item.kind === 'text' && !multi && (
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

            {item.kind && item.kind !== 'sticker' && !multi && <span className={styles.divider} />}

            {onRecortar && !item.locked && (
                <>
                    <button type="button" className={styles.textBtn} data-on={Boolean(item.crop) || undefined} title={t('build_editor.crop_hint')} onClick={onRecortar}>
                        <Crop size={18} /> {t('build_editor.crop')}
                    </button>
                    {/* Hasta la mitad del ancho: con 1:1 queda un círculo. */}
                    {pop('radius', (
                        <LiveSlider label={t('build_editor.eb_radius')} value={Math.min(item.radius ?? 0, radioMax)} min={0} max={radioMax} onChange={(v, o) => onPatch({ radius: v }, o)} />
                    ), (
                        <button type="button" className={styles.iconBtn} data-on={open === 'radius' || undefined} title={t('build_editor.eb_radius')} aria-label={t('build_editor.eb_radius')}>
                            <SquareRoundCorner size={18} />
                        </button>
                    ))}
                    <span className={styles.divider} />
                </>
            )}

            {/* Voltear: los dos espejos directo en la barra (sin menú). Un botón no se voltea. */}
            {!multi && !isBoton && (
                <>
                    <button type="button" className={styles.iconBtn} data-on={item.flipX || undefined} aria-pressed={Boolean(item.flipX)} title={t('build_editor.eb_flip_h')} aria-label={t('build_editor.eb_flip_h')} onClick={() => onPatch({ flipX: !item.flipX })}>
                        <FlipHorizontal2 size={18} />
                    </button>
                    <button type="button" className={styles.iconBtn} data-on={item.flipY || undefined} aria-pressed={Boolean(item.flipY)} title={t('build_editor.eb_flip_v')} aria-label={t('build_editor.eb_flip_v')} onClick={() => onPatch({ flipY: !item.flipY })}>
                        <FlipVertical2 size={18} />
                    </button>
                </>
            )}

            {/* Vectores y formas llevan la transparencia en la hoja del trazo. */}
            {!isVector && !isShape && pop('opacity', (
                <LiveSlider label={t('build_editor.eb_opacity')} value={Math.round((item.opacity ?? 1) * 100)} min={0} max={100} onChange={(v, o) => onPatch({ opacity: v / 100 }, o)} />
            ), (
                <button type="button" className={styles.iconBtn} data-on={open === 'opacity' || undefined} title={t('build_editor.eb_opacity')}>
                    <Blend size={18} />
                </button>
            ))}

            {/* Capas: queda abierto para subir o bajar varios pasos. */}
            {onCapa && !multi && (
                <>
                    <span className={styles.divider} />
                    {pop('capas', (
                        <div className={styles.menu}>
                            {CAPAS.map((capa) => {
                                const { id } = capa
                                const off = puedeCapa ? !puedeCapa(id) : false
                                return (
                                    <button key={id} type="button" className={styles.menuItem} aria-disabled={off || undefined} data-off={off || undefined} onClick={() => !off && onCapa(id)}>
                                        <capa.Icon size={16} /> {t(`build_editor.eb_layer_${id}`)}
                                    </button>
                                )
                            })}
                        </div>
                    ), (
                        <button type="button" className={styles.iconBtn} data-on={open === 'capas' || undefined} title={t('build_editor.eb_layers')} aria-label={t('build_editor.eb_layers')}>
                            <Layers size={18} />
                        </button>
                    ))}
                </>
            )}

            {deLaPieza && !multi && (
                <>
                    <span className={styles.divider} />
                    {[
                        { id: item.locked ? 'unlock' : 'lock', Icon: item.locked ? Lock : LockOpen, on: item.locked, onClick: deLaPieza.onCandado },
                        { id: 'duplicate', Icon: CopyPlus, onClick: deLaPieza.onDuplicar },
                        { id: 'delete', Icon: Trash2, onClick: deLaPieza.onEliminar },
                    ].map((a) => (
                        <button key={a.id} type="button" className={styles.iconBtn} data-on={a.on || undefined} title={t(`build_editor.eb_${a.id}`)} aria-label={t(`build_editor.eb_${a.id}`)} onClick={a.onClick}>
                            <a.Icon size={18} />
                        </button>
                    ))}
                </>
            )}

            {acciones}
        </div>
    )
}
