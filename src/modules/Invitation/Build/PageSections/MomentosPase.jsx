import { useTranslation } from 'react-i18next'
import { Input, Select, TimePicker } from 'antd'
import dayjs from 'dayjs'
import { Plus, Trash2 } from 'lucide-react'
import tp from './ToolPanels.module.css'
import s from '../../../Editor/WalletPanel.module.css'
import { indicePrincipalPase, marcarPrincipalPase, nuevoMomentoPase, ZONAS_PASE } from './reglasMomentosPase'

/*
  Lista de momentos del pase de una invitación en PDF (panel "Pase digital"):
  nombre, hora y dirección (+ link de Maps opcional) de cada uno y el radio
  para elegir el principal. Reglas y forma en reglasMomentosPase.js.
*/

// "4:00 pm" ⇄ dayjs (sin plugins de parseo: la hora es de pared).
const aDayjs = (hora) => {
    const m = /(\d{1,2})(?::(\d{2}))?\s*(a|p)?/i.exec(String(hora ?? ''))
    if (!m) return null
    let h = Number(m[1])
    const ampm = m[3]?.toLowerCase()
    if (ampm === 'p' && h < 12) h += 12
    if (ampm === 'a' && h === 12) h = 0
    if (h > 23) return null
    return dayjs().hour(h).minute(Number(m[2] ?? 0)).second(0)
}
const aTexto = (d) => (d ? `${d.hour() % 12 || 12}:${String(d.minute()).padStart(2, '0')} ${d.hour() < 12 ? 'am' : 'pm'}` : '')

export const MomentosPase = ({ momentos, onChange, zona, onZona }) => {
    const { t } = useTranslation()
    // El marcado se ve aunque aún no tenga dirección (el pase solo lo toma
    // con dirección); sin marca, el automático.
    const marcado = momentos.findIndex((m) => m?.principal === true)
    const principal = marcado >= 0 ? marcado : indicePrincipalPase(momentos)
    const conRadio = momentos.length > 1

    const cambiar = (i, patch) => onChange(momentos.map((m, j) => (j === i ? { ...m, ...patch } : m)))
    const quitar = (i) => onChange(momentos.filter((_, j) => j !== i))
    const agregar = () => onChange([...momentos, nuevoMomentoPase()])

    return (
        <>
        {/* Zona horaria del evento: sin ella el pase y el calendario toman la
            hora de la Ciudad de México (un evento en Mazatlán salía 1 h antes). */}
        {onZona && (
            <div className={tp.group}>
                <span className={tp.groupLabel}>{t('build_editor.wallet_zone')}</span>
                <Select
                    className={s.pildora}
                    value={zona}
                    onChange={onZona}
                    popupMatchSelectWidth={false}
                    options={ZONAS_PASE.map((z) => ({ value: z.value, label: t(`build_editor.wallet_zone_${z.clave}`) }))}
                />
                <span className={tp.hint}>{t('build_editor.wallet_zone_hint')}</span>
            </div>
        )}
        <div className={tp.group}>
            <span className={tp.groupLabel}>{t(conRadio ? 'build_editor.main_place' : 'build_editor.wallet_place')}</span>
            {momentos.length === 0 && <span className={tp.empty}>{t('build_editor.wallet_pdf_empty')}</span>}
            {momentos.length > 0 && (
                <div className={s.lugares} role="radiogroup">
                    {momentos.map((m, i) => {
                        const on = conRadio && i === principal
                        return (
                            <div key={m.id ?? i} className={s.momento} data-on={on || undefined}>
                                {conRadio && (
                                    <button
                                        type="button"
                                        role="radio"
                                        aria-checked={on}
                                        aria-label={t('build_editor.wallet_pdf_mark_main')}
                                        title={t('build_editor.wallet_pdf_mark_main')}
                                        className={s.radioBoton}
                                        onClick={() => onChange(marcarPrincipalPase(momentos, i))}
                                    >
                                        <span className={s.radio} aria-hidden />
                                    </button>
                                )}
                                <div className={s.momentoCampos}>
                                    <div className={s.momentoFila}>
                                        <Input
                                            size="small"
                                            className={s.pildora}
                                            value={m.nombre ?? ''}
                                            placeholder={t('build_editor.wallet_pdf_name')}
                                            maxLength={40}
                                            onChange={(e) => cambiar(i, { nombre: e.target.value })}
                                        />
                                        <TimePicker
                                            size="small"
                                            use12Hours
                                            format="h:mm a"
                                            minuteStep={5}
                                            needConfirm={false}
                                            value={aDayjs(m.hora)}
                                            placeholder={t('build_editor.wallet_pdf_time')}
                                            onChange={(d) => cambiar(i, { hora: aTexto(d) })}
                                            className={`${s.pildora} ${s.momentoHora}`}
                                        />
                                        <button type="button" className={s.momentoQuitar} aria-label={t('build_editor.wallet_pdf_remove')} title={t('build_editor.wallet_pdf_remove')} onClick={() => quitar(i)}>
                                            <Trash2 size={14} />
                                        </button>
                                    </div>
                                    {/* Nombre del lugar (ej. Catedral de Mazatlán): Lia lo usa al
                                        contestar dónde es cada momento. */}
                                    <Input
                                        size="small"
                                        className={s.pildora}
                                        value={m.lugar ?? ''}
                                        placeholder={t('build_editor.wallet_pdf_venue')}
                                        maxLength={80}
                                        onChange={(e) => cambiar(i, { lugar: e.target.value })}
                                    />
                                    <Input
                                        size="small"
                                        className={s.pildora}
                                        value={m.direccion ?? ''}
                                        placeholder={t('build_editor.wallet_pdf_address')}
                                        maxLength={200}
                                        onChange={(e) => cambiar(i, { direccion: e.target.value })}
                                    />
                                    <Input
                                        size="small"
                                        className={s.pildora}
                                        value={m.url ?? ''}
                                        placeholder={t('build_editor.wallet_pdf_maps')}
                                        onChange={(e) => cambiar(i, { url: e.target.value.trim() })}
                                    />
                                </div>
                            </div>
                        )
                    })}
                </div>
            )}
            <button type="button" className={s.agregarMomento} onClick={agregar}>
                <Plus size={14} /> {t('build_editor.wallet_pdf_add')}
            </button>
            <span className={tp.hint}>{t(conRadio ? 'build_editor.wallet_pdf_hint_main' : 'build_editor.wallet_pdf_hint')}</span>
        </div>
        </>
    )
}
