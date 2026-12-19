import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import s from './BotonGuardar.module.css'

/*
  Guardar del editor de la invitación (handoff "Botón Guardar", 18 dic 2026):
  una sola píldora con cinco estados —Sin guardar (oscura, guarda), Guardando
  (oscura, spinner), Guardado (clara, palomita), Autoguardando (clara, tres
  puntos) y Autoguardado activo (clara, palomita + punto verde)— más el error
  ("Reintentar", oscura). Desde Guardado / Autoguardado activo, tocarla abre el
  desplegable "Guardar automáticamente" con su switch.
  Props: saved, onGuardar (async: Publicar / Escribir de BuildPage) y
  autoguardado = { activo, onCambiar, estado: 'guardado'|'guardando'|'error', onReintentar }.
*/
export const BotonGuardar = ({ saved, onGuardar, autoguardado }) => {
    const { t } = useTranslation()
    const { activo, onCambiar, estado, onReintentar } = autoguardado
    const [manual, setManual] = useState(false)
    const [errorManual, setErrorManual] = useState(false)
    const [abierto, setAbierto] = useState(false)
    const [anuncio, setAnuncio] = useState('')
    const pildora = useRef(null)
    const caja = useRef(null)
    const idDialogo = useId()

    const error = errorManual || estado === 'error'
    const id = manual ? 'guardando'
        : estado === 'guardando' ? 'autoguardando'
            : error ? 'error'
                : !saved && !activo ? 'pendiente'
                    : activo ? 'activo' : 'guardado'
    const oscura = id === 'pendiente' || id === 'guardando' || id === 'error'
    const ocupada = id === 'guardando' || id === 'autoguardando'
    const abre = id === 'guardado' || id === 'activo'

    // Anuncios (aria-live) al cambiar de estado.
    const previo = useRef(id)
    useEffect(() => {
        const antes = previo.current
        previo.current = id
        if (antes === id) return
        // Guardado ↔ Autoguardado activo = el switch: ya lo anunció cambiar().
        if ((antes === 'guardado' && id === 'activo') || (antes === 'activo' && id === 'guardado')) return
        if (ocupada) setAnuncio(t('build_save.saving'))
        else if (id === 'error') setAnuncio(t('build_save.error'))
        else if (abre) setAnuncio(t('build_save.saved'))
    }, [id])
    // El desplegable solo existe en Guardado / Autoguardado activo.
    useEffect(() => { if (!abre) setAbierto(false) }, [abre])
    // Clic fuera o Esc lo cierran; el foco vuelve a la píldora.
    useEffect(() => {
        if (!abierto) return undefined
        const cerrar = (foco) => { setAbierto(false); if (foco) pildora.current?.focus() }
        const fuera = (e) => { if (!caja.current?.contains(e.target)) cerrar(false) }
        const tecla = (e) => { if (e.key === 'Escape') { e.stopPropagation(); cerrar(true) } }
        document.addEventListener('pointerdown', fuera)
        document.addEventListener('keydown', tecla, true)
        return () => { document.removeEventListener('pointerdown', fuera); document.removeEventListener('keydown', tecla, true) }
    }, [abierto])

    const guardar = async () => {
        setErrorManual(false)
        setManual(true)
        try { await onGuardar?.() } catch { setErrorManual(true) } finally { setManual(false) }
    }
    const tocar = () => {
        if (ocupada) return
        if (id === 'error') { if (errorManual || !activo) guardar(); else onReintentar?.(); return }
        if (id === 'pendiente') { guardar(); return }
        setAbierto((v) => !v)
    }
    const cambiar = (on) => {
        onCambiar(on)
        setAnuncio(t(on ? 'build_save.auto_on' : 'build_save.auto_off'))
        // Con cambios pendientes, encenderlo cierra el desplegable (y guarda ya).
        if (on && !saved) setAbierto(false)
    }

    const texto = id === 'pendiente' ? t('build_save.save')
        : ocupada ? t('build_save.saving')
            : id === 'error' ? t('build_save.retry')
                : t('build_save.saved')
    const etiqueta = id === 'activo' ? t('build_save.saved_auto_label') : texto

    return (
        <div className={s.caja} ref={caja}>
            <button
                ref={pildora}
                type="button"
                className={s.pildora}
                data-oscura={oscura || undefined}
                data-ocupada={ocupada || undefined}
                aria-disabled={ocupada || undefined}
                aria-label={etiqueta}
                title={abre && !abierto ? t('build_save.settings') : undefined}
                aria-haspopup={abre ? 'dialog' : undefined}
                aria-expanded={abre ? abierto : undefined}
                aria-controls={abre ? idDialogo : undefined}
                onClick={tocar}
            >
                <span key={id} className={s.contenido}>
                    {id === 'guardando' && (
                        <svg className={s.spinner} width="14" height="14" viewBox="0 0 16 16" aria-hidden>
                            <path d="M8 2a6 6 0 1 1-6 6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                        </svg>
                    )}
                    {id === 'autoguardando' && (
                        <span className={s.puntos} aria-hidden><i /><i /><i /></span>
                    )}
                    {abre && (
                        <svg className={s.palomita} width="14" height="14" viewBox="0 0 16 16" aria-hidden>
                            <path d="M3.2 8.4l3.1 3.1 6.5-7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                    )}
                    <span className={s.texto}>{texto}</span>
                    {id === 'activo' && <span className={s.vivo} aria-hidden />}
                </span>
            </button>

            {abierto && (
                <div id={idDialogo} className={s.desplegable} role="dialog" aria-label={t('build_save.saved')}>
                    <label className={s.fila}>
                        <span className={s.titulo}>{t('build_save.auto_title')}</span>
                        <input
                            type="checkbox"
                            role="switch"
                            className={s.switch}
                            checked={activo}
                            onChange={(e) => cambiar(e.target.checked)}
                            autoFocus
                        />
                    </label>
                    <p className={s.descripcion}>{t('build_save.auto_desc')}</p>
                </div>
            )}

            <span className={s.soloLector} aria-live="polite">{anuncio}</span>
        </div>
    )
}
