/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useEffect, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { supabase } from '../lib/supabase'
import { useLia } from './LiaContext'
import { avisoNoEntregada } from '../modules/GuestManagement/entregaWhatsapp'

const DashboardRealtimeContext = createContext(null)

const WATCHED_TABLES = [
    'guests',
    'invitation_message_dispatches',
    'whatsapp_incoming_messages',
    'whatsapp_freetext_dispatches',
    'side_events_guests',
    // créditos de un Pop (CreditController en modo pop)
    'side_events',
    'invitations',
    'save_the_date_reactions',
]

export const DashboardRealtimeProvider = ({ children }) => {
    const [searchParams] = useSearchParams()
    const id = searchParams.get('id')
    // Un Pop (/dashboard/side?pop=<id>) no trae invitación: el
    // canal se abre por el side event y las notificaciones se filtran por él.
    const popId = searchParams.get('pop') ?? searchParams.get('flash')
    const canal = id || (popId ? `flash-${popId}` : null)
    const listenersRef = useRef({})
    const sideEventIdsRef = useRef(new Set())
    const { notify } = useLia()
    const { t } = useTranslation()

    const subscribe = useCallback((table, cb) => {
        if (!listenersRef.current[table]) listenersRef.current[table] = new Set()
        listenersRef.current[table].add(cb)
        return () => listenersRef.current[table]?.delete(cb)
    }, [])

    // Load side event IDs for this invitation so we can filter side_events_guests
    useEffect(() => {
        if (!id) {
            sideEventIdsRef.current = new Set(popId ? [String(popId)] : [])
            return
        }
        sideEventIdsRef.current = new Set()
        supabase
            .from('side_events')
            .select('id')
            .eq('invitation_id', id)
            .then(({ data }) => {
                if (data) sideEventIdsRef.current = new Set(data.map(s => String(s.id)))
            })
    }, [id, popId])

    useEffect(() => {
        if (!canal) return
        const u1 = subscribe('guests', (payload) => {
            const row = payload.new || payload.old
            if (!row || String(row.invitation_id) !== String(id)) return
            if (row.last_action_by === 'admin' || row.last_action_by === 'system') return
            if (row.state === 'confirmado') {
                notify({ type: 'success', title: t('guests.notification_title'), body: `${row.name} ${t('guests.notification_confirmed_suffix')}` })
            } else if (row.state === 'rechazado') {
                notify({ type: 'error', title: t('guests.notification_title'), body: `${t('guests.notification_rejected_prefix')} ${row.name} ${t('guests.notification_rejected_suffix')}` })
            }
        })
        const u2 = subscribe('side_events_guests', (payload) => {
            const row = payload.new || payload.old
            if (!row || !sideEventIdsRef.current.has(String(row.side_events_id))) return
            if (row.state === 'confirmado') {
                notify({ type: 'success', title: t('guests.notification_title'), body: `${row.name} ${t('guests.notification_confirmed_suffix')}` })
            } else if (row.state === 'rechazado') {
                notify({ type: 'error', title: t('guests.notification_title'), body: `${t('guests.notification_rejected_prefix')} ${row.name} ${t('guests.notification_rejected_suffix')}` })
            }
        })
        const u3 = subscribe('whatsapp_incoming_messages', async (payload) => {
            const row = payload.new || payload.old
            if (!row || row.read || !row.dispatch_id) return
            const { data } = await supabase
                .from('invitation_message_dispatches')
                .select('invitation_id, side_event_id')
                .eq('id', row.dispatch_id)
                .single()
            if (!data) return
            if (id ? String(data.invitation_id) !== String(id) : String(data.side_event_id) !== String(popId)) return
            notify({ type: 'info', title: row.contact_name || row.from_phone, body: row.message_body?.slice(0, 80) || 'Nuevo mensaje' })
        })
        // Una invitación que WhatsApp no pudo entregar: a quién y por qué.
        const u4 = subscribe('invitation_message_dispatches', (payload) => {
            const row = payload.new
            if (!row?.id) return
            if (id ? String(row.invitation_id) !== String(id) : String(row.side_event_id) !== String(popId)) return
            const aviso = avisoNoEntregada(row, t)
            if (aviso) notify(aviso)
        })
        return () => { u1(); u2(); u3(); u4() }
    }, [id, popId, canal, subscribe, notify, t])

    useEffect(() => {
        if (!canal) return

        // Use reduce to chain .on() calls properly, preserving the return value
        const channel = WATCHED_TABLES.reduce(
            (ch, table) =>
                ch.on('postgres_changes', { event: '*', schema: 'public', table }, (payload) => {
                    console.log(`[DashboardRealtime] event on ${table}:`, payload.eventType, payload.new || payload.old)
                    listenersRef.current[table]?.forEach(cb => {
                        try { cb(payload) } catch (e) {
                            console.error(`[DashboardRealtime] callback error on ${table}:`, e)
                        }
                    })
                }),
            supabase.channel(`dashboard_rt_${canal}`)
        )

        channel.subscribe((status) => {
            console.log('[DashboardRealtime] status:', status, '| id:', canal)
        })

        return () => { supabase.removeChannel(channel) }
    }, [canal])

    return (
        <DashboardRealtimeContext.Provider value={{ subscribe }}>
            {children}
        </DashboardRealtimeContext.Provider>
    )
}

// Fuera del provider no hay a qué suscribirse: `optional` permite que una
// pantalla pública (p. ej. el Save the Date de demo) reuse componentes del
// dashboard sin reventar. Sin `optional` sigue avisando del error.
const NO_REALTIME = { subscribe: () => () => { } }

export const useDashboardRealtime = ({ optional = false } = {}) => {
    const ctx = useContext(DashboardRealtimeContext)
    if (!ctx && optional) return NO_REALTIME
    if (!ctx) throw new Error('useDashboardRealtime must be used inside DashboardRealtimeProvider')
    return ctx
}
