import { useTranslation } from 'react-i18next'
import { Popover } from 'antd'
import { MoveVertical, RectangleHorizontal, Trash2 } from 'lucide-react'
import { AquiEstas, Btn, Flecha, Mini } from './barraAjustes'
import { ModuleBar } from './ModuleBar'
import styles from './ElementBar.module.css'

// Espacio en blanco debajo del separador de un módulo (`<módulo>.espacio =
// { active, height }`, alto en px de la pieza de 390; iattend-events
// Invitation.tsx → espacioAfter). Sus elementos van en
// decorations.espacio_<sección>. La barra: el alto y quitar (con sus elementos).
const LLAVE = { family: 'people' }
export const ALTO_ESPACIO = 160

// Fondo (color, textura, foto): el mismo botón Fondo de los módulos, en `espacio.fondo`.
export const EspacioBar = ({ section, invitation, setInvitation, setSaved, onListo, onPickImage, onEncuadrar }) => {
    const { t } = useTranslation()
    const key = LLAVE[section] ?? section
    const alto = invitation?.[key]?.espacio?.height ?? ALTO_ESPACIO
    const cambiar = (patch, o) => {
        setInvitation((prev) => ({ ...prev, [key]: { ...prev[key], espacio: { active: true, height: ALTO_ESPACIO, ...(prev[key]?.espacio ?? {}), ...patch } } }), o)
        setSaved(false)
    }
    const quitar = () => {
        setInvitation((prev) => {
            const decorations = { ...(prev.decorations ?? {}) }
            delete decorations[`espacio_${section}`]
            return { ...prev, decorations, [key]: { ...prev[key], espacio: null } }
        })
        setSaved(false)
        onListo?.()
    }
    return (
        <div className={styles.bar} data-edit-keep data-text-bar>
            <AquiEstas><RectangleHorizontal size={18} /></AquiEstas>
            <span className={styles.barCount}>{t('build_editor.espacio')}</span>
            <span className={styles.divider} />
            <ModuleBar soloFondo fondo={['espacio', 'fondo']} section={section} invitation={invitation} setInvitation={setInvitation} setSaved={setSaved} onPickImage={onPickImage} onEncuadrar={onEncuadrar} />
            <Popover
                trigger="click"
                placement="bottom"
                arrow={false}
                content={(
                    <div className={styles.pop} data-text-bar onMouseDown={(e) => e.stopPropagation()}>
                        <div className={styles.mini}>
                            <Mini etiqueta={t('build_menu.height')} valor={`${alto} px`} value={alto} min={24} max={800} step={4} onChange={(v, o) => cambiar({ height: v }, o)} />
                        </div>
                    </div>
                )}
            >
                <Btn tip={t('build_menu.height')} variante={styles.textBtn}>
                    <MoveVertical size={17} />
                    {alto} px
                    <Flecha />
                </Btn>
            </Popover>
            <span className={styles.divider} />
            <Btn tip={t('build_editor.espacio_quitar')} onClick={quitar}>
                <Trash2 size={18} />
            </Btn>
        </div>
    )
}
