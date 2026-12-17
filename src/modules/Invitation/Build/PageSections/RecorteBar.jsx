import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Popover } from 'antd'
import { ChevronDown, RotateCcw } from 'lucide-react'
import { Deslizador } from '../../../Editor/Deslizador'
import { parcheProporcion, parcheSinRecorte, parcheZoom, PROPORCIONES, proporcionDe, recorteDe, ZOOM_MAX } from '../../../Editor/recorte'
import styles from './ElementBar.module.css'

// Recortar la foto elegida: proporción del marco y zoom. La foto se mueve y el
// marco se estira en la pieza (iattend-events, SectionLayer). Reemplaza a la
// barra del elemento hasta "Listo".

// Alto / ancho de la foto original (null mientras carga).
const useProporcionOriginal = (url) => {
    const [nar, setNar] = useState(null)
    useEffect(() => {
        setNar(null)
        const img = new Image()
        img.onload = () => setNar(img.naturalWidth ? img.naturalHeight / img.naturalWidth : 1)
        img.src = url
        return () => { img.onload = null }
    }, [url])
    return nar
}

// Muestra del marco en una caja de 16 px.
const Muestra = ({ ar }) => (
    <span className={styles.recorteMuestra} style={{ width: 16 * Math.min(1, 1 / ar), height: 16 * Math.min(1, ar) }} />
)

export const RecorteBar = ({ item, onPatch, onListo }) => {
    const { t } = useTranslation()
    const nar = useProporcionOriginal(item.url)
    const arrastrando = useRef(false)
    const [abierto, setAbierto] = useState(false)
    const crop = recorteDe(item, nar ?? 1)
    const activa = nar ? proporcionDe(crop, nar) : null
    return (
        <div className={styles.bar} data-edit-keep data-text-bar>
            <Popover
                open={abierto}
                onOpenChange={setAbierto}
                trigger="click"
                placement="bottom"
                arrow={false}
                content={(
                    <div className={styles.recorteProporciones} role="radiogroup" aria-label={t('build_editor.crop_ratio')} data-text-bar data-edit-keep>
                        {PROPORCIONES.map((p) => (
                            <button
                                key={p.id}
                                type="button"
                                role="radio"
                                aria-checked={activa === p.id}
                                className={styles.recorteBtn}
                                data-on={activa === p.id || undefined}
                                onClick={() => onPatch(parcheProporcion(item, nar, p.ar))}
                            >
                                <Muestra ar={p.ar ?? nar ?? 1} />
                                {p.ar ? p.id : t('build_editor.crop_original')}
                            </button>
                        ))}
                    </div>
                )}
            >
                <button type="button" className={styles.textBtn} data-on={abierto || undefined} disabled={!nar} title={t('build_editor.crop_ratio')}>
                    <Muestra ar={crop.ar} />
                    {activa && activa !== 'original' ? activa : t(activa ? 'build_editor.crop_original' : 'build_editor.crop_free')}
                    <ChevronDown size={15} />
                </button>
            </Popover>
            <span className={styles.divider} />
            <Deslizador
                className={styles.recorteZoom}
                aria-label={t('build_editor.crop_zoom')}
                min={100}
                max={ZOOM_MAX * 100}
                value={Math.round(crop.z * 100)}
                disabled={!nar}
                onChange={(v) => {
                    onPatch(parcheZoom(item, nar, v / 100), { snapshot: !arrastrando.current })
                    arrastrando.current = true
                }}
                onChangeComplete={() => { arrastrando.current = false }}
            />
            <span className={styles.recorteValor}>{Math.round(crop.z * 100)}%</span>
            <button
                type="button"
                className={styles.iconBtn}
                disabled={!item.crop || !nar}
                data-off={!item.crop || undefined}
                title={t('build_editor.crop_reset')}
                aria-label={t('build_editor.crop_reset')}
                onClick={() => onPatch(parcheSinRecorte(item, nar))}
            >
                <RotateCcw size={17} />
            </button>
            <button type="button" className={styles.recorteListo} onClick={onListo}>{t('build_editor.crop_done')}</button>
        </div>
    )
}
