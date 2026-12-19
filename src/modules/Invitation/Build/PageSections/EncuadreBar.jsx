import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Popover, Switch } from 'antd'
import { Blend, Crop, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react'
import { LiveSlider } from './barControls'
import { Deslizador } from '../../../Editor/Deslizador'
import { conMezcla, ENCUADRE_ZOOM_MAX, encuadreDe, leerRuta, mezclaDe } from '../../../Editor/encuadre'
import styles from './ElementBar.module.css'

// "Recortar" en la barra de una foto (separador, Cita, fondo, dresscode,
// galería, momento, destino, portada): abre EncuadreBar. Sin `src`, apagado.
export const BotonRecortar = ({ path, src, onEncuadrar }) => {
    const { t } = useTranslation()
    if (!onEncuadrar) return null
    return (
        <button
            type="button"
            className={styles.iconBtn}
            title={t('build_editor.frame_crop')}
            aria-label={t('build_editor.frame_crop')}
            aria-disabled={!src || undefined}
            style={!src ? { opacity: 0.35, cursor: 'default' } : undefined}
            onClick={() => src && onEncuadrar({ path, src })}
        >
            <Crop size={18} />
        </button>
    )
}

/*
  "Combinar con el fondo" (siempre multiplicar) de una foto de la invitación y,
  prendido, su opacidad. Se guarda en la misma entrada de `frames` que el
  recorte (`m`, Editor/encuadre.js). `inline` = los controles sin botón (para
  meterlos en un menú que ya está abierto, como el de la barra de fondo).
*/
export const ControlesMezcla = ({ path, src, invitation, setInvitation, setSaved }) => {
    const { t } = useTranslation()
    const m = mezclaDe(leerRuta(invitation, path), src)
    const poner = (v, opts) => {
        setInvitation((prev) => conMezcla(prev, path, src, v), opts)
        setSaved(false)
    }
    return (
        <>
            <label className={styles.switchRow}>
                <span>
                    <span className={styles.switchLabel}>{t('build_editor.blend_label')}</span>
                    <span className={styles.switchHint}>{t('build_editor.blend_hint')}</span>
                </span>
                <Switch size="small" checked={m != null} onChange={(on) => poner(on ? 1 : null)} />
            </label>
            {m != null && (
                <LiveSlider label={t('build_editor.eb_opacity')} value={Math.round(m * 100)} min={10} max={100} format={(v) => `${v}%`} onChange={(v, o) => poner(v / 100, o)} />
            )}
        </>
    )
}

export const BotonMezcla = ({ path, src, invitation, setInvitation, setSaved }) => {
    const { t } = useTranslation()
    const [abierto, setAbierto] = useState(false)
    if (!src || !setInvitation) return null
    const on = mezclaDe(leerRuta(invitation, path), src) != null
    return (
        <Popover
            open={abierto}
            onOpenChange={setAbierto}
            trigger="click"
            placement="bottom"
            arrow={false}
            content={(
                <div className={styles.pop} data-text-bar data-edit-keep onMouseDown={(e) => e.stopPropagation()}>
                    <ControlesMezcla path={path} src={src} invitation={invitation} setInvitation={setInvitation} setSaved={setSaved} />
                </div>
            )}
        >
            <button type="button" className={styles.iconBtn} data-on={abierto || on || undefined} title={t('build_editor.blend_label')} aria-label={t('build_editor.blend_label')}>
                <Blend size={18} />
            </button>
        </Popover>
    )
}

// Barra de "Recortar" una foto de la invitación que no cambia de proporción
// (Editor/encuadre.js): arrastrar en la pieza mueve la foto; aquí, el zoom,
// Restablecer y Listo. `objetivo` = { path, src }; `onCambio(e, inicio)`.
export const EncuadreBar = ({ invitation, objetivo, onCambio, onListo }) => {
    const { t } = useTranslation()
    const actual = encuadreDe(leerRuta(invitation, objetivo.path), objetivo.src)
    const e = actual ?? { z: 1, x: 50, y: 50 }
    const zoom = (z, inicio) => onCambio({ ...e, z: Math.min(ENCUADRE_ZOOM_MAX, Math.max(1, Math.round(z * 100) / 100)) }, inicio)
    return (
        <div className={styles.bar} data-edit-keep data-text-bar>
            <button type="button" className={styles.iconBtn} aria-label={t('build_editor.zoom_out')} title={t('build_editor.zoom_out')} onClick={() => zoom(e.z - 0.1, true)} disabled={e.z <= 1}>
                <ZoomOut size={17} />
            </button>
            <Deslizador
                className={styles.recorteZoom}
                min={100}
                max={ENCUADRE_ZOOM_MAX * 100}
                value={Math.round(e.z * 100)}
                aria-label={t('build_editor.crop_zoom')}
                onChange={(v) => zoom(v / 100, false)}
            />
            <button type="button" className={styles.iconBtn} aria-label={t('build_editor.zoom_in')} title={t('build_editor.zoom_in')} onClick={() => zoom(e.z + 0.1, true)} disabled={e.z >= ENCUADRE_ZOOM_MAX}>
                <ZoomIn size={17} />
            </button>
            <span className={styles.recorteValor}>{Math.round(e.z * 100)}%</span>
            <span className={styles.divider} />
            <button type="button" className={styles.iconBtn} title={t('build_editor.crop_reset')} aria-label={t('build_editor.crop_reset')} disabled={!actual} onClick={() => onCambio(null, true)}>
                <RotateCcw size={17} />
            </button>
            <button type="button" className={styles.recorteListo} onClick={onListo}>{t('build_editor.crop_done')}</button>
        </div>
    )
}
