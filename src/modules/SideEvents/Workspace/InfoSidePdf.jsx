/*
  "Información del evento" de un side event / Pop en PDF (riel → Información,
  solo con `body.formato === 'pdf'`). El PDF es una imagen: aquí se escribe lo
  que I attend necesita saber de él. Más breve que el de la invitación
  (Invitation/Pdf/InfoEventoPdf.jsx): un side event no lleva familia, regalos
  ni hospedaje. Escribe los campos que el side event ya tiene (ver
  pdfSideEvent.js), así WhatsApp, el pase, el calendario, el mapa y el clima
  de la página siguen funcionando igual.
*/

import { useTranslation } from 'react-i18next'
import { DatePicker, Input, TimePicker } from 'antd'
import dayjs from 'dayjs'
import { cuerpoConFechas, dayjsToWallClock, fechasDelEvento, horaFinDe } from '../../../helpers/assets/eventDateTime'
import { AddressAutocomplete } from '../AddressAutocomplete'
import { CAMPOS_DIRECCION } from '../acceso'
import s from '../Acceso/AccesoPanel.module.css'
import own from './InfoSidePdf.module.css'

// Hora de pared → dayjs (los eventos legados con instante UTC no se editan aquí).
const aDayjs = (raw) => {
    const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/.exec(String(raw ?? '').trim())
    return m && !/[Zz]$|[+-]\d{2}:?\d{2}$/.test(String(raw).trim()) ? dayjs(`${m[1]} ${m[2]}`) : null
}

export const InfoSidePdf = ({ current, onChange, setBody, esPop }) => {
    const { t } = useTranslation()
    const body = current?.body ?? {}
    const direccion = body.address ?? {}
    const setAddress = (patch, opts) => setBody({ address: { ...direccion, ...patch } }, opts)

    // La primera fecha se edita aquí; si un Pop trae más, se conservan.
    const fechas = fechasDelEvento(body)
    const inicio = aDayjs(fechas[0])
    const fin = esPop && fechas[0] ? horaFinDe(body, fechas[0]) : null
    const otras = fechas.slice(1)

    const guardarFecha = (nuevaInicio, nuevaFin) => {
        const raw = nuevaInicio ? dayjsToWallClock(nuevaInicio) : null
        const lista = raw ? [raw, ...otras] : otras
        if (!esPop) { setBody({ hour: raw }); return }
        const horas = lista.map((f, i) => (i === 0 && raw ? nuevaFin : horaFinDe(body, f)))
        setBody(cuerpoConFechas(lista, horas))
    }

    const cambiarDia = (d) => {
        if (!d) { guardarFecha(null, null); return }
        const base = inicio ?? d.hour(19).minute(0)
        guardarFecha(d.hour(base.hour()).minute(base.minute()), fin)
    }
    const cambiarHora = (h) => {
        if (!h) return
        guardarFecha((inicio ?? dayjs()).hour(h.hour()).minute(h.minute()), fin)
    }
    const cambiarFin = (h) => {
        if (!inicio) return
        guardarFecha(inicio, h ? h.format('HH:mm') : null)
    }

    return (
        <div className={s.panel}>
            <p className={own.intro}>{t('side_events.pdf_info_intro')}</p>

            <section className={own.seccion}>
                <span className={s.titulo}>{t('side_events.pdf_info_event')}</span>
                <label className={s.campo}>
                    <span className={s.etiqueta}>{t('side_events.pdf_info_name')}</span>
                    <Input
                        className={s.input}
                        value={current?.name ?? ''}
                        maxLength={80}
                        placeholder={t('side_events.pdf_info_name_ph')}
                        onChange={(e) => onChange((prev) => ({ ...prev, name: e.target.value }), { coalesce: 'name' })}
                    />
                </label>
                <div className={esPop ? own.tres : s.dos}>
                    <label className={s.campo}>
                        <span className={s.etiqueta}>{t('side_events.pdf_info_date')}</span>
                        <DatePicker className={own.picker} value={inicio} format="D MMM YYYY" onChange={cambiarDia} allowClear={false} placeholder={t('side_events.pdf_info_date')} />
                    </label>
                    <label className={s.campo}>
                        <span className={s.etiqueta}>{t('side_events.pdf_info_start')}</span>
                        <TimePicker className={own.picker} value={inicio} format="HH:mm" minuteStep={5} needConfirm={false} onChange={cambiarHora} allowClear={false} placeholder="19:00" />
                    </label>
                    {esPop && (
                        <label className={s.campo}>
                            <span className={s.etiqueta}>{t('side_events.pdf_info_end')}</span>
                            <TimePicker className={own.picker} value={fin ? dayjs(`2000-01-01 ${fin}`) : null} format="HH:mm" minuteStep={5} needConfirm={false} disabled={!inicio} onChange={cambiarFin} placeholder={t('side_events.pdf_info_optional')} />
                        </label>
                    )}
                </div>
                {otras.length > 0 && <span className={s.ayuda}>{t('side_events.pdf_info_more_dates', { count: otras.length })}</span>}
            </section>

            <section className={own.seccion}>
                <span className={s.titulo}>{t('side_events.pdf_info_place')}</span>
                <label className={s.campo}>
                    <span className={s.etiqueta}>{t('side_events.acceso_place_name')}</span>
                    <Input className={s.input} value={body.place_name ?? ''} placeholder={t('side_events.place_name_label')} onChange={(e) => setBody({ place_name: e.target.value }, { coalesce: 'place_name' })} />
                </label>
                <div className={s.campo}>
                    <span className={s.etiqueta}>{t('side_events.acceso_address')}</span>
                    <AddressAutocomplete onSelect={(addr) => setAddress(addr)} className={s.buscar} placeholder={t('side_events.address_search')} />
                    <div className={s.dos}>
                        {CAMPOS_DIRECCION.map(([key, label]) => (
                            <Input key={key} className={s.input} placeholder={t(`side_events.${label}`)} value={direccion[key] ?? ''} onChange={(e) => setAddress({ [key]: e.target.value }, { coalesce: `addr.${key}` })} />
                        ))}
                    </div>
                    <Input className={s.input} placeholder={t('side_events.address_url')} value={direccion.url ?? ''} onChange={(e) => setAddress({ url: e.target.value }, { coalesce: 'addr.url' })} />
                    <span className={s.ayuda}>{t('side_events.pdf_info_place_hint')}</span>
                </div>
            </section>

            <section className={own.seccion}>
                <span className={s.titulo}>{t('side_events.pdf_info_notes')}</span>
                <Input.TextArea
                    className={own.notas}
                    value={body.extras ?? ''}
                    maxLength={600}
                    autoSize={{ minRows: 3, maxRows: 8 }}
                    placeholder={t('side_events.pdf_info_notes_ph')}
                    onChange={(e) => setBody({ extras: e.target.value || null }, { coalesce: 'extras' })}
                />
                <span className={s.ayuda}>{t('side_events.pdf_info_notes_hint')}</span>
            </section>
        </div>
    )
}

export default InfoSidePdf
