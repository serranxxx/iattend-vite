import { useState } from 'react'
import { Drawer, Dropdown } from 'antd'
import { useTranslation } from 'react-i18next'
import { ArrowLeftRight, ArrowRight } from 'lucide-react'
import { PopsLogo } from '../../components/PopsLogo/PopsLogo'
import logoNegro from '/images/logo_negro.png'
import styles from './EspacioSelector.module.css'

/**
 * Switch de espacios Weddings / Pops (opción B del Design "Selector de
 * espacios": tarjeta "Estás en" + Cambiar). En escritorio el logo queda arriba
 * solo como marca y debajo va la tarjeta del espacio (su ícono, "ESTÁS EN",
 * su nombre y el botón "Cambiar ⇄"), que abre el menú "Cambiar a": el otro
 * espacio primero con su flecha y el actual atenuado al final. En celular el
 * logo del header lleva ⇄ y el mismo menú sale como hoja inferior.
 *
 * espacio: 'weddings' | 'pops'. resumen: { weddings, pops } (subtítulos).
 * puedeCambiar = false (cuenta de un solo espacio): solo el logo, sin borde
 * ni flecha. botonRef: origen de la transición circular al entrar/salir de Pops.
 * tema: estilo de Pops ('pop' | 'business' | 'craft' | 'azul') para el borde del botón.
 */
const ESPACIOS = ['weddings', 'pops']

// Imagen de cada espacio en el menú (public/images). Si no carga, la letra
// sobre el color del espacio (el ícono del handoff).
const IMAGEN = {
    weddings: '/images/espacio-weddings.jpg',
    // Pops con el estilo Collage azul · lima.
    pops: '/images/espacio-pops-azul.jpg',
}

const IconoEspacio = ({ espacio }) => {
    const [falla, setFalla] = useState(false)
    if (falla) return <span className={styles.icono} aria-hidden>{espacio === 'pops' ? 'P' : 'W'}</span>
    return <img src={IMAGEN[espacio]} alt='' className={styles.iconoImg} onError={() => setFalla(true)} />
}

const LogoEspacio = ({ espacio, movil, tema }) => {
    const { t } = useTranslation()
    // Collage azul: "Pops" y, a su lado, "by I attend" escrito a mano.
    if (espacio === 'pops' && tema === 'azul') {
        return (
            <span className={styles.logoPopsAzul}>
                <PopsLogo size={movil ? 30 : 40} className={styles.popsWordmark} />
                <span className={styles.byAzul}>{t('invitations.space_by_iattend')}</span>
            </span>
        )
    }
    if (espacio === 'pops') {
        return (
            // Lockup "Pops by I attend" (el cierre del video de onboarding):
            // el wordmark y, abajo a la derecha, "by" + el logo de I attend.
            <span className={styles.logoPops} aria-label={`Pops ${t('invitations.space_by_iattend')}`}>
                <PopsLogo size={movil ? 32 : 46} className={styles.popsWordmark} />
                {!movil && (
                    <span className={styles.popsBy} aria-hidden>
                        <span className={styles.by}>by</span>
                        <img src={logoNegro} alt='' className={styles.popsByLogo} />
                    </span>
                )}
            </span>
        )
    }
    return (
        <span className={styles.logoWeddings}>
            {/* Solo el logo de I attend: sin la etiqueta WEDDINGS. */}
            <img src={logoNegro} alt='I attend' className={styles.logoImg} />
        </span>
    )
}

export const MenuEspacios = ({ espacio, resumen, onElegir, enHoja }) => {
    const { t } = useTranslation()
    // El otro espacio primero (a donde se va); el actual al final, atenuado.
    const orden = [...ESPACIOS.filter(e => e !== espacio), espacio]
    return (
        <div className={`${styles.menu} ${enHoja ? styles.menuHoja : ''}`} role='menu' aria-label={t('invitations.space_switch_title')}>
            <span className={styles.menuTitulo}>{t('invitations.space_switch_to')}</span>
            {orden.map(e => {
                const activo = e === espacio
                return (
                    <button
                        key={e}
                        type='button'
                        role='menuitemradio'
                        aria-checked={activo}
                        data-espacio={e}
                        className={`${styles.fila} ${activo ? styles.filaActual : styles.filaDestino}`}
                        onClick={() => onElegir(e)}
                    >
                        <IconoEspacio espacio={e} />
                        <span className={styles.filaTextos}>
                            <span className={styles.nombre}>{t(`invitations.space_${e}`)}</span>
                            <span className={styles.resumen}>{activo ? t('invitations.space_here') : resumen?.[e]}</span>
                        </span>
                        {!activo && <ArrowRight size={18} strokeWidth={2.4} className={styles.flechaIr} aria-hidden />}
                    </button>
                )
            })}
        </div>
    )
}

/** Píldora "Cambiar ⇄" (también la usa la barra de la app de Pops). */
export const BotonCambiar = ({ className = '', tono }) => {
    const { t } = useTranslation()
    return (
        <span className={`${styles.cambiar} ${className}`} data-tono={tono} aria-hidden>
            <ArrowLeftRight size={14} strokeWidth={2.4} />
            <span className={styles.cambiarTexto}>{t('invitations.space_change')}</span>
        </span>
    )
}

export const EspacioSelector = ({ espacio, puedeCambiar, resumen, onElegir, botonRef, movil = false, tema }) => {
    const { t } = useTranslation()
    const [abierto, setAbierto] = useState(false)

    if (!puedeCambiar) {
        return (
            <div ref={botonRef} className={`${styles.boton} ${styles.botonFijo} ${movil ? styles.botonMovil : ''}`} data-espacio={espacio} data-tema={tema}>
                <LogoEspacio espacio={espacio} movil={movil} tema={tema} />
            </div>
        )
    }

    const elegir = (e) => {
        setAbierto(false)
        if (e !== espacio) onElegir(e)
    }

    // Celular: el logo del header con ⇄ (abre la hoja).
    const boton = (
        <button
            ref={botonRef}
            type='button'
            className={`${styles.boton} ${styles.botonMovil}`}
            data-espacio={espacio}
            data-tema={tema}
            data-abierto={abierto || undefined}
            aria-haspopup='menu'
            aria-expanded={abierto}
            aria-label={t('invitations.space_switch_title')}
            onClick={() => setAbierto(true)}
        >
            <LogoEspacio espacio={espacio} movil tema={tema} />
            <ArrowLeftRight size={16} strokeWidth={2.2} className={styles.chevron} aria-hidden />
        </button>
    )

    if (movil) {
        return (
            <>
                {boton}
                <Drawer
                    open={abierto}
                    onClose={() => setAbierto(false)}
                    placement='bottom'
                    closable={false}
                    height='auto'
                    styles={{ wrapper: { height: 'auto', borderRadius: '20px 20px 0 0', overflow: 'hidden' }, section: { borderRadius: '20px 20px 0 0' }, body: { padding: 0 } }}
                >
                    <span className={styles.asa} />
                    <MenuEspacios espacio={espacio} resumen={resumen} onElegir={elegir} enHoja />
                </Drawer>
            </>
        )
    }

    // Escritorio: el logo como marca y debajo la tarjeta "Estás en" + Cambiar.
    return (
        <div className={styles.bloque}>
            <span className={styles.marca}>
                <LogoEspacio espacio={espacio} tema={tema} />
            </span>
            <Dropdown
                open={abierto}
                onOpenChange={setAbierto}
                trigger={['click']}
                placement='bottomLeft'
                popupRender={() => <MenuEspacios espacio={espacio} resumen={resumen} onElegir={elegir} />}
            >
                <button
                    ref={botonRef}
                    type='button'
                    className={styles.tarjeta}
                    data-espacio={espacio}
                    data-tema={tema}
                    data-abierto={abierto || undefined}
                    aria-haspopup='menu'
                    aria-expanded={abierto}
                    aria-label={`${t('invitations.space_you_are_in')} ${t(`invitations.space_${espacio}`)} · ${t('invitations.space_switch_title')}`}
                >
                    <IconoEspacio espacio={espacio} />
                    <span className={styles.tarjetaTextos}>
                        <span className={styles.estasEn}>{t('invitations.space_you_are_in')}</span>
                        <span className={styles.tarjetaNombre}>{t(`invitations.space_${espacio}`)}</span>
                    </span>
                    <BotonCambiar />
                </button>
            </Dropdown>
        </div>
    )
}
