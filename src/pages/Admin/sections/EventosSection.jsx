import { useEffect, useMemo, useState } from 'react'
import { Dropdown, Input, InputNumber, Select, message } from 'antd'
import { ArrowUpRight, Check, ChevronDown, Copy, Link2, Pencil, Minus, MoreHorizontal, Phone, Plus, UserCog, UserMinus } from 'lucide-react'
import { Link } from 'react-router-dom'
import axios from 'axios'
import dayjs from 'dayjs'
import 'dayjs/locale/es'
import { supabase } from '../../../lib/supabase'
import { supabaseAuthHeaders } from '../../../lib/authHeaders'
import { esEventoActivo, fechaDeEvento } from '../adminConstants'
import { AdminModal } from '../AdminModal'
import { actualizarCreditosAdmin, asignarPlannerAdmin, sumarCreditosPopAdmin } from '../catalogoAdminApi'
import { EventosCalendario } from './EventosCalendario'
import { EventosSecundarios } from './EventosSecundarios'
import { EditarInvitacion } from './EditarInvitacion'
import { clasificarSide } from './useSideEventsAdmin'
import { EnTopbarFiltros, Segmentado } from '../AdminTopbar'
import styles from './EventosSection.module.css'
import { esRolPlanner } from '../../../helpers/roles'

dayjs.locale('es')

// Subdivisión de Activos / Todos / Pruebas (el calendario es solo de invitaciones).
const TIPOS = [
    { value: 'invitaciones', label: 'Invitaciones' },
    { value: 'side', label: 'Side events' },
    { value: 'pop', label: 'Pops' },
]

const TABS = [
    { key: 'calendario', label: 'Calendario' },
    { key: 'activos', label: 'Activos' },
    { key: 'todos', label: 'Todos' },
    { key: 'pruebas', label: 'Pruebas' },
]

// Radiografía del evento: qué módulos tiene armados. Cada uno es una tabla
// distinta, así que se cuentan en paralelo por invitación.
//
// Ojo: `event_photos` enlaza por `event_id`, no por `invitation_id` como las
// demás — verificado contra la base, el valor sí es el id de la invitación.
const MODULOS = [
    { key: 'guests', tabla: 'guests', columna: 'invitation_id', label: 'Invitados' },
    { key: 'tables', tabla: 'tables', columna: 'invitation_id', label: 'Mesas' },
    { key: 'side', tabla: 'side_events', columna: 'invitation_id', label: 'Side events' },
    { key: 'std', tabla: 'save_the_dates', columna: 'invitation_id', label: 'Save the date' },
    { key: 'fotos', tabla: 'event_photos', columna: 'event_id', label: 'Photo wall' },
]

// Saltos rápidos del modal de recarga: cubren las recargas típicas sin obligar
// a teclear el total nuevo a mano.
const RECARGAS_RAPIDAS = [25, 50, 100, 200]

// El plan Lite no usa créditos: estar en 0 es su estado normal, no una alerta.
// Ni se marca en ámbar ni se ofrece recargar.
const usaCreditos = (invitation) => invitation?.plan !== 'Lite'

const planClass = (plan) => {
    if (plan === 'Lite') return `${styles.plan} ${styles.planLite}`
    if (plan === 'Paperless') return `${styles.plan} ${styles.planPaperless}`
    if (!plan) return `${styles.plan} ${styles.planNone}`
    return styles.plan
}

// `data.cover.image.prod` puede ser string, array (carrusel de portada) o nulo.
// Mismo criterio que usa el catálogo de invitaciones.
const portadaDe = (invitation) => {
    const prod = invitation?.data?.cover?.image?.prod
    if (typeof prod === 'string' && prod.trim()) return prod
    if (Array.isArray(prod)) return prod.find(u => typeof u === 'string' && u.trim()) ?? null
    return null
}

const formatFecha = (invitation) => {
    const fecha = fechaDeEvento(invitation)
    if (fecha) return dayjs(fecha).format('DD MMM')
    return null
}

// `tab`: la pestaña la elige la topbar del admin (AdminLayout). Sin ella, la
// sección dibuja sus propias pestañas.
export const EventosSection = ({ tab: tabDeTopbar, newInvitations, profiles, refreshEventos, query = '', esPrueba, sideEvents }) => {
    const [tabLocal, setTab] = useState('calendario')
    const tab = tabDeTopbar ?? tabLocal
    const [tipo, setTipo] = useState('invitaciones')
    // Side events y Pop (los carga AdminLayout): calendario y sus tablas.
    const { sides, invitadosPorSide, error: errorSides, parchar: parcharSide } = sideEvents ?? {}
    const [ownerInputs, setOwnerInputs] = useState({})
    const [radiografia, setRadiografia] = useState({})
    // Evento abierto desde el calendario; su tarjeta se muestra en un modal.
    const [abierto, setAbierto] = useState(null)

    // Una sola invitación en edición a la vez: el panel viejo compartía un único
    // `actualCredits` entre todas las filas, así que recargar la fila B después de
    // teclear en la A le mandaba a B el valor de A.
    const [recargando, setRecargando] = useState(null)
    const [creditosNuevos, setCreditosNuevos] = useState(0)
    const [guardando, setGuardando] = useState(false)

    // Asignación de planner: mismo esquema de "un evento a la vez" que la recarga.
    const [asignando, setAsignando] = useState(null)
    const [plannerElegido, setPlannerElegido] = useState(null)
    const [guardandoPlanner, setGuardandoPlanner] = useState(false)

    // "Editar información": panel lateral con todas las columnas de la invitación.
    const [editando, setEditando] = useState(null)

    const planners = useMemo(
        () => (profiles ?? [])
            // Administración también puede quedar como planner (helpers/roles.js).
            .filter(p => esRolPlanner(p.role))
            .sort((a, b) => String(a.full_name ?? '').localeCompare(String(b.full_name ?? ''))),
        [profiles]
    )

    // Se busca en todos los perfiles, no solo en `planners`: si a alguien le
    // quitan el rol, su nombre sigue saliendo en los eventos que conserva.
    const perfilesPorId = useMemo(
        () => new Map((profiles ?? []).map(p => [p.user_id, p])),
        [profiles]
    )

    const nombrePlanner = (record) => {
        if (!record.planner_id) return null
        const perfil = perfilesPorId.get(record.planner_id)
        return perfil?.full_name || perfil?.user_email || 'Planner'
    }

    const copyToClipboard = async (textToCopy) => {
        try {
            await navigator.clipboard.writeText(textToCopy);
            message.success('Copiado')
        } catch (err) {
            console.error('Error al copiar el texto: ', err);
        }
    };

    const abrirRecarga = (invitation) => {
        setRecargando(invitation)
        setCreditosNuevos(Number(invitation.credits || 0))
    }

    const cerrarRecarga = () => {
        setRecargando(null)
        setCreditosNuevos(0)
    }

    const confirmarRecarga = async () => {
        if (!recargando) return

        setGuardando(true)
        try {
            // Pop: suma la diferencia de un golpe (side_events.credits) y
            // actualiza su fila; invitación: el total, como siempre.
            if (recargando._pop) {
                const { data } = await sumarCreditosPopAdmin(recargando.id, creditosNuevos - Number(recargando.credits || 0))
                parcharSide?.(recargando.id, { credits: data.credits })
            } else {
                await actualizarCreditosAdmin(recargando.id, creditosNuevos);
                refreshEventos()
            }
            message.success('Créditos actualizados')
            cerrarRecarga()
        } catch (error) {
            console.error('Error updating credits:', error.response?.data || error.message);
            message.error('No se pudieron actualizar los créditos')
        } finally {
            setGuardando(false)
        }
    };

    const abrirAsignarPlanner = (invitation) => {
        setAsignando(invitation)
        setPlannerElegido(invitation.planner_id ?? null)
    }

    const cerrarAsignarPlanner = () => {
        setAsignando(null)
        setPlannerElegido(null)
    }

    const confirmarPlanner = async () => {
        if (!asignando) return

        setGuardandoPlanner(true)
        try {
            await asignarPlannerAdmin(asignando.id, plannerElegido)
            message.success(plannerElegido ? 'Planner asignado' : 'Planner quitado')
            cerrarAsignarPlanner()
            refreshEventos()
        } catch (error) {
            console.error('Error assigning planner:', error.response?.data || error.message);
            message.error(error.response?.data?.msg || 'No se pudo asignar el planner')
        } finally {
            setGuardandoPlanner(false)
        }
    }

    // Quitar directo desde el menú, sin pasar por el diálogo de asignar.
    const quitarPlanner = async (invitation) => {
        try {
            await asignarPlannerAdmin(invitation.id, null)
            message.success(`Planner quitado de ${invitation.name || 'el evento'}`)
            refreshEventos()
        } catch (error) {
            console.error('Error removing planner:', error.response?.data || error.message);
            message.error(error.response?.data?.msg || 'No se pudo quitar el planner')
        }
    }

    const AddNewOwner = async (id, name) => {
        if (!name?.trim()) return

        try {
            await axios.patch(
                `${import.meta.env.VITE_API_URL}/api/invitation/add-owner`,
                { id: id, name: name },
                { headers: await supabaseAuthHeaders() }
            );
            message.success('Editado con éxito')
            refreshEventos()
            setOwnerInputs((prev) => ({
                ...prev,
                [id]: null,
            }))
        } catch (error) {
            console.error('Error updating owners:', error.response?.data || error.message);
            message.error('No se pudo agregar el dueño')
        }
    };

    const removeOwner = async (id, index) => {
        try {
            await axios.patch(
                `${import.meta.env.VITE_API_URL}/api/invitation/remove-owner`,
                { id: id, index: index },
                { headers: await supabaseAuthHeaders() }
            );
            message.success('Editado con éxito')
            refreshEventos()
        } catch (error) {
            console.error('Error removing owner:', error.response?.data || error.message);
            message.error('No se pudo quitar el dueño')
        }
    };

    const insertSideEvent = async (id) => {
        const { error } = await supabase
            .from('side_events')
            .insert({
                invitation_id: id,
                date: new Date().toISOString(),
                name: null,
                url_image: null,
                body: {
                    address: {
                        street: null,
                        number: null,
                        neighborhood: null,
                        zipcode: null,
                        country: null,
                        state: null,
                        city: null,
                        url: null,
                    },
                    hour: null,
                    image: null,
                    title: {
                        font: 'Poppins',
                        size: 36,
                        weight: 600,
                        opacity: 1,
                        line_height: 1.4
                    },
                    font: 'Poppins',
                    color: "#000000",
                    extras: null
                }
            })

        if (error) {
            console.error(error)
            message.error('No se pudo crear el side event')
            return
        }

        message.success('Side event agregado con éxito')
    }

    // ------------------------------------------------------------- datos ---

    const porTab = useMemo(() => {
        const invitaciones = newInvitations ?? []
        const reales = invitaciones.filter(i => !esPrueba(i))

        // Los activos van por fecha de evento; los que aún no la tienen, al
        // final y por fecha de alta.
        const activos = reales
            .filter(i => esEventoActivo(i))
            .sort((a, b) => {
                if (a.event_date && b.event_date) return new Date(a.event_date) - new Date(b.event_date)
                if (a.event_date) return -1
                if (b.event_date) return 1
                return new Date(b.created_at) - new Date(a.created_at)
            })

        return {
            // El calendario los coloca por fecha, así que solo entran los que
            // la tienen; incluye los ya celebrados, no solo los que vienen.
            calendario: [...reales]
                .filter(i => i.event_date)
                .sort((a, b) => new Date(a.event_date) - new Date(b.event_date)),
            activos,
            todos: [...reales].sort((a, b) => new Date(b.created_at) - new Date(a.created_at)),
            pruebas: invitaciones
                .filter(i => esPrueba(i))
                .sort((a, b) => new Date(b.created_at) - new Date(a.created_at)),
        }
    }, [newInvitations, esPrueba])

    // La radiografía se pide del evento que se abre, no de todos: son cinco
    // conteos por tabla con `head: true` y pedirlos para los 55 sería absurdo.
    // Una vez cargada se queda en memoria, así que reabrir no vuelve a pegarle.
    useEffect(() => {
        const id = abierto?.id
        if (!id || radiografia[id]) return

        let cancelado = false

        Promise.all(
            MODULOS.map(async ({ key, tabla, columna }) => {
                const { count } = await supabase
                    .from(tabla)
                    .select('*', { count: 'exact', head: true })
                    .eq(columna, id)
                return { key, count: count ?? 0 }
            })
        ).then(resultados => {
            if (cancelado) return
            const modulos = {}
            resultados.forEach(({ key, count }) => { modulos[key] = count })
            setRadiografia(previos => ({ ...previos, [id]: modulos }))
        }).catch(error => console.error('Error al cargar la radiografía:', error))

        return () => { cancelado = true }
    }, [abierto, radiografia])

    const visibles = useMemo(() => {
        const texto = query.trim().toLowerCase()

        // El buscador de la topbar es global: aquí cubre nombre, email y dueños.
        return porTab[tab].filter(i => !texto || [i.name, i.user_email, nombrePlanner(i), ...(i.owners ?? [])]
            .some(campo => String(campo ?? '').toLowerCase().includes(texto)))
    }, [porTab, tab, query, perfilesPorId])

    // Calendario: invitaciones, side events y Pop, cada tipo con su color. Solo
    // los que tienen nombre y fecha, y sin los de prueba.
    const eventosCalendario = useMemo(() => {
        const texto = query.trim().toLowerCase()
        const coincide = (...campos) => !texto || campos.some(c => String(c ?? '').toLowerCase().includes(texto))
        const conNombre = (n) => Boolean(String(n ?? '').trim())
        const invitacionPorId = new Map((newInvitations ?? []).map(i => [i.id, i]))

        const deInvitaciones = porTab.calendario
            .filter(i => conNombre(i.name) && coincide(i.name, i.user_email, ...(i.owners ?? [])))
            .map(i => ({
                key: `inv-${i.id}`,
                tipo: 'invitacion',
                nombre: i.name,
                fecha: fechaDeEvento(i),
                titulo: `${i.name} · ${i.user_email ?? ''}`,
                invitacion: i,
            }))

        const deSides = (sides ?? [])
            .map(s => ({ s, ...clasificarSide(s, invitacionPorId, esPrueba) }))
            .filter(({ s, fecha, prueba }) => conNombre(s.name) && fecha && !prueba)
            .filter(({ s, invitacion }) => coincide(s.name, s.user_email, invitacion?.name, ...(invitacion?.owners ?? [])))
            // Un Pop con varias fechas sale en cada una.
            .flatMap(({ s, invitacion, pop, fechas }) => fechas.map(fecha => ({
                key: `${pop ? 'pop' : 'side'}-${s.id}-${fecha}`,
                tipo: pop ? 'pop' : 'side',
                nombre: s.name,
                fecha,
                titulo: pop
                    ? `Pop · ${s.name}${s.user_email ? ` · ${s.user_email}` : ''}`
                    : `Side event · ${s.name}${invitacion ? ` · de ${invitacion.name}` : ''}`,
                invitacion,
                sideId: s.id,
            })))

        return [...deInvitaciones, ...deSides]
    }, [porTab, sides, newInvitations, esPrueba, query])

    // Invitación y side event abren la tarjeta de la invitación; un Pop no
    // tiene invitación, así que abre su editor.
    const abrirDelCalendario = (evento) => {
        if (evento.tipo === 'pop') {
            window.open(`https://www.iattend.site/dashboard/side?pop=${evento.sideId}`, '_blank', 'noopener')
            return
        }
        if (evento.invitacion) setAbierto(evento.invitacion)
    }

    const accionesPopup = (record) => (
        <div className={styles.popup}>
            <Link
                target='_blank'
                to={`https://www.iattend.events/${record?.data?.generals?.event?.label}/${record?.data?.generals?.event?.name}`}
                className={styles.popupItem}
            >
                <Link2 size={14} /> Ver invitación
            </Link>
            <Link
                target='_blank'
                to={`https://www.iattend.site/dashboard?id=${record?.id}`}
                className={styles.popupItem}
            >
                <ArrowUpRight size={14} /> Acceder evento
            </Link>
            <button type='button' className={styles.popupItem} onClick={() => setEditando(record)}>
                <Pencil size={14} /> Editar información
            </button>
            <button type='button' className={styles.popupItem} onClick={() => copyToClipboard(record.id)}>
                <Copy size={14} /> Copiar ID
            </button>
            <button type='button' className={styles.popupItem} onClick={() => insertSideEvent(record?.id)}>
                <Plus size={14} /> Side event
            </button>
            <button type='button' className={styles.popupItem} onClick={() => abrirAsignarPlanner(record)}>
                <UserCog size={14} /> {record.planner_id ? 'Cambiar planner' : 'Asignar planner'}
            </button>
            {record.planner_id && (
                <button type='button' className={`${styles.popupItem} ${styles.popupItemDanger}`} onClick={() => quitarPlanner(record)}>
                    <UserMinus size={14} /> Quitar planner
                </button>
            )}
        </div>
    )

    const ownersPopup = (record) => (
        <div className={styles.popup}>
            {(record.owners ?? []).map((owner, index) => (
                <div className={styles.ownerRow} key={`${owner}-${index}`}>
                    <span className={styles.ownerName}>{owner}</span>
                    <button
                        type='button'
                        aria-label={`Quitar a ${owner}`}
                        className={styles.ownerRemove}
                        onClick={() => removeOwner(record.id, index)}
                    >
                        <Minus size={13} />
                    </button>
                </div>
            ))}

            {(record.owners ?? []).length > 0 && <div className={styles.popupDivider} />}

            <Input.Search
                placeholder='Nuevo participante'
                enterButton={<Plus size={14} />}
                value={ownerInputs[record.id] || ''}
                onChange={(e) => setOwnerInputs(prev => ({ ...prev, [record.id]: e.target.value }))}
                onSearch={(value) => AddNewOwner(record.id, value)}
            />
        </div>
    )

    const chipCreditos = (record) => {
        if (!usaCreditos(record)) {
            return <span className={styles.creditsNoAplica}>no aplica</span>
        }

        const creditos = Number(record.credits || 0)
        return (
            <div className={styles.credits}>
                <span className={`${styles.creditsChip} ${creditos === 0 ? styles.creditsChipZero : ''}`}>
                    {creditos}
                </span>
                <button type='button' className={styles.recharge} onClick={() => abrirRecarga(record)}>
                    + Recargar
                </button>
            </div>
        )
    }

    const botonDuenos = (record) => {
        const owners = record.owners ?? []
        return (
            <Dropdown trigger={['click']} placement='bottomLeft' popupRender={() => ownersPopup(record)}>
                <button type='button' className={`${styles.owners} ${owners.length ? '' : styles.ownersEmpty}`}>
                    <span className={styles.ownersLabel}>
                        {owners.length ? `${owners[0]} (${owners.length})` : 'Sin asignar'}
                    </span>
                    <ChevronDown size={13} />
                </button>
            </Dropdown>
        )
    }

    const tarjetaEvento = (record) => {
        const fecha = dayjs(fechaDeEvento(record))
        const dias = fecha.startOf('day').diff(dayjs().startOf('day'), 'day')
        const modulos = radiografia[record.id]
        const owners = record.owners ?? []
        const telefono = record.phone_number
        const whatsapp = telefono ? `https://wa.me/${String(telefono).replace(/\D/g, '')}` : null

        const portada = portadaDe(record)

        return (
            <article className={styles.tarjeta} key={record.id}>
                <div className={styles.portada}>
                    {portada ? (
                        <img
                            className={styles.portadaImg}
                            src={portada}
                            alt=''
                            loading='lazy'
                            style={{ objectPosition: `center ${record.data?.cover?.image?.position ?? 'center'}` }}
                        />
                    ) : (
                        <span className={styles.portadaVacia}>Sin portada</span>
                    )}
                    <span className={`${styles.portadaCuenta} ${dias >= 0 && dias <= 7 ? styles.portadaCuentaUrgente : ''}`}>
                        {dias === 0 ? 'hoy' : dias === 1 ? 'mañana' : dias > 0
                            ? `en ${dias} días`
                            : `hace ${Math.abs(dias)} días`}
                    </span>
                </div>

                <header className={styles.tarjetaHead}>
                    <div className={styles.tarjetaTitulo}>
                        <span className={styles.tarjetaNombre}>{record.name}</span>
                        <span className={styles.tarjetaEmail}>{record.user_email}</span>
                    </div>
                    <span className={planClass(record.plan)}>{record.plan || 'sin plan'}</span>
                </header>

                <div className={styles.tarjetaFecha}>
                    <span className={styles.fechaLarga}>{fecha.format('dddd D [de] MMMM')}</span>
                </div>

                <div className={styles.contacto}>
                    {whatsapp ? (
                        <a className={styles.contactoLink} href={whatsapp} target='_blank' rel='noopener noreferrer'>
                            <Phone size={13} /> {telefono}
                        </a>
                    ) : (
                        <span className={styles.contactoVacio}>
                            <Phone size={13} /> sin teléfono
                        </span>
                    )}
                    {record.rsvp_deadline && (
                        <span className={styles.rsvp}>
                            RSVP hasta {dayjs(record.rsvp_deadline).format('D MMM')}
                        </span>
                    )}
                </div>

                <div className={styles.modulos}>
                    {MODULOS.map(({ key, label }) => {
                        const n = modulos?.[key]
                        const activo = n > 0
                        return (
                            <span
                                key={key}
                                className={`${styles.modulo} ${activo ? styles.moduloOn : ''}`}
                            >
                                {label}
                                {/* Save the date es sí/no; los demás sí tienen cantidad. */}
                                {activo && key !== 'std' && <b>{n}</b>}
                                {activo && key === 'std' && <Check size={12} />}
                            </span>
                        )
                    })}
                </div>

                <footer className={styles.tarjetaPie}>
                    {chipCreditos(record)}
                    <Dropdown trigger={['click']} placement='bottomLeft' popupRender={() => ownersPopup(record)}>
                        <button type='button' className={`${styles.owners} ${owners.length ? '' : styles.ownersEmpty}`}>
                            <span className={styles.ownersLabel}>
                                {owners.length ? `${owners[0]} (${owners.length})` : 'Sin asignar'}
                            </span>
                            <ChevronDown size={13} />
                        </button>
                    </Dropdown>
                    <Dropdown trigger={['click']} placement='bottomRight' popupRender={() => accionesPopup(record)}>
                        <button type='button' aria-label='Acciones' className={styles.iconBtn}>
                            <MoreHorizontal size={15} />
                        </button>
                    </Dropdown>
                </footer>
            </article>
        )
    }

    const delta = creditosNuevos - Number(recargando?.credits || 0)

    // Cuántos eventos hay de cada tipo en la pestaña actual (Activos / Todos /
    // Pruebas), con las mismas reglas que sus tablas (EventosSecundarios).
    const conteoPorTipo = useMemo(() => {
        const pestana = tab === 'calendario' ? 'activos' : tab
        const conteo = { invitaciones: porTab[pestana]?.length ?? 0, side: null, pop: null }
        if (!sides) return conteo
        const invitacionPorId = new Map((newInvitations ?? []).map(i => [i.id, i]))
        conteo.side = 0
        conteo.pop = 0
        sides.forEach(s => {
            const { pop, prueba, activo } = clasificarSide(s, invitacionPorId, esPrueba)
            const cuenta = pestana === 'pruebas' ? prueba : !prueba && (pestana !== 'activos' || activo)
            if (cuenta) conteo[pop ? 'pop' : 'side'] += 1
        })
        return conteo
    }, [tab, porTab, sides, newInvitations, esPrueba])

    return (
        <div className={styles.eventos}>
            {!tabDeTopbar && <div className={styles.toolbar}>
                <div className={styles.tabs}>
                    {TABS.map(({ key, label }) => (
                        <button
                            key={key}
                            type='button'
                            className={`${styles.tab} ${tab === key ? styles.tabActive : ''}`}
                            onClick={() => setTab(key)}
                        >
                            {label} {porTab[key].length}
                        </button>
                    ))}
                </div>
            </div>}

            {tab !== 'calendario' && (
                <EnTopbarFiltros>
                    <Segmentado
                        ariaLabel='Tipo de evento'
                        valor={tipo}
                        onCambio={setTipo}
                        opciones={TIPOS.map(o => ({
                            ...o,
                            label: <>{o.label}{conteoPorTipo[o.value] != null && <span className={styles.segmentoCuenta}>{conteoPorTipo[o.value]}</span>}</>,
                        }))}
                    />
                </EnTopbarFiltros>
            )}

            {tab !== 'calendario' && tipo !== 'invitaciones' ? (
                <EventosSecundarios
                    sides={sides}
                    invitadosPorSide={invitadosPorSide}
                    error={errorSides}
                    tipo={tipo}
                    tab={tab}
                    invitaciones={newInvitations}
                    esPrueba={esPrueba}
                    nombrePlanner={nombrePlanner}
                    onCreditos={(pop) => abrirRecarga({ ...pop, _pop: true })}
                    query={query}
                />
            ) : tab === 'calendario' ? (
                <EventosCalendario
                    eventos={eventosCalendario}
                    onSelect={abrirDelCalendario}
                    seleccionado={abierto ? `inv-${abierto.id}` : null}
                />
            ) : (
            <div className={styles.card}>
                {visibles.length === 0 ? (
                    <div className={styles.empty}>No hay eventos que coincidan con la búsqueda.</div>
                ) : (
                    <>
                        <div className={styles.scroller}>
                            <div className={styles.table}>
                                <div className={`${styles.row} ${styles.head}`}>
                                    <span className={styles.cell}>Nombre</span>
                                    <span className={styles.cell}>Usuario</span>
                                    <span className={styles.cell}>Plan</span>
                                    <span className={styles.cell}>Créditos</span>
                                    <span className={styles.cell}>Dueños</span>
                                    <span className={styles.cell}>Planner</span>
                                    <span className={styles.cell}>Fecha</span>
                                    <span className={styles.cell} />
                                </div>

                                {visibles.map(record => {
                                    const fecha = formatFecha(record)
                                    return (
                                        <div className={styles.row} key={record.id}>
                                            <span className={`${styles.cell} ${styles.name}`}>{record.name}</span>
                                            <span className={`${styles.cell} ${styles.email}`}>{record.user_email}</span>
                                            <span className={styles.cell}>
                                                <span className={planClass(record.plan)}>{record.plan || 'sin plan'}</span>
                                            </span>
                                            <span className={styles.cell}>{chipCreditos(record)}</span>
                                            <span className={styles.cell}>{botonDuenos(record)}</span>
                                            <span className={`${styles.cell} ${record.planner_id ? '' : styles.dateEmpty}`}>
                                                {record.planner_id
                                                    ? <span className={styles.plannerTag} title={nombrePlanner(record)}>{nombrePlanner(record)}</span>
                                                    : 'Sin planner'}
                                            </span>
                                            <span className={`${styles.cell} ${fecha ? styles.date : styles.dateEmpty}`}>
                                                {fecha || 'sin fecha'}
                                            </span>
                                            <span className={styles.cell}>
                                                <Dropdown trigger={['click']} placement='bottomRight' popupRender={() => accionesPopup(record)}>
                                                    <button type='button' aria-label='Acciones' className={styles.iconBtn}>
                                                        <MoreHorizontal size={15} />
                                                    </button>
                                                </Dropdown>
                                            </span>
                                        </div>
                                    )
                                })}
                            </div>
                        </div>

                        <div className={styles.mobileList}>
                            {visibles.map(record => {
                                const fecha = formatFecha(record)
                                return (
                                    <div className={styles.mobileRow} key={record.id}>
                                        <div className={styles.mobileTop}>
                                            <span className={styles.mobileName}>{record.name}</span>
                                            <span className={planClass(record.plan)}>{record.plan || 'sin plan'}</span>
                                            <span className={styles.mobileDate}>{fecha || 'sin fecha'}</span>
                                        </div>
                                        <div className={styles.mobileEmail}>
                                            {record.user_email}
                                            {record.planner_id && ` · Planner: ${nombrePlanner(record)}`}
                                        </div>
                                        <div className={styles.mobileBottom}>
                                            {chipCreditos(record)}
                                            {botonDuenos(record)}
                                            <Dropdown trigger={['click']} placement='bottomRight' popupRender={() => accionesPopup(record)}>
                                                <button type='button' aria-label='Acciones' className={styles.iconBtn}>
                                                    <MoreHorizontal size={15} />
                                                </button>
                                            </Dropdown>
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    </>
                )}
            </div>
            )}

            <EditarInvitacion
                invitation={editando}
                profiles={profiles}
                onClose={() => setEditando(null)}
                onGuardado={refreshEventos}
            />

            <AdminModal open={Boolean(abierto)} onClose={() => setAbierto(null)} width={420}>
                {abierto && tarjetaEvento(abierto)}
            </AdminModal>

            <AdminModal
                open={Boolean(asignando)}
                title='Asignar planner'
                onClose={cerrarAsignarPlanner}
                onConfirm={confirmarPlanner}
                confirmDisabled={(plannerElegido ?? null) === (asignando?.planner_id ?? null)}
                loading={guardandoPlanner}
                width={400}
            >
                <div className={styles.rechargeModal}>
                    <div className={styles.rechargeEvent}>
                        <span className={styles.rechargeEventName}>{asignando?.name}</span> · {asignando?.user_email}
                    </div>

                    <div>
                        <div className={styles.rechargeLabel}>Planner</div>
                        {/* Dentro del modal: el menú portaleado a <body> quedaría
                            debajo del telón del AdminModal. */}
                        <Select
                            showSearch
                            allowClear
                            placeholder={planners.length ? 'Sin planner' : 'No hay usuarios con rol planner'}
                            value={plannerElegido ?? undefined}
                            onChange={(value) => setPlannerElegido(value ?? null)}
                            optionFilterProp='label'
                            options={planners.map(p => ({
                                value: p.user_id,
                                label: `${p.full_name || 'Sin nombre'} (${p.user_email})`,
                            }))}
                            getPopupContainer={(trigger) => trigger.parentElement}
                            style={{ width: '100%' }}
                        />
                    </div>
                </div>
            </AdminModal>

            <AdminModal
                open={Boolean(recargando)}
                title='Recargar créditos'
                onClose={cerrarRecarga}
                onConfirm={confirmarRecarga}
                confirmDisabled={delta === 0}
                loading={guardando}
                width={400}
            >
                <div className={styles.rechargeModal}>
                    <div className={styles.rechargeEvent}>
                        <span className={styles.rechargeEventName}>{recargando?.name}</span> · {recargando?.user_email}
                    </div>

                    <div>
                        <div className={styles.rechargeLabel}>Créditos actuales</div>
                        <div className={styles.rechargeCurrent}>
                            <span className={styles.rechargeCurrentValue}>{Number(recargando?.credits || 0)}</span>
                        </div>
                    </div>

                    <div className={styles.rechargeQuick}>
                        {RECARGAS_RAPIDAS.map(monto => (
                            <button
                                key={monto}
                                type='button'
                                className={styles.quickChip}
                                onClick={() => setCreditosNuevos(actual => actual + monto)}
                            >
                                +{monto}
                            </button>
                        ))}
                    </div>

                    <div>
                        <div className={styles.rechargeLabel}>Nuevo total</div>
                        <InputNumber
                            min={0}
                            value={creditosNuevos}
                            onChange={(value) => setCreditosNuevos(Number(value ?? 0))}
                            style={{ width: '100%' }}
                        />
                        {delta !== 0 && (
                            <div className={`${styles.rechargeDelta} ${delta < 0 ? styles.rechargeDeltaDown : ''}`}>
                                {delta > 0 ? `+${delta}` : delta} créditos
                            </div>
                        )}
                    </div>
                </div>
            </AdminModal>
        </div>
    )
}
