/*
  Admin → Eventos → ⋯ → "Editar información".

  Panel lateral (como el "Update row" de Supabase) con las columnas de la
  invitación: nombre, pareja, acceso, teléfono, plan, créditos, planner,
  fechas… Cada fila enseña el nombre de la columna y su tipo a la izquierda.

  Solo manda lo que cambió a PATCH /api/admin/invitaciones/:id (el backend
  valida cada columna y el rol del planner). `data` (el contenido de la
  invitación) no se toca aquí: va por publish_invitation.
*/

import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { DatePicker, Input, InputNumber, Select, Switch, message } from 'antd'
import { Copy, Globe, Lock, X } from 'lucide-react'
import dayjs from 'dayjs'
import { editarInvitacionAdmin } from '../catalogoAdminApi'
import { esRolPlanner } from '../../../helpers/roles'
import styles from './EditarInvitacion.module.css'

const PLANES = [
    { value: 'free', label: 'Free' },
    { value: 'paperless', label: 'Paperless' },
    { value: 'lite', label: 'Lite' },
    { value: 'pro', label: 'PRO' },
]

const ETIQUETAS = [
    { value: 'wedding', label: 'Boda (wedding)' },
    { value: 'xv', label: 'XV años (xv)' },
    { value: 'bap', label: 'Bautizo (bap)' },
    { value: 'kids', label: 'Infantil (kids)' },
    { value: 'event', label: 'Evento (event)' },
    { value: 'party', label: 'Fiesta (party)' },
]

// Columnas que se editan. `tipo` es solo la etiqueta gris (el tipo de Postgres).
const CAMPOS = [
    'name', 'owners', 'user_email', 'phone_number', 'type', 'plan', 'label',
    'event_date', 'rsvp_deadline', 'tickets', 'tags', 'planner_id',
    'credits', 'credits_included', 'side_events_included', 'photo_wall_included',
    'storage_limit_mb', 'payment_type', 'active', 'started', 'is_test',
]

const FECHAS = ['event_date', 'rsvp_deadline']

// Solo el día tal cual está guardado: event_date es timestamptz a medianoche
// UTC y con dayjs(v) en México salía un día antes.
const aFecha = (v) => (v ? String(v).slice(0, 10) : null)

const valoresDe = (inv) => {
    const v = {}
    for (const campo of CAMPOS) {
        let valor = inv?.[campo] ?? null
        if (FECHAS.includes(campo)) valor = aFecha(valor)
        if (campo === 'owners' || campo === 'tags') valor = Array.isArray(valor) ? valor : []
        if (['active', 'started', 'is_test', 'photo_wall_included'].includes(campo)) valor = Boolean(valor)
        v[campo] = valor
    }
    return v
}

const igual = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null)

const Fila = ({ nombre, tipo, ayuda, children }) => (
    <div className={styles.fila}>
        <div className={styles.etiqueta}>
            <span className={styles.nombre}>{nombre}</span>
            <span className={styles.tipo}>{tipo}</span>
        </div>
        <div className={styles.control}>
            {children}
            {ayuda && <p className={styles.ayuda}>{ayuda}</p>}
        </div>
    </div>
)

export const EditarInvitacion = ({ invitation, profiles, onClose, onGuardado }) => {
    const abierto = Boolean(invitation)
    const panelRef = useRef(null)
    // Los menús de antd van dentro del cuerpo (que hace scroll): portaleados a
    // <body> quedarían debajo del telón (z 1100) y en el panel no seguirían el scroll.
    const cuerpoRef = useRef(null)
    const [valores, setValores] = useState(() => valoresDe(invitation))
    const [nombreDueno, setNombreDueno] = useState('')
    const [guardando, setGuardando] = useState(false)

    const perfilesPorId = useMemo(
        () => new Map((profiles ?? []).map(p => [p.user_id, p])),
        [profiles]
    )
    const dueno = invitation?.user_id ? perfilesPorId.get(invitation.user_id) : null

    useEffect(() => {
        setValores(valoresDe(invitation))
        setNombreDueno(dueno?.full_name ?? '')
    }, [invitation?.id])

    const planners = useMemo(
        () => (profiles ?? [])
            .filter(p => esRolPlanner(p.role))
            .sort((a, b) => String(a.full_name ?? '').localeCompare(String(b.full_name ?? ''))),
        [profiles]
    )

    // Si el planner actual ya no tiene el rol, que siga saliendo en la lista.
    const opcionesPlanner = useMemo(() => {
        const lista = [...planners]
        const actual = invitation?.planner_id && perfilesPorId.get(invitation.planner_id)
        if (actual && !lista.some(p => p.user_id === actual.user_id)) lista.unshift(actual)
        return lista.map(p => ({
            value: p.user_id,
            buscar: `${p.full_name ?? ''} ${p.user_email ?? ''} ${p.user_id}`,
            label: (
                <div className={styles.opcion}>
                    <span className={styles.opcionNombre}>{p.full_name || 'Sin nombre'}</span>
                    <span className={styles.opcionDato}>{p.user_email}</span>
                    <span className={styles.opcionId}>{p.user_id}</span>
                </div>
            ),
        }))
    }, [planners, invitation?.planner_id, perfilesPorId])

    const cambios = useMemo(() => {
        if (!invitation) return {}
        const original = valoresDe(invitation)
        const c = {}
        for (const campo of CAMPOS) {
            if (!igual(valores[campo], original[campo])) c[campo] = valores[campo]
        }
        if (invitation.user_id && nombreDueno !== (dueno?.full_name ?? '')) {
            c.perfil = { full_name: nombreDueno }
        }
        return c
    }, [valores, nombreDueno, invitation, dueno])

    const hayCambios = Object.keys(cambios).length > 0

    useEffect(() => {
        if (!abierto) return
        const alTeclear = (e) => { if (e.key === 'Escape') onClose?.() }
        const overflow = document.body.style.overflow
        document.body.style.overflow = 'hidden'
        document.addEventListener('keydown', alTeclear)
        panelRef.current?.focus()
        return () => {
            document.body.style.overflow = overflow
            document.removeEventListener('keydown', alTeclear)
        }
    }, [abierto])

    if (!abierto) return null

    const poner = (campo) => (valor) => setValores(prev => ({ ...prev, [campo]: valor }))
    const dentro = (trigger) => cuerpoRef.current ?? trigger.parentElement

    const guardar = async () => {
        if (!hayCambios || guardando) return
        setGuardando(true)
        try {
            await editarInvitacionAdmin(invitation.id, cambios)
            message.success('Invitación actualizada')
            onGuardado?.()
            onClose?.()
        } catch (error) {
            console.error('Error editando invitación:', error.response?.data || error.message)
            message.error(error.response?.data?.msg || 'No se pudo guardar')
        } finally {
            setGuardando(false)
        }
    }

    const copiar = async (texto) => {
        try {
            await navigator.clipboard.writeText(texto)
            message.success('Copiado')
        } catch { /* sin portapapeles */ }
    }

    const publica = valores.type === 'open'

    return createPortal(
        <div className={styles.telon} onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.() }}>
            <aside
                className={styles.panel}
                role='dialog'
                aria-modal='true'
                aria-label='Editar información'
                tabIndex={-1}
                ref={panelRef}
            >
                <header className={styles.cabecera}>
                    <h2 className={styles.titulo}>
                        Editar información de <code className={styles.tabla}>invitations</code>
                    </h2>
                    <button type='button' aria-label='Cerrar' className={styles.cerrar} onClick={onClose}>
                        <X size={16} />
                    </button>
                </header>

                <div className={styles.cuerpo} ref={cuerpoRef}>
                    <section className={styles.bloque}>
                        <Fila nombre='id' tipo='uuid'>
                            <div className={styles.soloLectura}>
                                <span>{invitation.id}</span>
                                <button type='button' aria-label='Copiar id' onClick={() => copiar(invitation.id)}><Copy size={13} /></button>
                            </div>
                        </Fila>
                        <Fila nombre='user_id' tipo='uuid' ayuda='Dueño de la cuenta. No se cambia desde aquí.'>
                            <div className={styles.soloLectura}>
                                <span>{invitation.user_id || 'Sin cliente (por enviar)'}</span>
                                {invitation.user_id && (
                                    <button type='button' aria-label='Copiar user_id' onClick={() => copiar(invitation.user_id)}><Copy size={13} /></button>
                                )}
                            </div>
                        </Fila>
                        <Fila nombre='created_at' tipo='timestamp'>
                            <div className={styles.soloLectura}>
                                <span>{invitation.created_at ? dayjs(invitation.created_at).format('DD MMM YYYY, HH:mm') : '—'}</span>
                            </div>
                        </Fila>
                    </section>

                    <h3 className={styles.seccion}>Evento</h3>
                    <section className={styles.bloque}>
                        <Fila nombre='name' tipo='text'>
                            <Input value={valores.name ?? ''} onChange={e => poner('name')(e.target.value)} />
                        </Fila>
                        <Fila nombre='owners' tipo='_text' ayuda='Nombres de la pareja / festejados. Enter para agregar.'>
                            <Select
                                mode='tags'
                                value={valores.owners}
                                onChange={poner('owners')}
                                tokenSeparators={[',']}
                                open={false}
                                suffixIcon={null}
                                placeholder='Agregar nombre'
                                style={{ width: '100%' }}
                            />
                        </Fila>
                        <Fila nombre='type' tipo='text' ayuda={publica ? 'Pública: cualquiera con el link puede confirmar.' : 'Privada: solo invitados con su código.'}>
                            <div className={styles.segmentado} role='radiogroup'>
                                <button type='button' role='radio' aria-checked={!publica} data-activo={!publica} onClick={() => poner('type')('closed')}>
                                    <Lock size={13} /> Privada
                                </button>
                                <button type='button' role='radio' aria-checked={publica} data-activo={publica} onClick={() => poner('type')('open')}>
                                    <Globe size={13} /> Pública
                                </button>
                            </div>
                        </Fila>
                        <Fila nombre='label' tipo='text'>
                            <Select value={valores.label} onChange={poner('label')} options={ETIQUETAS} allowClear placeholder='NULL' getPopupContainer={dentro} style={{ width: '100%' }} />
                        </Fila>
                        <Fila nombre='event_date' tipo='timestamptz'>
                            <DatePicker
                                value={valores.event_date ? dayjs(valores.event_date) : null}
                                onChange={d => poner('event_date')(d ? d.format('YYYY-MM-DD') : null)}
                                format='DD MMM YYYY'
                                placeholder='NULL'
                                getPopupContainer={dentro}
                                style={{ width: '100%' }}
                            />
                        </Fila>
                        <Fila nombre='rsvp_deadline' tipo='date'>
                            <DatePicker
                                value={valores.rsvp_deadline ? dayjs(valores.rsvp_deadline) : null}
                                onChange={d => poner('rsvp_deadline')(d ? d.format('YYYY-MM-DD') : null)}
                                format='DD MMM YYYY'
                                placeholder='NULL'
                                getPopupContainer={dentro}
                                style={{ width: '100%' }}
                            />
                        </Fila>
                        <Fila nombre='tickets' tipo='int4' ayuda='Pases disponibles.'>
                            <InputNumber min={0} value={valores.tickets} onChange={poner('tickets')} style={{ width: '100%' }} placeholder='NULL' />
                        </Fila>
                        <Fila nombre='tags' tipo='_text' ayuda='Etiquetas para los invitados.'>
                            <Select mode='tags' value={valores.tags} onChange={poner('tags')} tokenSeparators={[',']} open={false} suffixIcon={null} placeholder='Agregar etiqueta' style={{ width: '100%' }} />
                        </Fila>
                    </section>

                    <h3 className={styles.seccion}>Contacto</h3>
                    <section className={styles.bloque}>
                        <Fila nombre='full_name' tipo='profiles · text' ayuda={invitation.user_id ? 'Nombre del dueño en su perfil.' : 'La invitación aún no tiene cliente.'}>
                            <Input value={nombreDueno} onChange={e => setNombreDueno(e.target.value)} disabled={!invitation.user_id} />
                        </Fila>
                        <Fila nombre='user_email' tipo='text' ayuda='Correo guardado en la invitación (no cambia el correo de inicio de sesión).'>
                            <Input value={valores.user_email ?? ''} onChange={e => poner('user_email')(e.target.value)} />
                        </Fila>
                        <Fila nombre='phone_number' tipo='text' ayuda='Con lada, ej. +526141234567.'>
                            <Input value={valores.phone_number ?? ''} onChange={e => poner('phone_number')(e.target.value.replace(/[^\d+]/g, ''))} placeholder='NULL' />
                        </Fila>
                    </section>

                    <h3 className={styles.seccion}>Plan y créditos</h3>
                    <section className={styles.bloque}>
                        <Fila nombre='plan' tipo='text'>
                            <Select value={valores.plan} onChange={poner('plan')} options={PLANES} placeholder='NULL' getPopupContainer={dentro} style={{ width: '100%' }} />
                        </Fila>
                        <Fila nombre='planner_id' tipo='uuid' ayuda='Usuarios con rol planner o Administración.'>
                            <Select
                                showSearch
                                allowClear
                                value={valores.planner_id ?? undefined}
                                onChange={v => poner('planner_id')(v ?? null)}
                                placeholder='NULL'
                                options={opcionesPlanner}
                                optionFilterProp='buscar'
                                optionLabelProp='label'
                                labelRender={({ value }) => {
                                    const p = perfilesPorId.get(value)
                                    return p ? `${p.full_name || 'Sin nombre'} · ${p.user_email}` : value
                                }}
                                classNames={{ popup: { root: styles.popupPlanner } }}
                                getPopupContainer={dentro}
                                style={{ width: '100%' }}
                            />
                        </Fila>
                        <Fila nombre='credits' tipo='numeric'>
                            <InputNumber min={0} value={valores.credits} onChange={poner('credits')} style={{ width: '100%' }} />
                        </Fila>
                        <Fila nombre='credits_included' tipo='int4'>
                            <InputNumber min={0} value={valores.credits_included} onChange={poner('credits_included')} style={{ width: '100%' }} />
                        </Fila>
                        <Fila nombre='side_events_included' tipo='int4'>
                            <InputNumber min={0} value={valores.side_events_included} onChange={poner('side_events_included')} style={{ width: '100%' }} />
                        </Fila>
                        <Fila nombre='photo_wall_included' tipo='bool'>
                            <Switch checked={valores.photo_wall_included} onChange={poner('photo_wall_included')} />
                        </Fila>
                        <Fila nombre='storage_limit_mb' tipo='int2'>
                            <InputNumber min={0} value={valores.storage_limit_mb} onChange={poner('storage_limit_mb')} style={{ width: '100%' }} />
                        </Fila>
                        <Fila nombre='payment_type' tipo='text'>
                            <Input value={valores.payment_type ?? ''} onChange={e => poner('payment_type')(e.target.value)} placeholder='NULL' />
                        </Fila>
                    </section>

                    <h3 className={styles.seccion}>Estado</h3>
                    <section className={styles.bloque}>
                        <Fila nombre='active' tipo='bool'>
                            <Switch checked={valores.active} onChange={poner('active')} />
                        </Fila>
                        <Fila nombre='started' tipo='bool'>
                            <Switch checked={valores.started} onChange={poner('started')} />
                        </Fila>
                        <Fila nombre='is_test' tipo='bool' ayuda='Invitación de prueba aunque su dueño sea cliente real. No cuenta en estadísticas.'>
                            <Switch checked={valores.is_test} onChange={poner('is_test')} />
                        </Fila>
                    </section>
                </div>

                <footer className={styles.pie}>
                    <span className={styles.cuenta}>
                        {hayCambios ? `${Object.keys(cambios).length} cambio${Object.keys(cambios).length === 1 ? '' : 's'}` : 'Sin cambios'}
                    </span>
                    <button type='button' className={styles.btnSecundario} onClick={onClose}>Cancelar</button>
                    <button type='button' className={styles.btnPrimario} onClick={guardar} disabled={!hayCambios || guardando}>
                        {guardando ? 'Guardando…' : 'Guardar'}
                    </button>
                </footer>
            </aside>
        </div>,
        document.body,
    )
}
