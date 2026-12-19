import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Crop, RotateCcw } from 'lucide-react'
import { Deslizador } from '../../../Editor/Deslizador'
import { parcheProporcion, parcheSinRecorte, parcheZoom, PROPORCIONES, proporcionDe, recorteDe, ZOOM_MAX } from '../../../Editor/recorte'
import styles from './ElementBar.module.css'
import { AquiEstas, Desliza } from './barraAjustes'
import { useAnchoSuave } from './useAnchoSuave'

// Recortar la foto elegida: proporciones a la vista y zoom en la barra. La foto se mueve y el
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
    const barraRef = useAnchoSuave('recorte')
    const crop = recorteDe(item, nar ?? 1)
    const activa = nar ? proporcionDe(crop, nar) : null
    return (
        <div ref={barraRef} className={`${styles.bar} ${styles.barAjuste}`} data-edit-keep data-text-bar>
            <AquiEstas><Crop size={18} /></AquiEstas>
            {/* Las proporciones a la vista (se recorren de lado si no caben). */}
            <Desliza>
                {PROPORCIONES.map((p) => (
                    <button
                        key={p.id}
                        type="button"
                        role="radio"
                        aria-checked={activa === p.id}
                        className={styles.textBtn}
                        data-on={activa === p.id || undefined}
                        disabled={!nar}
                        onClick={() => onPatch(parcheProporcion(item, nar, p.ar))}
                    >
                        <Muestra ar={p.ar ?? nar ?? 1} />
                        {p.ar ? p.id : t('build_editor.crop_original')}
                    </button>
                ))}
            </Desliza>
            <span className={styles.divider} />
            <span className={styles.miniLabel}>{t('build_editor.crop_zoom_corto')}</span>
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
