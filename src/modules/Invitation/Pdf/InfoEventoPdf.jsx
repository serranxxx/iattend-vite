import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { DatePicker, Input, Segmented, Select } from 'antd'
import dayjs from 'dayjs'
import { Loader2, Plus, Sparkles, Trash2, WandSparkles } from 'lucide-react'
import { formatDateToISO } from '../../../helpers/assets/functions'
import { MomentosPase } from '../Build/PageSections/MomentosPase'
import { momentosDePase, zonaDePase, ZONAS_PASE } from '../Build/PageSections/reglasMomentosPase'
import { infoPdf, nuevoId, seccionesDeEjemplo, sinEjemplos } from './reglasInfoEventoPdf'
import { llenarConLia } from './useSubirPdf'
import tp from '../Build/PageSections/ToolPanels.module.css'
import w from '../../Editor/WalletPanel.module.css'
import s from './InfoEventoPdf.module.css'

/*
  Riel → Gestión → "Información del evento" (solo invitación en PDF). Un
  formulario con todo lo que Lia, el pase de Apple Wallet y el calendario
  necesitan saber del evento, porque el PDF es una imagen. Itinerario,
  familia, regalos, hospedaje, avisos y frase son propios del PDF (no se toman
  del diseño); dónde se guarda cada cosa: reglasInfoEventoPdf.js.
*/

const Seccion = ({ n, titulo, hint, children }) => (
    <section className={s.seccion}>
        <div className={s.cabeza}>
            <span className={s.numero}>{n}</span>
            <span className={s.titulo}>{titulo}</span>
        </div>
        {hint && <p className={tp.hint} style={{ marginTop: 0 }}>{hint}</p>}
        {children}
    </section>
)

// Lista con agregar / quitar; `render(item, cambiar)` dibuja los campos de cada uno.
const Lista = ({ items, onChange, nuevo, render, agregar, vacio }) => (
    <div className={s.lista}>
        {items.length === 0 && vacio && <span className={tp.empty}>{vacio}</span>}
        {items.map((item, i) => (
            <div key={item._id ?? item.id ?? i} className={s.fila}>
                <div className={s.campos}>
                    {render(item, (patch) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x))))}
                </div>
                <button type="button" className={w.momentoQuitar} aria-label="Quitar" onClick={() => onChange(items.filter((_, j) => j !== i))}>
                    <Trash2 size={14} />
                </button>
            </div>
        ))}
        <button type="button" className={w.agregarMomento} onClick={() => onChange([...items, nuevo()])}>
            <Plus size={14} /> {agregar}
        </button>
    </div>
)

export const InfoEventoPdf = ({ invitation, invitationID, setInvitation, setSaved }) => {
    const { t } = useTranslation()
    const inv = invitation ?? {}
    const cambiar = (fn) => { setInvitation((prev) => fn(prev)); setSaved(false) }
    const seccion = (clave, patch) => cambiar((prev) => ({ ...prev, [clave]: { ...(prev[clave] ?? {}), ...patch } }))
    const ejemplos = seccionesDeEjemplo(inv)
    // "Llenar con Lia desde mi PDF": Lia lee el PDF y llena solo lo vacío.
    const [leyendo, setLeyendo] = useState(false)
    const llenar = async () => {
        if (leyendo || !inv.pdf) return
        setLeyendo(true)
        try { await llenarConLia({ invitationID, ficha: inv.pdf, setInvitation, setSaved }) } finally { setLeyendo(false) }
    }
    // Lo propio del PDF (data.pdfInfo): no se toma del diseño de I attend.
    const info = infoPdf(inv)
    const pdf = (patch) => cambiar((prev) => ({ ...prev, pdfInfo: { ...infoPdf(prev), ...patch } }))

    const titulo = inv.cover?.title?.text?.value ?? ''
    const fecha = inv.cover?.date?.value
    const personas = info.familia.personas
    const regalos = info.regalos
    const hoteles = info.hospedaje
    const avisos = info.avisos.map((texto, i) => ({ _id: `a${i}`, texto }))
    const frase = info.frase

    return (
        <div className={s.panel}>
            <p className={tp.hint} style={{ marginTop: 0 }}>{t('pdf_info.intro')}</p>

            {inv.pdf?.pages?.length > 0 && (
                <button type="button" className={s.lia} onClick={llenar} aria-busy={leyendo || undefined}>
                    {leyendo ? <Loader2 size={15} className={s.girando} /> : <WandSparkles size={15} />}
                    <span>{t(leyendo ? 'pdf_info.lia_leyendo' : 'pdf_info.lia_llenar')}</span>
                </button>
            )}
            {inv.pdf?.pages?.length > 0 && <span className={tp.hint} style={{ marginTop: -10 }}>{t('pdf_info.lia_hint')}</span>}

            {ejemplos.length > 0 && (
                <div className={s.aviso} role="alert">
                    <Sparkles size={16} />
                    <div>
                        <strong>{t('pdf_info.ejemplo_titulo')}</strong>
                        <span>{t('pdf_info.ejemplo_texto')}</span>
                        <button type="button" className={s.avisoBoton} onClick={() => cambiar(sinEjemplos)}>{t('pdf_info.ejemplo_limpiar')}</button>
                    </div>
                </div>
            )}

            <Seccion n={1} titulo={t('pdf_info.s_evento')}>
                <Input
                    className={w.pildora}
                    value={titulo}
                    placeholder={t('build_editor.link_name_placeholder')}
                    maxLength={60}
                    onChange={(e) => cambiar((prev) => ({ ...prev, cover: { ...prev.cover, title: { ...prev.cover?.title, text: { ...prev.cover?.title?.text, value: e.target.value } } } }))}
                />
                <DatePicker
                    className={w.pildora}
                    style={{ width: '100%' }}
                    allowClear={false}
                    format="D MMM YYYY"
                    value={fecha ? dayjs(String(fecha).split('T')[0]) : null}
                    placeholder={t('build_editor.link_date_placeholder')}
                    onChange={(d) => d && cambiar((prev) => ({ ...prev, cover: { ...prev.cover, date: { ...prev.cover?.date, value: formatDateToISO(d) } } }))}
                />
                <Select
                    className={w.pildora}
                    value={zonaDePase(inv)}
                    onChange={(zona) => cambiar((prev) => ({ ...prev, wallet: { ...(prev.wallet ?? {}), zona } }))}
                    popupMatchSelectWidth={false}
                    options={ZONAS_PASE.map((z) => ({ value: z.value, label: t(`build_editor.wallet_zone_${z.clave}`) }))}
                />
                <span className={tp.hint}>{t('build_editor.wallet_zone_hint')}</span>
                <Input
                    className={w.pildora}
                    value={inv.greeting?.title ?? ''}
                    placeholder={t('pdf_info.saludo_titulo')}
                    maxLength={80}
                    onChange={(e) => seccion('greeting', { title: e.target.value })}
                />
                <Input.TextArea
                    className={s.texto}
                    autoSize={{ minRows: 2, maxRows: 6 }}
                    value={inv.greeting?.description ?? ''}
                    placeholder={t('pdf_info.saludo_texto')}
                    maxLength={600}
                    onChange={(e) => seccion('greeting', { description: e.target.value, active: Boolean(e.target.value.trim() || inv.greeting?.title) })}
                />
            </Seccion>

            <Seccion n={2} titulo={t('pdf_info.s_itinerario')} hint={t('pdf_info.h_itinerario')}>
                <MomentosPase
                    momentos={momentosDePase(inv)}
                    onChange={(momentos) => cambiar((prev) => ({ ...prev, wallet: { ...(prev.wallet ?? {}), momentos } }))}
                />
            </Seccion>

            <Seccion n={3} titulo={t('pdf_info.s_familia')} hint={t('pdf_info.h_familia')}>
                <Input
                    className={w.pildora}
                    value={info.familia.title}
                    placeholder={t('pdf_info.familia_titulo')}
                    maxLength={60}
                    onChange={(e) => pdf({ familia: { ...info.familia, title: e.target.value } })}
                />
                <Lista
                    items={personas}
                    onChange={(lista) => pdf({ familia: { ...info.familia, personas: lista } })}
                    nuevo={() => ({ title: '', description: '' })}
                    agregar={t('pdf_info.familia_agregar')}
                    render={(p, set) => (
                        <>
                            <Input size="small" className={w.pildora} value={p.title ?? ''} placeholder={t('pdf_info.familia_rol')} maxLength={60} onChange={(e) => set({ title: e.target.value })} />
                            <Input size="small" className={w.pildora} value={p.description ?? ''} placeholder={t('pdf_info.familia_nombre')} maxLength={120} onChange={(e) => set({ description: e.target.value })} />
                        </>
                    )}
                />
            </Seccion>

            <Seccion n={4} titulo={t('pdf_info.s_vestimenta')}>
                <Input.TextArea
                    className={s.texto}
                    autoSize={{ minRows: 2, maxRows: 6 }}
                    value={inv.dresscode?.description ?? ''}
                    placeholder={t('pdf_info.vestimenta_placeholder')}
                    maxLength={600}
                    onChange={(e) => seccion('dresscode', { description: e.target.value, active: Boolean(e.target.value.trim()) })}
                />
            </Seccion>

            <Seccion n={5} titulo={t('pdf_info.s_regalos')}>
                <Input.TextArea
                    className={s.texto}
                    autoSize={{ minRows: 1, maxRows: 4 }}
                    value={inv.gifts?.description ?? ''}
                    placeholder={t('pdf_info.regalos_texto')}
                    maxLength={400}
                    onChange={(e) => seccion('gifts', { description: e.target.value })}
                />
                <Lista
                    items={regalos}
                    onChange={(lista) => pdf({ regalos: lista })}
                    nuevo={() => ({ kind: 'store', brand: '', url: '', bank: null, name: null, number: null })}
                    agregar={t('pdf_info.regalos_agregar')}
                    render={(c, set) => (
                        <>
                            <Segmented
                                size="small"
                                block
                                value={c.kind === 'bank' ? 'bank' : 'store'}
                                onChange={(kind) => set({ kind })}
                                options={[{ value: 'store', label: t('pdf_info.regalos_tienda') }, { value: 'bank', label: t('pdf_info.regalos_banco') }]}
                            />
                            {c.kind === 'bank' ? (
                                <>
                                    <Input size="small" className={w.pildora} value={c.bank ?? ''} placeholder={t('pdf_info.regalos_banco_nombre')} maxLength={60} onChange={(e) => set({ bank: e.target.value })} />
                                    <Input size="small" className={w.pildora} value={c.name ?? ''} placeholder={t('pdf_info.regalos_titular')} maxLength={80} onChange={(e) => set({ name: e.target.value })} />
                                    <Input size="small" className={w.pildora} value={c.number ?? ''} placeholder={t('pdf_info.regalos_cuenta')} maxLength={40} onChange={(e) => set({ number: e.target.value.replace(/[^\d\s-]/g, '') })} />
                                </>
                            ) : (
                                <>
                                    <Input size="small" className={w.pildora} value={c.brand ?? ''} placeholder={t('pdf_info.regalos_tienda_nombre')} maxLength={60} onChange={(e) => set({ brand: e.target.value })} />
                                    <Input size="small" className={w.pildora} value={c.url ?? ''} placeholder={t('pdf_info.regalos_link')} onChange={(e) => set({ url: e.target.value.trim() })} />
                                </>
                            )}
                        </>
                    )}
                />
            </Seccion>

            <Seccion n={6} titulo={t('pdf_info.s_hospedaje')}>
                <Lista
                    items={hoteles}
                    onChange={(lista) => pdf({ hospedaje: lista })}
                    nuevo={() => ({ name: '', url: '', description: '', type: 'hotel' })}
                    agregar={t('pdf_info.hospedaje_agregar')}
                    render={(h, set) => (
                        <>
                            <Input size="small" className={w.pildora} value={h.name ?? ''} placeholder={t('pdf_info.hospedaje_nombre')} maxLength={80} onChange={(e) => set({ name: e.target.value })} />
                            <Input size="small" className={w.pildora} value={h.url ?? ''} placeholder={t('pdf_info.hospedaje_link')} onChange={(e) => set({ url: e.target.value.trim() })} />
                            <Input size="small" className={w.pildora} value={h.description ?? ''} placeholder={t('pdf_info.hospedaje_detalle')} maxLength={160} onChange={(e) => set({ description: e.target.value })} />
                        </>
                    )}
                />
            </Seccion>

            <Seccion n={7} titulo={t('pdf_info.s_avisos')} hint={t('pdf_info.h_avisos')}>
                <Lista
                    items={avisos}
                    onChange={(lista) => pdf({ avisos: lista.map((a) => a.texto ?? '') })}
                    nuevo={() => ({ _id: nuevoId('a'), texto: '' })}
                    agregar={t('pdf_info.avisos_agregar')}
                    render={(a, set) => (
                        <Input.TextArea className={s.texto} autoSize={{ minRows: 1, maxRows: 5 }} value={a.texto} placeholder={t('pdf_info.avisos_placeholder')} maxLength={400} onChange={(e) => set({ texto: e.target.value })} />
                    )}
                />
            </Seccion>

            <Seccion n={8} titulo={t('pdf_info.s_frase')}>
                <Input.TextArea
                    className={s.texto}
                    autoSize={{ minRows: 1, maxRows: 4 }}
                    value={frase}
                    placeholder={t('pdf_info.frase_placeholder')}
                    maxLength={300}
                    onChange={(e) => pdf({ frase: e.target.value })}
                />
            </Seccion>
        </div>
    )
}
