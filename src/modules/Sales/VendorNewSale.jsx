import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { message } from 'antd'
import { ArrowRight, Check, ChevronDown, Search, Send, X } from 'lucide-react'
import { useVendorSession } from './VendorSessionContext'
import {
    checkUrlDisponible,
    checkCliente,
    buscarClientes,
    crearVenta,
    enviarVenta,
    fetchConfiguracionPagos,
} from './salesApi'
import { installmentLinks } from './paymentUtils'
import { formatMXN, usePlans } from '../../hooks/usePlans'
import { PHONE_CODE_OPTIONS } from '../../helpers/assets/phoneCodes'
import {
    Screen, ScreenHeader, StickyFooter, PrimaryButton, Field, TextInput, Hint, Segmented, ChipGroup, Steps, Card, CopyRow,
} from './SalesUi'
import { formatClabe, formatCurrency } from './salesFormat'
import styles from './VendorNewSale.module.css'

// Lo que puede vender un vendedor (dic 2026): PRO, Lite y Paperless. Los Pops
// ya no se venden. Precios de lista de respaldo (los de Stripe live).
const PLANS = ['PRO', 'Lite', 'Paperless']
const DEFAULT_PRICE = { PRO: 3999, Lite: 2899, Paperless: 849 }
const DISCOUNT_OPTIONS = [0, 5, 10, 15, 20]
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/*
  Crear venta (/sales). `modo`:
  · 'completa': Cliente → Evento → Pago (como siempre).
  · 'despues': la opción "Enviar después" del selector del paso Cliente (junto
    a Cliente nuevo / Ya es cliente): Cliente (solo la opción) → Pago; la venta
    queda "Por enviar" (ventas.por_enviar, sin invitación ni cliente).
  · 'enviar': una venta Por enviar (`venta`): Cliente → Evento y "Enviar
    invitación" (POST /api/ventas/:id/enviar crea la invitación y la cuenta y
    manda el acceso).
*/
const PASOS = { completa: ['cliente', 'evento', 'pago'], despues: ['cliente', 'pago'], enviar: ['cliente', 'evento'] }

export const VendorNewSale = ({ onCancel, onCreated, onSent, modo: modoInicial = 'completa', venta: ventaPorEnviar = null }) => {
    const { t } = useTranslation()
    const { vendedor } = useVendorSession()

    // "Enviar después" elegido en el selector del paso Cliente.
    const [despues, setDespues] = useState(false)
    // Nombre para identificar la venta Por enviar (ventas.notas).
    const [nombreVenta, setNombreVenta] = useState('')
    const modo = modoInicial === 'completa' && despues ? 'despues' : modoInicial
    const pasos = PASOS[modo] ?? PASOS.completa
    const [paso, setPaso] = useState(0)
    const clave = pasos[paso]
    const ultimo = paso === pasos.length - 1

    // Paso 1 — datos del cliente
    const [esClienteExistente, setEsClienteExistente] = useState(false)
    const [nombreCliente, setNombreCliente] = useState('')
    const [correoCliente, setCorreoCliente] = useState('')
    const [clienteStatus, setClienteStatus] = useState(null) // null | 'checking' | 'nuevo' | 'existente'
    const [clienteNombreDetectado, setClienteNombreDetectado] = useState(null)
    const [clienteSeleccionado, setClienteSeleccionado] = useState(null)
    const [busquedaCliente, setBusquedaCliente] = useState('')
    const [clientOptions, setClientOptions] = useState([])
    const [searchingClientes, setSearchingClientes] = useState(false)
    const clientSearchDebounceRef = useRef(null)

    // Paso 2 — evento
    const [tipoEvento, setTipoEvento] = useState('boda')
    const [urlEvento, setUrlEvento] = useState('')
    const [urlStatus, setUrlStatus] = useState(null) // null | 'checking' | 'disponible' | 'ocupada'
    const [lada, setLada] = useState('+52')
    const [telefonoLocal, setTelefonoLocal] = useState('')
    const [owner1, setOwner1] = useState('')
    const [owner2, setOwner2] = useState('')
    const [fechaEvento, setFechaEvento] = useState('')

    // Paso 3 — pago
    const [plan, setPlan] = useState(ventaPorEnviar?.plan ?? 'PRO')
    const [descuentoPct, setDescuentoPct] = useState(0)
    // Precio personalizado: el vendedor escribe el monto (sin descuento ni
    // links de Stripe, que cobran precios fijos).
    const [personalizado, setPersonalizado] = useState(false)
    const [precioManual, setPrecioManual] = useState('')
    const [configPagos, setConfigPagos] = useState(null)

    const [submitting, setSubmitting] = useState(false)
    const [error, setError] = useState('')

    const canDiscount = Number(vendedor?.descuento_max_pct) > 0
    const discountOptions = useMemo(
        () => DISCOUNT_OPTIONS.filter((d) => d <= Number(vendedor?.descuento_max_pct || 0)),
        [vendedor]
    )
    const precioAcordado = useMemo(
        () => (personalizado ? Math.round(Number(precioManual) || 0) : Math.round(DEFAULT_PRICE[plan] * (1 - descuentoPct / 100))),
        [plan, descuentoPct, personalizado, precioManual]
    )
    const linkPago = personalizado ? undefined : configPagos?.stripe_links?.[`${plan}_${descuentoPct}`]
        || (descuentoPct === 0 ? configPagos?.stripe_links?.[plan] : undefined)
    // Links a meses: cobran un precio fijo (el de Stripe), así que solo
    // aplican sin descuento. El monto sale del catálogo.
    const { getPlan } = usePlans()
    const linksMeses = descuentoPct === 0 && !personalizado
        ? installmentLinks(configPagos?.stripe_links, plan).map(link => ({
            ...link,
            amount: getPlan(plan)?.installments?.find(term => term.months === link.months)?.amount,
        }))
        : []

    const clienteCompleto = despues ? !!nombreVenta.trim() : esClienteExistente
        ? !!clienteSeleccionado
        : !!nombreCliente.trim() && EMAIL_RE.test(correoCliente.trim())

    const eventoCompleto = !!urlEvento.trim()
        && urlStatus !== 'ocupada'
        && !!telefonoLocal.trim()
        && !!fechaEvento
        && (tipoEvento !== 'boda' || (!!owner1.trim() && !!owner2.trim()))

    const nombreClienteFinal = esClienteExistente ? (clienteSeleccionado?.nombre || clienteSeleccionado?.correo) : nombreCliente.trim()

    useEffect(() => {
        fetchConfiguracionPagos().then(({ data }) => setConfigPagos(data)).catch(() => {})
    }, [])

    useEffect(() => {
        if (!urlEvento.trim()) { setUrlStatus(null); return }
        setUrlStatus('checking')
        const timer = setTimeout(async () => {
            try {
                const { data } = await checkUrlDisponible(urlEvento.trim())
                setUrlStatus(data.disponible ? 'disponible' : 'ocupada')
            } catch { setUrlStatus(null) }
        }, 400)
        return () => clearTimeout(timer)
    }, [urlEvento])

    useEffect(() => {
        if (esClienteExistente) { setClienteStatus(null); return }
        const correo = correoCliente.trim()
        if (!EMAIL_RE.test(correo)) {
            setClienteStatus(null); setClienteNombreDetectado(null); return
        }
        setClienteStatus('checking')
        const timer = setTimeout(async () => {
            try {
                const { data } = await checkCliente(correo)
                setClienteStatus(data.existe ? 'existente' : 'nuevo')
                setClienteNombreDetectado(data.nombre)
            } catch { setClienteStatus(null) }
        }, 400)
        return () => clearTimeout(timer)
    }, [correoCliente, esClienteExistente])

    // Al cambiar de paso se empieza arriba y se limpia el error del anterior
    useEffect(() => {
        window.scrollTo({ top: 0 })
        setError('')
    }, [paso])

    const handleSearchClientes = (q) => {
        setBusquedaCliente(q)
        clearTimeout(clientSearchDebounceRef.current)
        if (!q || q.trim().length < 2) { setClientOptions([]); setSearchingClientes(false); return }
        setSearchingClientes(true)
        clientSearchDebounceRef.current = setTimeout(async () => {
            try {
                const { data } = await buscarClientes(q.trim())
                setClientOptions(data?.clientes || [])
            } catch { setClientOptions([]) }
            finally { setSearchingClientes(false) }
        }, 400)
    }

    const handleTipoCliente = (existente) => {
        setEsClienteExistente(existente)
        setClienteSeleccionado(null)
        setClientOptions([])
        setBusquedaCliente('')
        setNombreCliente('')
        setCorreoCliente('')
        setClienteStatus(null)
    }

    const handleCopy = (texto) => {
        navigator.clipboard.writeText(texto)
        message.success(t('sales.new_sale.copied'))
    }

    const handleBack = () => (paso === 0 ? onCancel() : setPaso(paso - 1))

    const handleNext = () => {
        if (clave === 'cliente' && despues) {
            if (!nombreVenta.trim()) { setError(t('sales.new_sale.err_sale_name')); return }
        } else if (clave === 'cliente') {
            if (esClienteExistente && !clienteSeleccionado) { setError(t('sales.new_sale.err_select_client')); return }
            if (!esClienteExistente && nombreCliente.trim() && correoCliente.trim() && !EMAIL_RE.test(correoCliente.trim())) {
                setError(t('sales.new_sale.err_email')); return
            }
            if (!clienteCompleto) { setError(t('sales.new_sale.err_required')); return }
        }
        if (clave === 'evento') {
            if (urlStatus === 'ocupada') { setError(t('sales.new_sale.err_url_taken')); return }
            if (!eventoCompleto) { setError(t('sales.new_sale.err_required')); return }
        }
        setPaso(paso + 1)
    }

    // Datos del cliente y del evento (los mismos de crear venta y de enviar).
    const datosClienteEvento = () => ({
        tipo_evento: tipoEvento,
        url_evento: urlEvento.trim(),
        telefono: `${lada}${telefonoLocal.trim().replace(/\D/g, '')}`,
        owners: tipoEvento === 'boda' ? [owner1.trim(), owner2.trim()] : [],
        fecha_evento: fechaEvento,
        ...(esClienteExistente
            ? { cliente_id: clienteSeleccionado.user_id, correo_cliente: clienteSeleccionado.correo, nombre_cliente: clienteSeleccionado.nombre || '' }
            : { correo_cliente: correoCliente.trim(), nombre_cliente: nombreCliente.trim() }),
    })
    const pagoPayload = () => ({
        plan,
        precio_acordado: Number(precioAcordado),
        descuento_pct: canDiscount && !personalizado ? Number(descuentoPct) || 0 : 0,
        precio_personalizado: personalizado || undefined,
    })

    const handleSubmit = async () => {
        if (submitting) return
        setError('')
        if (personalizado && !(precioAcordado > 0)) { setError(t('sales.new_sale.err_custom_price')); return }

        // Venta "para enviar después": solo el pago.
        if (modo === 'despues') {
            setSubmitting(true)
            try {
                const { data } = await crearVenta({ ...pagoPayload(), enviar_despues: true, nombre_venta: nombreVenta.trim() })
                onCreated({
                    venta_id: data.venta_id,
                    evento: nombreVenta.trim(),
                    nombre: nombreVenta.trim(),
                    plan,
                    precio_acordado: Number(precioAcordado),
                    descuento_pct: pagoPayload().descuento_pct,
                    total_pagado: 0,
                    saldo_pendiente: Number(precioAcordado),
                    estado_pago: 'sin_pago',
                    url_publica: null,
                    por_enviar: true,
                })
            } catch (err) {
                setError(err.response?.data?.msg || t('sales.new_sale.err_generic'))
            } finally {
                setSubmitting(false)
            }
            return
        }

        // Completar una venta Por enviar y mandarle el acceso.
        if (modo === 'enviar') {
            if (!clienteCompleto || !eventoCompleto) { setError(t('sales.new_sale.err_required')); return }
            if (urlStatus === 'ocupada') { setError(t('sales.new_sale.err_url_taken')); return }
            setSubmitting(true)
            try {
                const { data } = await enviarVenta(ventaPorEnviar.venta_id, datosClienteEvento())
                message.success(t('sales.new_sale.sent_ok', { evento: data.evento }))
                onSent?.(data)
            } catch (err) {
                setError(err.response?.data?.msg || t('sales.new_sale.err_generic'))
            } finally {
                setSubmitting(false)
            }
            return
        }

        if (!clienteCompleto || !eventoCompleto) {
            setError(t('sales.new_sale.err_required')); return
        }
        if (urlStatus === 'ocupada') {
            setError(t('sales.new_sale.err_url_taken')); return
        }

        setSubmitting(true)
        try {
            const clientePayload = esClienteExistente
                ? { cliente_id: clienteSeleccionado.user_id }
                : { correo_cliente: correoCliente.trim(), nombre_cliente: nombreCliente.trim() }

            const { data } = await crearVenta({
                tipo_evento: tipoEvento,
                url_evento: urlEvento.trim(),
                telefono: `${lada}${telefonoLocal.trim().replace(/\D/g, '')}`,
                owners: tipoEvento === 'boda' ? [owner1.trim(), owner2.trim()] : [],
                fecha_evento: fechaEvento,
                plan,
                ...pagoPayload(),
                ...clientePayload,
            })

            const evento = tipoEvento === 'boda'
                ? `${owner1.trim()} & ${owner2.trim()}`
                : nombreClienteFinal || urlEvento.trim()

            onCreated({
                venta_id: data.venta_id,
                evento,
                plan,
                precio_acordado: Number(precioAcordado),
                descuento_pct: pagoPayload().descuento_pct,
                total_pagado: 0,
                saldo_pendiente: Number(precioAcordado),
                estado_pago: 'sin_pago',
                url_publica: data.url_publica,
            })
        } catch (err) {
            setError(err.response?.data?.msg || t('sales.new_sale.err_generic'))
        } finally {
            setSubmitting(false)
        }
    }

    const pasoCompleto = clave === 'cliente' ? clienteCompleto : clave === 'evento' ? eventoCompleto : precioAcordado > 0
    const errorMsg = error && <p className={styles.error} role="alert">{error}</p>

    const footer = (
        <StickyFooter solid>
            {errorMsg}
            {clave === 'evento' && (
                <div className={styles.footerSummary}>
                    <span>{t('sales.new_sale.client')}: <strong>{nombreClienteFinal}</strong></span>
                    <span>{ventaPorEnviar ? `${ventaPorEnviar.plan} · ${formatCurrency(ventaPorEnviar.precio_acordado)}` : `${plan} · ${formatCurrency(precioAcordado)}`}</span>
                </div>
            )}
            {!ultimo ? (
                <PrimaryButton disabled={!pasoCompleto} onClick={handleNext} iconEnd={<ArrowRight size={18} aria-hidden="true" />}>
                    {clave === 'cliente' && !despues ? t('sales.new_sale.continue_event') : t('sales.new_sale.continue_payment')}
                </PrimaryButton>
            ) : modo === 'enviar' ? (
                <PrimaryButton icon={<Send size={18} />} disabled={!pasoCompleto} loading={submitting} onClick={handleSubmit}>
                    {submitting ? t('sales.new_sale.sending') : t('sales.new_sale.send_invitation')}
                </PrimaryButton>
            ) : (
                <PrimaryButton icon={<Check size={20} />} disabled={!pasoCompleto} loading={submitting} onClick={handleSubmit}>
                    {submitting ? t('sales.new_sale.submitting') : t('sales.new_sale.submit_amount', { amount: formatCurrency(precioAcordado) })}
                </PrimaryButton>
            )}
        </StickyFooter>
    )

    return (
        <Screen footer={footer}>
            <ScreenHeader
                title={t(modo === 'despues' ? 'sales.new_sale.title_later' : modo === 'enviar' ? 'sales.new_sale.title_send' : 'sales.new_sale.title')}
                onBack={handleBack}
                backLabel={paso === 0 ? t('sales.new_sale.cancel') : t('sales.new_sale.back')}
                aside={pasos.length > 1 ? t('sales.new_sale.step_of', { n: paso + 1, total: pasos.length }) : undefined}
            />
            {pasos.length > 1 && (
                <Steps
                    current={paso}
                    labels={pasos.map((p) => t(`sales.new_sale.step_${p === 'cliente' ? 'client' : p === 'evento' ? 'event' : 'payment'}`))}
                />
            )}
            {modo === 'enviar' && ventaPorEnviar && (
                <Hint>{ventaPorEnviar.nombre && <strong>{ventaPorEnviar.nombre} · </strong>}{t('sales.new_sale.send_hint', { plan: ventaPorEnviar.plan, amount: formatCurrency(ventaPorEnviar.precio_acordado) })}</Hint>
            )}

            {/* ── Paso: cliente ── */}
            {clave === 'cliente' && (
                <>
                    <Segmented
                        label={t('sales.new_sale.block_client')}
                        value={despues ? 'despues' : esClienteExistente}
                        onChange={(v) => {
                            if (v === 'despues') { setDespues(true); return }
                            setDespues(false)
                            handleTipoCliente(v)
                        }}
                        options={[
                            { value: false, label: t('sales.new_sale.client_new') },
                            { value: true, label: t('sales.new_sale.client_existing_tab') },
                            // Solo al crear una venta (no al llenar una Por enviar).
                            ...(modoInicial === 'completa' ? [{ value: 'despues', label: t('sales.new_sale.client_later_tab') }] : []),
                        ]}
                    />

                    {despues ? (
                        <Field label={t('sales.new_sale.sale_name')} htmlFor="ns-sale-name" hint={<Hint>{t('sales.new_sale.later_hint')}</Hint>}>
                            <TextInput
                                id="ns-sale-name"
                                maxLength={80}
                                placeholder={t('sales.new_sale.sale_name_placeholder')}
                                value={nombreVenta}
                                onChange={(e) => setNombreVenta(e.target.value)}
                            />
                        </Field>
                    ) : esClienteExistente ? (
                        clienteSeleccionado ? (
                            <Card className={styles.selectedClient}>
                                <div className={styles.clientText}>
                                    <span className={styles.clientName}>{clienteSeleccionado.nombre || clienteSeleccionado.correo}</span>
                                    <span className={styles.clientMail}>{clienteSeleccionado.correo}</span>
                                </div>
                                <button type="button" className={styles.linkBtn} onClick={() => setClienteSeleccionado(null)}>
                                    {t('sales.new_sale.change')}
                                </button>
                            </Card>
                        ) : (
                            <Field label={t('sales.new_sale.search_client')} htmlFor="ns-search">
                                <div className={styles.searchBox}>
                                    <Search size={18} className={styles.searchIcon} aria-hidden="true" />
                                    <TextInput
                                        id="ns-search"
                                        className={styles.searchInput}
                                        type="search"
                                        autoComplete="off"
                                        placeholder={t('sales.new_sale.search_client_placeholder')}
                                        value={busquedaCliente}
                                        onChange={(e) => handleSearchClientes(e.target.value)}
                                    />
                                </div>
                                {searchingClientes && <Hint>{t('sales.new_sale.client_checking')}</Hint>}
                                {!searchingClientes && busquedaCliente.trim().length >= 2 && clientOptions.length === 0 && (
                                    <Hint>{t('sales.new_sale.no_clients')}</Hint>
                                )}
                                {clientOptions.length > 0 && (
                                    <ul className={styles.results}>
                                        {clientOptions.map(c => (
                                            <li key={c.user_id}>
                                                <button type="button" className={styles.result} onClick={() => setClienteSeleccionado(c)}>
                                                    <span className={styles.clientName}>{c.nombre || c.correo}</span>
                                                    <span className={styles.clientMail}>{c.correo}</span>
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </Field>
                        )
                    ) : (
                        <>
                            <Field label={t('sales.new_sale.client_name')} htmlFor="ns-name">
                                <TextInput id="ns-name" autoComplete="name" value={nombreCliente} onChange={(e) => setNombreCliente(e.target.value)} />
                            </Field>
                            <Field
                                label={t('sales.new_sale.client_email')}
                                htmlFor="ns-email"
                                hint={
                                    clienteStatus === 'checking' ? <Hint>{t('sales.new_sale.client_checking')}</Hint>
                                        : clienteStatus === 'existente' ? <Hint tone="success">✓ {t('sales.new_sale.client_existing', { nombre: clienteNombreDetectado })}</Hint>
                                            : <Hint>{t('sales.new_sale.client_email_hint')}</Hint>
                                }
                            >
                                <TextInput
                                    id="ns-email"
                                    type="email"
                                    inputMode="email"
                                    autoComplete="email"
                                    autoCapitalize="none"
                                    placeholder="cliente@correo.com"
                                    value={correoCliente}
                                    onChange={(e) => setCorreoCliente(e.target.value)}
                                />
                            </Field>
                        </>
                    )}
                </>
            )}

            {/* ── Paso: evento ── */}
            {clave === 'evento' && (
                <>
                    <Field label={t('sales.new_sale.event_type')}>
                        <Segmented
                            label={t('sales.new_sale.event_type')}
                            value={tipoEvento}
                            onChange={setTipoEvento}
                            options={[
                                { value: 'boda', label: t('sales.new_sale.event_type_boda') },
                                { value: 'xv', label: t('sales.new_sale.event_type_xv') },
                            ]}
                        />
                    </Field>

                    {tipoEvento === 'boda' && (
                        <div className={styles.twoCols}>
                            <Field label={t('sales.new_sale.owner_1')} htmlFor="ns-o1">
                                <TextInput id="ns-o1" value={owner1} onChange={(e) => setOwner1(e.target.value)} />
                            </Field>
                            <Field label={t('sales.new_sale.owner_2')} htmlFor="ns-o2">
                                <TextInput id="ns-o2" value={owner2} onChange={(e) => setOwner2(e.target.value)} />
                            </Field>
                        </div>
                    )}

                    <Field
                        label={t('sales.new_sale.event_url')}
                        htmlFor="ns-url"
                        hint={urlStatus === 'ocupada' && <Hint tone="error">{t('sales.new_sale.url_taken_hint')}</Hint>}
                    >
                        <div className={styles.inputWithBadge}>
                            <TextInput
                                id="ns-url"
                                autoCapitalize="none"
                                autoCorrect="off"
                                placeholder="ale-santiago"
                                value={urlEvento}
                                onChange={(e) => setUrlEvento(e.target.value.toLowerCase().replace(/\s+/g, '-'))}
                            />
                            {urlStatus && (
                                <span className={`${styles.badge} ${styles[`badge_${urlStatus}`]}`}>
                                    {urlStatus === 'disponible' && <Check size={12} strokeWidth={3} aria-hidden="true" />}
                                    {urlStatus === 'ocupada' && <X size={12} strokeWidth={3} aria-hidden="true" />}
                                    {t(`sales.new_sale.url_${urlStatus === 'disponible' ? 'available' : urlStatus === 'ocupada' ? 'taken' : 'checking'}`)}
                                </span>
                            )}
                        </div>
                    </Field>

                    <Field label={t('sales.new_sale.phone')} htmlFor="ns-phone">
                        <div className={styles.phoneRow}>
                            <div className={styles.selectWrap}>
                                <select
                                    className={styles.nativeSelect}
                                    value={lada}
                                    onChange={(e) => setLada(e.target.value)}
                                    aria-label={t('sales.new_sale.country_code')}
                                >
                                    {PHONE_CODE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                                </select>
                                <ChevronDown size={16} className={styles.selectChevron} aria-hidden="true" />
                            </div>
                            <TextInput
                                id="ns-phone"
                                type="tel"
                                inputMode="numeric"
                                autoComplete="tel-national"
                                placeholder="614 123 4567"
                                value={telefonoLocal}
                                onChange={(e) => setTelefonoLocal(e.target.value.replace(/\D/g, ''))}
                            />
                        </div>
                    </Field>

                    <Field label={t('sales.new_sale.event_date')} htmlFor="ns-date">
                        <TextInput
                            id="ns-date"
                            type="date"
                            className={styles.dateInput}
                            value={fechaEvento}
                            onChange={(e) => setFechaEvento(e.target.value)}
                        />
                    </Field>
                </>
            )}

            {/* ── Paso: pago ── */}
            {clave === 'pago' && (
                <>
                    <Field label={t('sales.new_sale.plan')}>
                        <div className={styles.planGrid} role="radiogroup" aria-label={t('sales.new_sale.plan')}>
                            {PLANS.map(p => (
                                <button
                                    key={p}
                                    type="button"
                                    role="radio"
                                    aria-checked={plan === p}
                                    className={`${styles.planCard} ${plan === p ? styles.planCardActive : ''}`}
                                    onClick={() => setPlan(p)}
                                >
                                    {plan === p && <span className={styles.planCheck}><Check size={14} strokeWidth={3} /></span>}
                                    <span className={styles.planName}>{p}</span>
                                    <span className={styles.planPrice}>{formatCurrency(DEFAULT_PRICE[p])}</span>
                                </button>
                            ))}
                        </div>
                    </Field>

                    {/* Descuento (si el vendedor puede dar) y "Personalizado": un
                        precio escrito a mano. */}
                    <Field label={t(canDiscount ? 'sales.new_sale.discount_label' : 'sales.new_sale.price_label')}>
                        <ChipGroup
                            fill={discountOptions.length + 1 <= 4}
                            label={t('sales.new_sale.discount_label')}
                            value={personalizado ? 'custom' : descuentoPct}
                            onChange={(v) => {
                                if (v === 'custom') { setPersonalizado(true); return }
                                setPersonalizado(false)
                                setDescuentoPct(v)
                            }}
                            options={[
                                ...(canDiscount ? discountOptions : [0]).map(d => ({
                                    value: d,
                                    label: d === 0 ? t(canDiscount ? 'sales.new_sale.no_discount_short' : 'sales.new_sale.list_price_short') : `${d}%`,
                                })),
                                { value: 'custom', label: t('sales.new_sale.custom_price') },
                            ]}
                        />
                    </Field>

                    {personalizado && (
                        <Field label={t('sales.new_sale.custom_price_label')} htmlFor="ns-custom" hint={<Hint>{t('sales.new_sale.custom_price_hint')}</Hint>}>
                            <TextInput
                                id="ns-custom"
                                type="text"
                                inputMode="numeric"
                                placeholder={String(DEFAULT_PRICE[plan])}
                                value={precioManual}
                                onChange={(e) => setPrecioManual(e.target.value.replace(/\D/g, '').slice(0, 6))}
                            />
                        </Field>
                    )}

                    <Card>
                        <div className={styles.priceRow}>
                            <span>{t('sales.new_sale.list_price')}</span>
                            <span>{formatCurrency(DEFAULT_PRICE[plan])}</span>
                        </div>
                        {descuentoPct > 0 && !personalizado && (
                            <div className={styles.priceRow}>
                                <span>{t('sales.new_sale.discount_line', { pct: descuentoPct })}</span>
                                <span>−{formatCurrency(DEFAULT_PRICE[plan] - precioAcordado)}</span>
                            </div>
                        )}
                        <div className={styles.priceTotal}>
                            <span>{t('sales.new_sale.subtotal')}</span>
                            <span className={styles.priceTotalValue}>{formatCurrency(precioAcordado)}</span>
                        </div>
                    </Card>

                    {(linkPago || linksMeses.length > 0 || configPagos?.transferencia) && (
                        <Field label={t('sales.new_sale.how_pays')}>
                            <Card className={styles.listCard}>
                                {linkPago && (
                                    <CopyRow
                                        primary
                                        title={descuentoPct > 0
                                            ? t('sales.new_sale.payment_link_plan_discount', { plan, pct: descuentoPct })
                                            : t('sales.new_sale.payment_link_plan', { plan })}
                                        value={linkPago.replace(/^https?:\/\//, '')}
                                        href={linkPago}
                                        copyLabel={t('sales.new_sale.copy')}
                                        onCopy={() => handleCopy(linkPago)}
                                    />
                                )}
                                {linksMeses.map(({ months, url, amount }) => (
                                    <CopyRow
                                        key={months}
                                        title={`${t('sales.new_sale.installments_link', { plan, months })}${amount ? ` · ${formatMXN(amount)}` : ''}`}
                                        value={url.replace(/^https?:\/\//, '')}
                                        href={url}
                                        copyLabel={t('sales.new_sale.copy')}
                                        onCopy={() => handleCopy(url)}
                                    />
                                ))}
                                {configPagos?.transferencia && (
                                    <CopyRow
                                        mono
                                        title={t('sales.payment.transfer')}
                                        value={formatClabe(configPagos.transferencia.clabe)}
                                        copyLabel={t('sales.new_sale.copy')}
                                        onCopy={() => handleCopy(configPagos.transferencia.clabe)}
                                    />
                                )}
                            </Card>
                        </Field>
                    )}
                </>
            )}
        </Screen>
    )
}
