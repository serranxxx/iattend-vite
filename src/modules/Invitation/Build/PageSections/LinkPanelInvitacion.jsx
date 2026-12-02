import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { DatePicker, Input } from 'antd'
import dayjs from 'dayjs'
import { Check, ImagePlus, SquareArrowOutUpRight } from 'lucide-react'
import { supabase } from '../../../../lib/supabase'
import { formatDateToISO } from '../../../../helpers/assets/functions'
import { fuenteDePortada, imagenDelLink, portadaDeInvitacion } from '../../../../helpers/invitation/portadaInvitacion'
import { esPdf } from '../../Pdf/pdfInvitacion'
import tp from './ToolPanels.module.css'
import s from '../../../Editor/WalletPanel.module.css'
import l from '../../../SideEvents/Workspace/LinkPanel.module.css'
import v from './LinkPanelInvitacion.module.css'

/*
  "Imagen del link" de la invitación (riel del editor, como en los Pops):
  cómo llega la invitación por WhatsApp (plantilla invitation_retry:
  imagen + "Título - fecha" + botón Ver invitación) y qué imagen lleva.
  · Automática (sin `linkImage`): en PDF, la primera página; si no,
    `url_image` (la del popover del link del header) o la portada.
  · Propia (`invitation.linkImage`): una imagen subida o elegida en Subidos.
    Manda en todos lados: envíos de WhatsApp (GuestsPage, recordatorios),
    popover del link del header y la vista previa del link en iattend-events.
  · Solo en PDF: el nombre y la fecha del evento (`cover.title.text.value` /
    `cover.date.value`), que en el PDF no se editan en la pieza y van en el
    mensaje ("Título - fecha") y en el pase.
  Regla: `imagenDelLink` en helpers/invitation/portadaInvitacion.js.
*/

const MESES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// Igual que el {{1}} de GuestsPage (formatAbsoluteDate: día en UTC).
const fechaMensaje = (iso) => {
    if (!iso) return ''
    const d = new Date(iso)
    return isNaN(d) ? '' : `${d.getUTCDate()} ${MESES[d.getUTCMonth()]} ${d.getUTCFullYear()}`
}

export const LinkPanelInvitacion = ({ invitation, invitationID, setInvitation, setSaved, onPickImage }) => {
    const { t } = useTranslation()
    const pdf = esPdf(invitation)
    const propia = invitation?.linkImage || null

    // url_image vive en la columna (no en `data`): solo para la opción
    // automática de una invitación con diseño de I attend.
    const [urlImage, setUrlImage] = useState(null)
    useEffect(() => {
        if (!invitationID || pdf) return undefined
        let alive = true
        supabase.from('invitations').select('url_image').eq('id', invitationID).maybeSingle()
            .then(({ data }) => { if (alive) setUrlImage(data?.url_image ?? null) })
        return () => { alive = false }
    }, [invitationID, pdf])

    const automatica = imagenDelLink({ ...invitation, linkImage: null }, urlImage) || portadaDeInvitacion(fuenteDePortada(invitation)).foto
    const imagen = propia || automatica

    const patch = (cambios) => {
        setInvitation((prev) => ({ ...prev, ...cambios }))
        setSaved(false)
    }
    const subir = () => onPickImage((url) => url && patch({ linkImage: url }))
    const fecha = invitation?.cover?.date?.value
    const setFecha = (d) => {
        setInvitation((prev) => ({ ...prev, cover: { ...prev.cover, date: { ...prev.cover?.date, value: formatDateToISO(d) } } }))
        setSaved(false)
    }

    const setTitulo = (value) => {
        setInvitation((prev) => ({ ...prev, cover: { ...prev.cover, title: { ...prev.cover?.title, text: { ...prev.cover?.title?.text, value } } } }))
        setSaved(false)
    }

    const titulo = String(invitation?.cover?.title?.text?.value ?? '').trim()
    const texto = [titulo, fechaMensaje(fecha)].filter(Boolean).join(' - ')

    return (
        <div className={s.panel}>
            <p className={tp.hint} style={{ marginTop: 0 }}>{t('build_editor.link_intro')}</p>

            {/* El mensaje como llega por WhatsApp (plantilla invitation_retry). */}
            <div className={v.chat}>
                <div className={v.burbuja}>
                    <div className={v.foto}>{imagen ? <img src={imagen} alt="" /> : null}</div>
                    <div className={v.cuerpo}>
                        <span className={v.titulo}>{texto || t('build_editor.link_no_title')}</span>
                        <span className={v.pie}>I attend</span>
                    </div>
                    <div className={v.boton}><SquareArrowOutUpRight size={13} /> {t('custom_link.view_invitation')}</div>
                </div>
            </div>
            <span className={tp.hint} style={{ marginTop: -4 }}>{t('build_editor.link_crop_hint')}</span>

            <div className={tp.group}>
                <span className={tp.groupLabel}>{t('build_editor.link_image')}</span>
                <div className={l.opciones} role="radiogroup">
                    <button type="button" role="radio" aria-checked={!propia} className={l.opcion} data-on={!propia || undefined} onClick={() => patch({ linkImage: null })}>
                        <span className={l.mini}>{automatica ? <img src={automatica} alt="" /> : <span className={l.miniVacia} />}</span>
                        <span className={l.opcionTextos}>
                            <span className={l.opcionTitulo}>{t('build_editor.link_auto')}</span>
                            <span className={l.opcionSub}>{t(pdf ? 'build_editor.link_auto_pdf' : 'build_editor.link_auto_sub')}</span>
                        </span>
                        {!propia && <span className={l.check}><Check size={13} /></span>}
                    </button>
                    <button type="button" role="radio" aria-checked={Boolean(propia)} className={l.opcion} data-on={Boolean(propia) || undefined} onClick={subir}>
                        <span className={l.mini}>{propia ? <img src={propia} alt="" /> : <span className={l.miniVacia}><ImagePlus size={18} /></span>}</span>
                        <span className={l.opcionTextos}>
                            <span className={l.opcionTitulo}>{t(propia ? 'build_editor.link_own_change' : 'build_editor.link_own')}</span>
                            <span className={l.opcionSub}>{t('build_editor.link_own_sub')}</span>
                        </span>
                        {propia && <span className={l.check}><Check size={13} /></span>}
                    </button>
                </div>
            </div>

            {pdf && (
                <div className={tp.group}>
                    <span className={tp.groupLabel}>{t('build_editor.link_name')}</span>
                    <Input
                        className={v.fecha}
                        value={invitation?.cover?.title?.text?.value ?? ''}
                        placeholder={t('build_editor.link_name_placeholder')}
                        maxLength={60}
                        onChange={(e) => setTitulo(e.target.value)}
                    />
                    <span className={tp.groupLabel} style={{ marginTop: 14 }}>{t('build_editor.link_date')}</span>
                    <DatePicker
                        className={v.fecha}
                        allowClear={false}
                        format="D MMM YYYY"
                        value={fecha ? dayjs(String(fecha).split('T')[0]) : null}
                        placeholder={t('build_editor.link_date_placeholder')}
                        onChange={(d) => d && setFecha(d)}
                    />
                    <span className={tp.hint}>{t('build_editor.link_date_hint')}</span>
                </div>
            )}
        </div>
    )
}
