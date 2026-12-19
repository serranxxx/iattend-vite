import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Popover, Select, Switch } from 'antd'
import { ChevronDown, ChevronUp, Crop, Eye, EyeOff, ImageIcon, ImagePlus, Maximize2, Proportions, Spline, Blend } from 'lucide-react'
import { conMezcla, encuadreDe, mezclaDe } from '../../../Editor/encuadre'
import { Btn, Desliza, Esquina, MiniSlider, Punto } from './barraAjustes'
import { useAnchoSuave } from './useAnchoSuave'
import { PROPORCIONES } from '../../../Editor/recorte'
import { Separador } from '../../../../components/Invitation/Logos'
import styles from './ElementBar.module.css'

/*
  Barra del separador de un bloque (dynamic_separator), arriba de la pieza.
  Solo íconos (su nombre sale al pasar el cursor). Lo que se escoge de un
  vistazo (proporción, tipo de esquina) transforma la barra, con "Listo" para
  volver; los valores finos (▾) abren un desplegable mínimo con un solo slider
  o un switch. El punto morado marca lo que ya se cambió.
    Vector / Imagen · (vector) separador y color · (imagen) miniatura (cambiar
    foto), Recortar, Forma, Tamaño ▾, Esquinas, Fondo ▾ · ojo.
  Datos en dynamic_separator.image: ar (alto / ancho; sin él = Libre con
  height px), size (20–100 %), radius (px) y frames[url] (encuadre y mezcla `m`).
*/

const MODULE_KEY = { family: 'people' }

// Alto / ancho de la foto (null mientras carga): la proporción "Original".
const useProporcion = (url) => {
    const [nar, setNar] = useState(null)
    useEffect(() => {
        setNar(null)
        if (!url) return
        const img = new Image()
        img.onload = () => setNar(img.naturalWidth ? img.naturalHeight / img.naturalWidth : null)
        img.src = url
        return () => { img.onload = null }
    }, [url])
    return nar
}
const iguales = (a, b) => a && b && Math.abs(a - b) < 0.01
// Muestra del recuadro en una caja de 16 px.
const Muestra = ({ ar }) => (
    <span className={styles.recorteMuestra} style={{ width: 16 * Math.min(1, 1 / ar), height: 16 * Math.min(1, ar) }} />
)
const SEPARATORS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]

export const SeparatorBar = ({ section, invitation, setInvitation, setSaved, onPickColor, colorOpen, onPickImage, onEncuadrar }) => {
    const { t } = useTranslation()
    const [open, setOpen] = useState(null)
    // Ajuste que transforma la barra: null | 'forma' | 'esquinas'.
    const [modo, setModo] = useState(null)
    const label = MODULE_KEY[section] ?? section
    const sep = invitation?.[label]?.dynamic_separator ?? {}
    const isImage = sep.type === 'image'
    const barraRef = useAnchoSuave(`${modo}|${sep.type}`)
    const on = Boolean(sep.active)
    const color = sep.color || invitation?.generals?.colors?.accent || '#29262D'
    const img = sep.image ?? {}
    const src = img.value || null
    const framesPath = `${label}.dynamic_separator.image.frames`

    const set = (patch, opts) => {
        setInvitation((prev) => ({ ...prev, [label]: { ...prev[label], dynamic_separator: { ...prev[label].dynamic_separator, ...patch } } }), opts)
        setSaved(false)
    }
    const setImage = (patch, opts) => {
        setInvitation((prev) => {
            const cur = prev[label].dynamic_separator
            return { ...prev, [label]: { ...prev[label], dynamic_separator: { ...cur, image: { ...cur.image, ...patch } } } }
        }, opts)
        setSaved(false)
    }
    const setSingle = (value) => {
        setInvitation((prev) => {
            const cur = prev[label].dynamic_separator
            return { ...prev, [label]: { ...prev[label], dynamic_separator: { ...cur, active: true, single: { ...cur.single, value } } } }
        })
        setSaved(false)
    }
    const setMezcla = (v, opts) => {
        setInvitation((prev) => conMezcla(prev, framesPath, src, v), opts)
        setSaved(false)
    }

    // Esc sale de Forma / Esquinas.
    useEffect(() => {
        if (!modo) return
        const onKey = (e) => { if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); setModo(null); setOpen(null) } }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [modo])

    const pop = (id, content, trigger) => (
        <Popover
            open={open === id}
            onOpenChange={(v) => setOpen(v ? id : null)}
            trigger="click"
            placement="bottom"
            arrow={false}
            content={<div className={styles.mini} data-text-bar onMouseDown={(e) => e.stopPropagation()}>{content}</div>}
        >
            {trigger}
        </Popover>
    )
    const offProps = on ? {} : { 'aria-disabled': true, 'data-off': true }

    // Proporciones (image.ar = alto / ancho; sin él = Libre).
    const nar = useProporcion(isImage ? src : null)
    const ar = img.ar ?? null
    const opciones = [
        { id: 'libre', ar: null },
        ...PROPORCIONES.map((p) => ({ ...p, ar: p.ar ?? nar })).filter((p) => p.ar),
    ]
    const activa = !ar ? 'libre' : (iguales(ar, nar) ? 'original' : opciones.find((p) => p.ar && iguales(p.ar, ar))?.id ?? 'original')
    const nombre = (id) => (id === 'libre' ? t('build_editor.crop_free') : id === 'original' ? t('build_editor.crop_original') : id)
    // Esquinas: hasta la mitad del lado corto (el ancho es ~350 px en la pieza).
    const alto = ar ? 350 * ar : (img.height ?? 100)
    const radioMax = Math.max(8, Math.round(Math.min(350, alto) / 2))
    const radio = Math.min(img.radius ?? 8, radioMax)
    const mezcla = mezclaDe(img.frames, src)
    const recortada = Boolean(encuadreDe(img.frames, src)) && (() => { const e = img.frames?.[src] ?? {}; return (e.z ?? 1) !== 1 || (e.x ?? 50) !== 50 || (e.y ?? 50) !== 50 })()

    const mini = (etiqueta, valor, props) => (
        <>
            <span className={styles.miniLabel}>{etiqueta}</span>
            <MiniSlider {...props} />
            <span className={styles.miniValor}>{valor}</span>
        </>
    )

    // ── Forma: la barra se vuelve las proporciones (+ alto en Libre). ──
    if (isImage && on && modo === 'forma') {
        return (
            <div ref={barraRef} className={`${styles.bar} ${styles.barAjuste}`} data-edit-keep data-text-bar>
                {/* Dónde estás; para volver, Listo. */}
                <span className={styles.volver} aria-hidden><Proportions size={18} /></span>
                <Desliza>
                    {opciones.map((p) => (p.id === 'libre' ? (
                        // Libre: su mini desplegable (ancho y alto) sale debajo de él.
                        <span key={p.id}>{pop('libre', (
                            <div className={styles.miniColumna}>
                                <div className={styles.miniFila}>{mini(t('build_editor.sep_ancho'), `${img.width ?? 100}%`, { value: img.width ?? 100, min: 40, max: 100, step: 5, onChange: (v, o) => setImage({ width: v }, o) })}</div>
                                <div className={styles.miniFila}>{mini(t('build_menu.height'), `${img.height ?? 100} px`, { value: img.height ?? 100, min: 50, max: 500, step: 10, onChange: (v, o) => setImage({ height: v }, o) })}</div>
                            </div>
                        ), (
                            <button
                                type="button"
                                role="radio"
                                aria-checked={activa === 'libre'}
                                className={styles.textBtn}
                                data-on={activa === 'libre' || undefined}
                                onClick={() => { if (ar) setImage({ ar: null }) }}
                            >
                                <span className={styles.muestraLibre} />
                                {nombre('libre')}
                                {open === 'libre' ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                            </button>
                        ))}</span>
                    ) : (
                        <button
                            key={p.id}
                            type="button"
                            role="radio"
                            aria-checked={activa === p.id}
                            className={styles.textBtn}
                            data-on={activa === p.id || undefined}
                            // Con aspecto fijo, a todo lo ancho (el ancho viejo ya no se edita).
                            onClick={() => setImage(p.ar ? { ar: Math.round(p.ar * 10000) / 10000, width: 100 } : { ar: null })}
                        >
                            {p.ar ? <Muestra ar={p.ar} /> : <span className={styles.muestraLibre} />}
                            {nombre(p.id)}
                        </button>
                    )))}
                </Desliza>
                <button type="button" className={styles.recorteListo} onClick={() => { setModo(null); setOpen(null) }}>{t('build_editor.crop_done')}</button>
            </div>
        )
    }

    // ── Esquinas: tres atajos y el radio exacto. ──
    if (isImage && on && modo === 'esquinas') {
        const atajos = [['rectas', 0], ['suaves', 16], ['redondas', Math.min(48, radioMax)]]
        return (
            <div ref={barraRef} className={`${styles.bar} ${styles.barAjuste}`} data-edit-keep data-text-bar>
                <span className={styles.volver} aria-hidden><Esquina r="suaves" /></span>
                {atajos.map(([id, r]) => (
                    <Btn key={id} tip={t(`build_editor.sep_esquinas_${id}`)} data-on={radio === r || undefined} onClick={() => setImage({ radius: r })}>
                        <Esquina r={id} />
                    </Btn>
                ))}
                <span className={styles.divider} />
                {pop('radio', mini(t('build_editor.sep_radio'), `${radio} px`, { value: radio, min: 0, max: radioMax, onChange: (v, o) => setImage({ radius: v }, o) }), (
                    <button type="button" className={styles.textBtn} data-on={open === 'radio' || undefined}>
                        <Esquina r="suaves" /> {radio} px {open === 'radio' ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                ))}
                <button type="button" className={styles.recorteListo} onClick={() => { setModo(null); setOpen(null) }}>{t('build_editor.crop_done')}</button>
            </div>
        )
    }

    return (
        <div ref={barraRef} className={`${styles.bar} ${styles.barAjuste}`} data-edit-keep data-text-bar>
            {/* Vector / Imagen */}
            <span className={styles.segIconos} role="radiogroup">
                <Btn tip={t('build_menu.separator_regular')} role="radio" aria-checked={on && !isImage} data-sel={(on && !isImage) || undefined} onClick={() => set({ type: 'single', active: true })}>
                    <Spline size={18} />
                </Btn>
                <Btn tip={t('build_menu.separator_image')} role="radio" aria-checked={on && isImage} data-sel={(on && isImage) || undefined} onClick={() => set({ type: 'image', active: true })}>
                    <ImageIcon size={18} />
                </Btn>
            </span>
            <span className={styles.divider} />

            {!isImage ? (
                <>
                    <Select
                        className={styles.sepSelect}
                        disabled={!on}
                        value={sep.single?.value ?? 1}
                        popupMatchSelectWidth={230}
                        onChange={setSingle}
                        options={SEPARATORS.map((n) => ({
                            value: n,
                            label: <span className={styles.sepOpt}><Separador MainColor={color} value={n} /></span>,
                        }))}
                    />
                    <Btn tip={t('build_menu.color')} variante={styles.swatchBtn} data-on={colorOpen || undefined} onClick={() => on && onPickColor()} {...offProps}>
                        <span className={styles.swatch} style={{ background: color }} />
                    </Btn>
                </>
            ) : (
                <>
                    {/* Miniatura: la foto actual; tocarla la cambia. */}
                    <Btn tip={src ? t('build_editor.change_image') : t('build_editor.bg_image')} variante={styles.miniatura} onClick={() => on && onPickImage((url) => url && setImage({ value: url }))} {...offProps}>
                        {src ? <span className={styles.miniaturaFoto} style={{ backgroundImage: `url("${src}")` }} /> : <ImagePlus size={18} />}
                    </Btn>
                    <Btn tip={t('build_editor.frame_crop')} onClick={() => on && src && onEncuadrar?.({ path: framesPath, src })} {...(on && src ? {} : { 'aria-disabled': true, 'data-off': true })}>
                        <Crop size={18} />{recortada && <Punto />}
                    </Btn>
                    <Btn tip={t('build_editor.sep_forma')} onClick={() => on && setModo('forma')} {...offProps}>
                        <Proportions size={18} />{ar && <Punto />}
                    </Btn>
                    {on ? pop('tam', mini(t('build_editor.sep_image_size'), `${img.size ?? 100}%`, { value: img.size ?? 100, min: 20, max: 100, step: 5, onChange: (v, o) => setImage({ size: v }, o) }), (
                        <Btn tip={t('build_editor.sep_image_size')} data-on={open === 'tam' || undefined}>
                            <Maximize2 size={17} />{open === 'tam' ? <span className={styles.valorAbierto}>{img.size ?? 100}%</span> : (img.size ?? 100) < 100 && <Punto />}{open === 'tam' ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                        </Btn>
                    )) : <Btn tip={t('build_editor.sep_image_size')} {...offProps}><Maximize2 size={17} /><ChevronDown size={13} /></Btn>}
                    <Btn tip={t('build_editor.sep_esquinas')} onClick={() => on && setModo('esquinas')} {...offProps}>
                        <Esquina r="suaves" />{img.radius != null && img.radius !== 8 && <Punto />}
                    </Btn>
                    {on && src ? pop('fondo', (
                        <div className={styles.miniColumna}>
                            <label className={styles.miniSwitch}>
                                <span>{t('build_editor.sep_fundir')}</span>
                                <Switch checked={mezcla != null} onChange={(v) => setMezcla(v ? 1 : null)} />
                            </label>
                            {mezcla != null && (
                                <div className={styles.miniFila}>
                                    {mini(t('build_editor.sep_fuerza'), `${Math.round(mezcla * 100)}%`, { value: Math.round(mezcla * 100), min: 10, max: 100, onChange: (v, o) => setMezcla(v / 100, o) })}
                                </div>
                            )}
                        </div>
                    ), (
                        <Btn tip={t('build_editor.sep_fondo')} data-on={open === 'fondo' || undefined}>
                            <Blend size={18} />{mezcla != null && <Punto />}{open === 'fondo' ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                        </Btn>
                    )) : <Btn tip={t('build_editor.sep_fondo')} aria-disabled data-off><Blend size={18} /><ChevronDown size={13} /></Btn>}
                </>
            )}

            <span className={styles.divider} />
            <Btn tip={on ? t('build_editor.sep_hide') : t('build_editor.sep_show')} data-on={on || undefined} onClick={() => set({ active: !on })}>
                {on ? <Eye size={18} /> : <EyeOff size={18} />}
            </Btn>
        </div>
    )
}
