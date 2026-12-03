import { useEffect, useState, useSyncExternalStore } from 'react'
import { Check, TriangleAlert } from 'lucide-react'
import { leerIsla, suscribirIsla } from './islaStore'
import styles from './IslaLia.module.css'

/*
  Aviso de Lia con forma de Dynamic Island: una píldora negra arriba al
  centro que sale chica, se estira con el mensaje y se vuelve a encoger al
  terminar. No se monta a mano: se usa con mostrarIsla (avisoIsla.jsx).
  `estado`: 'cargando' (orbe de Lia + ondas) · 'listo' (palomita) · 'aviso'.
*/
export const IslaLia = () => {
    const isla = useSyncExternalStore(suscribirIsla, leerIsla, leerIsla)
    // Entra chica y en el siguiente cuadro se estira (para que se vea crecer).
    const [abierta, setAbierta] = useState(false)
    useEffect(() => {
        if (!isla || isla.saliendo) { setAbierta(false); return undefined }
        const r = requestAnimationFrame(() => requestAnimationFrame(() => setAbierta(true)))
        return () => cancelAnimationFrame(r)
    }, [isla?.id, isla?.saliendo])

    if (!isla) return null
    return (
        <div className={styles.capa} role="status" aria-live="polite">
            <div className={styles.isla} data-abierta={abierta || undefined} data-saliendo={isla.saliendo || undefined} data-estado={isla.estado}>
                <span className={styles.icono} aria-hidden>
                    {isla.estado === 'cargando' && <span className={styles.orbe} />}
                    {isla.estado === 'listo' && <span className={styles.listo}><Check size={13} strokeWidth={3} /></span>}
                    {isla.estado === 'aviso' && <span className={styles.aviso}><TriangleAlert size={13} strokeWidth={2.6} /></span>}
                </span>
                <span key={`${isla.estado}-${isla.texto}`} className={styles.texto}>{isla.texto}</span>
                {isla.estado === 'cargando' && <span className={styles.onda} aria-hidden><i /><i /><i /></span>}
            </div>
        </div>
    )
}
